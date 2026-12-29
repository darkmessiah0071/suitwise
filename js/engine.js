// Suitwise rules engine. Pure logic: runs in pages, workers and Node.
// A card is 0..103 (deck * 52 + suit * 13 + rank); +128 means face down.
// A state is { p: [piles], r: redeals used }. Piles are never changed in place.
// A move is [0, from, count, to] | [1] (use the stock) | [2, pileA, pileB or -1] (remove).
(function (root) {
  'use strict';
  const DOWN = 128;
  const id = c => c & 127;
  const isDown = c => c >= DOWN;
  const SPADES = 0, HEARTS = 1, DIAMONDS = 2, CLUBS = 3;
  const INF = 1e9;

  function rng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(seed, decks) {
    const r = rng(Math.imul(seed, 2654435761) ^ (decks * 977));
    const d = Array.from({ length: 52 * decks }, (_, i) => i);
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  // The numbering that FreeCell players already know: deal 1 here is deal 1 everywhere.
  function classicDeal(seed) {
    let s = seed;
    const next = () => { s = (Math.imul(s, 214013) + 2531011) & 0x7fffffff; return s >> 16; };
    const suits = [CLUBS, DIAMONDS, HEARTS, SPADES];
    const d = Array.from({ length: 52 }, (_, i) => suits[i % 4] * 13 + Math.floor(i / 4));
    const out = [];
    for (let left = 52; left > 0; left--) { const j = next() % left; out.push(d[j]); d[j] = d[left - 1]; }
    return out;
  }

  const CLICK = [1];
  const isRed = suit => (suit === 1 || suit === 2 ? 1 : 0);
  const range = n => Array.from({ length: n }, (_, i) => i);
  const last = a => a[a.length - 1];

  const TUNE = { empty: 4, down: 5, head: 2, mixed: 1.6, broken: 3, deep: 0, stock: 2.4 };
  const TUNE_OPEN = { up: 2, cell: 1.5, empty: 2, down: 6, low: 1.5, broken: 1, next: 1.2, stock: 1, waste: 1 };
  const TUNE_HIDDEN = { up: 2, cell: 0, empty: 0, down: 6, low: 1, broken: 0, next: 0, stock: 1, waste: 1 };

  function make(def) {
    const decks = def.decks || 1, N = 52 * decks;
    const suitMap = def.suits === 1 ? [0, 0, 0, 0] : def.suits === 2 ? [0, 1, 0, 1] : [0, 1, 2, 3];
    const RANK = new Int8Array(128), SUIT = new Int8Array(128), RED = new Int8Array(128), FACE = new Int8Array(128);
    for (let c = 0; c < N; c++) {
      RANK[c] = c % 13; SUIT[c] = suitMap[Math.floor(c / 13) % 4];
      RED[c] = SUIT[c] === 1 || SUIT[c] === 2 ? 1 : 0; FACE[c] = SUIT[c] * 13 + RANK[c];
    }
    const g = { ...def, decks, N, RANK, SUIT, RED, FACE };
    const layout = def.layout();
    g.piles = layout;
    const idx = t => layout.map((p, i) => (p.t === t ? i : -1)).filter(i => i >= 0);
    const T = g.T = idx('T'), F = g.F = idx('F'), C = g.C = idx('C');
    const S = g.S = idx('S')[0] ?? -1, W = g.W = idx('W')[0] ?? -1, R = g.R = idx('R')[0] ?? -1, X = g.X = idx('X')[0] ?? -1;
    const isT = layout.map(p => p.t === 'T');
    const redeals = def.redeals ?? 0, draw = def.draw || 1;
    const runs = def.found === 'run';
    const wrap = !!def.wrap;
    const covers = layout.map(p => p.cover || null);
    const empty = () => layout.map(() => []);

    // ---- dealing -----------------------------------------------------------
    g.deal = seed => {
      const order = def.classic ? classicDeal(seed) : shuffled(seed, decks);
      const s = { p: empty(), r: 0, b: 0 };
      def.setup(s, order, g);
      if (R >= 0) refill(s);
      return s;
    };

    // ---- rules -------------------------------------------------------------
    const joins = (kind, c, on) => {           // may c sit on "on"?
      const a = RANK[c], b = RANK[on];
      if (b !== a + 1 && !(wrap && a === 12 && b === 0)) return false;
      if (kind === 'alt') return RED[c] !== RED[on];
      if (kind === 'suit') return SUIT[c] === SUIT[on];
      return true;
    };
    const grpKind = def.grpBuild || def.build;
    function maxGroup(pile) {                  // how many top cards can lift together
      const n = pile.length;
      if (!n) return 0;
      if (def.grp === 'one') return 1;
      let k = 1;
      if (def.grp === 'any') { while (k < n && !isDown(pile[n - 1 - k])) k++; return k; }
      while (k < n && !isDown(pile[n - 1 - k]) && joins(grpKind, id(pile[n - k]), id(pile[n - 1 - k]))) k++;
      return k;
    }
    function emptyTakes(s, c) {
      if (def.empty === 'any') return true;
      if (def.empty === 'king') return RANK[c] === 12;
      if (def.empty === 'below') return RANK[c] === (s.b + 12) % 13;
      return false;
    }
    function foundTakes(s, f, c) {
      const pile = s.p[f];
      if (SUIT[c] !== layout[f].suit) return false;
      if (pile.length >= 13) return false;
      return RANK[c] === (s.b + pile.length) % 13;
    }
    const foundFor = (s, c) => { for (const f of F) if (foundTakes(s, f, c)) return f; return -1; };
    const exposed = (s, i) => !covers[i] || covers[i].every(j => !s.p[j].length);
    const near = (c, on) => {
      const d = Math.abs(RANK[c] - RANK[on]);
      return d === 1 || (wrap && d === 12);
    };
    // Cards that may travel together when only free cells help (moved one at a time by hand).
    function lift(s, toEmpty) {
      if (!C.length || def.freeRuns) return INF;
      let free = 0, cols = 0;
      for (const c of C) if (!s.p[c].length) free++;
      if (def.empty === 'any') for (const t of T) if (!s.p[t].length) cols++;
      if (toEmpty && cols) cols--;
      return (free + 1) * 2 ** cols;
    }

    function canStock(s) {
      if (S < 0) return false;
      if (s.p[S].length) return !(def.fullRows && T.some(t => !s.p[t].length) && T.reduce((n, t) => n + s.p[t].length, 0) >= T.length);
      return def.stock === 'waste' && s.r < redeals && s.p[W].length > 0;
    }
    g.canStock = canStock;

    // Every legal move, for the player's table.
    g.legal = s => {
      const out = [], p = s.p;
      if (def.fam === 'build') {
        const sources = [];
        for (const t of T) { const k = maxGroup(p[t]); if (k) sources.push([t, k]); }
        for (const c of C) if (p[c].length) sources.push([c, 1]);
        if (W >= 0 && p[W].length) sources.push([W, 1]);
        if (R >= 0 && p[R].length) sources.push([R, 1]);
        if (def.back) for (const f of F) if (p[f].length > (def.base ? 1 : 0)) sources.push([f, 1]);
        for (const [a, k] of sources) {
          const pa = p[a];
          if (!runs && layout[a].t !== 'F') for (const f of F) if (foundTakes(s, f, id(last(pa)))) out.push([0, a, 1, f]);
          for (const b of T) {
            if (a === b) continue;
            const e = !p[b].length, cap = Math.min(k, lift(s, e));
            for (let n = 1; n <= cap; n++) {
              const c = id(pa[pa.length - n]);
              if (e ? emptyTakes(s, c) && !(isT[a] && n === pa.length && def.empty !== 'any') : joins(def.build, c, id(last(p[b])))) out.push([0, a, n, b]);
            }
          }
          if (layout[a].t !== 'C' && layout[a].t !== 'F') for (const c of C) if (!p[c].length) out.push([0, a, 1, c]);
        }
      } else if (def.fam === 'golf') {
        const top = p[W].length ? id(last(p[W])) : -1;
        for (const t of T) if (p[t].length && exposed(s, t) && top >= 0 && near(id(last(p[t])), top)) out.push([0, t, 1, W]);
      } else if (def.fam === 'pairs') {
        const open = T.filter(t => p[t].length && exposed(s, t));
        if (p[W].length) open.push(W);
        open.forEach((a, i) => {
          const ra = RANK[id(last(p[a]))];
          if (ra === 12) out.push([2, a, -1]);
          for (let j = i + 1; j < open.length; j++) if (ra + RANK[id(last(p[open[j]]))] === 11) out.push([2, a, open[j]]);
        });
      } else if (def.fam === 'aces') {
        const high = c => (RANK[c] + 12) % 13;
        for (const a of T) {
          if (!p[a].length) continue;
          const c = id(last(p[a]));
          if (T.some(b => b !== a && p[b].length && SUIT[id(last(p[b]))] === SUIT[c] && high(id(last(p[b]))) > high(c))) out.push([2, a, -1]);
          if (p[a].length > 1) for (const b of T) if (!p[b].length) out.push([0, a, 1, b]);
        }
      }
      if (canStock(s)) out.push([1]);
      return out;
    };

    // ---- applying ----------------------------------------------------------
    const flip = (s, i) => { const a = s.p[i]; if (a.length && isDown(last(a))) { const b = a.slice(); b[b.length - 1] = id(last(a)); s.p[i] = b; } };
    function refill(s) {
      for (const t of T) {
        const r = s.p[R];
        if (!s.p[t].length && r.length) { s.p[t] = [id(last(r))]; s.p[R] = r.slice(0, -1); }
      }
      flip(s, R);
    }
    function takeRuns(s, t) {
      const a = s.p[t], n = a.length;
      if (n < 13 || RANK[id(a[n - 1])] !== 0) return;
      for (let k = 1; k < 13; k++) { const c = a[n - 1 - k]; if (isDown(c) || !joins('suit', id(a[n - k]), id(c))) return; }
      const f = F.find(i => !s.p[i].length);
      if (f === undefined) return;
      s.p[f] = a.slice(n - 13); s.p[t] = a.slice(0, n - 13);
      flip(s, t);
    }
    g.apply = (s, m) => {
      const o = { p: s.p.slice(), r: s.r, b: s.b }, p = o.p;
      if (m[0] === 0) {
        const [, a, n, b] = m, pa = p[a], k = pa.length - n;
        p[b] = p[b].concat(n === 1 ? [id(pa[k])] : pa.slice(k));
        p[a] = pa.slice(0, k);
        if (isT[a] || a === R) flip(o, a);
        if (R >= 0) refill(o);
        if (runs && isT[b]) takeRuns(o, b);
      } else if (m[0] === 1) {
        const st = p[S];
        if (def.stock === 'row') {
          const n = Math.min(def.rowCols || T.length, st.length);
          for (let i = 0; i < n; i++) p[T[i]] = p[T[i]].concat(id(st[st.length - 1 - i]));
          p[S] = st.slice(0, st.length - n);
          if (runs) for (let i = 0; i < n; i++) takeRuns(o, T[i]);
        } else if (st.length) {
          const n = Math.min(draw, st.length);
          p[W] = p[W].concat(st.slice(st.length - n).reverse().map(id));
          p[S] = st.slice(0, st.length - n);
        } else {
          p[S] = p[W].slice().reverse().map(c => c | DOWN); p[W] = []; o.r++;
        }
      } else {
        const bin = p[X].slice();
        for (const i of [m[1], m[2]]) if (i >= 0) { bin.push(id(last(p[i]))); p[i] = p[i].slice(0, -1); }
        p[X] = bin;
      }
      if (def.fam !== 'build') for (const t of T) if (covers[t] && p[t].length && isDown(p[t][0]) && exposed(o, t)) p[t] = [id(p[t][0])];
      return o;
    };
    g.same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
    g.isLegal = (s, m) => Array.isArray(m) && g.legal(s).some(q => g.same(q, m));

    g.won = s => {
      if (def.fam === 'build') { let n = 0; for (const f of F) n += s.p[f].length; return n === N; }
      if (def.fam === 'aces') return !s.p[S].length && T.every(t => s.p[t].length === 1 && RANK[id(s.p[t][0])] === 0);
      return T.every(t => !s.p[t].length);
    };
    g.progress = s => {
      let n = 0;
      if (def.fam === 'build') { for (const f of F) n += s.p[f].length; return n / N; }
      if (def.fam === 'aces') return s.p[X].length / 48;
      for (const t of T) n += s.p[t].length;
      const total = def.fam === 'pairs' ? 28 : def.tableau;
      return (total - n) / total;
    };

    // If only simple foundation plays are left, the list of moves that finishes the game.
    g.finish = s0 => {
      if (def.fam !== 'build' || runs) return null;
      if (T.some(t => s0.p[t].some(isDown)) || (R >= 0 && s0.p[R].length)) return null;
      let s = s0, idle = 0; const out = [];
      while (!g.won(s)) {
        let m = null;
        for (const a of [...T, ...C, ...(W >= 0 ? [W] : [])]) {
          if (!s.p[a].length) continue;
          const f = foundFor(s, id(last(s.p[a])));
          if (f >= 0) { m = [0, a, 1, f]; break; }
        }
        if (m) idle = 0; else { if (!canStock(s) || def.stock !== 'waste' || ++idle > N) return null; m = [1]; }
        out.push(m); s = g.apply(s, m);
        if (out.length > 600) return null;
      }
      return out;
    };

    // ---- solver support ----------------------------------------------------
    // Safe plays never cost a win, so the solver may take them at once.
    function safeUp(s, c) {
      const r = (RANK[c] - s.b + 13) % 13;
      if (wrap) return def.build === 'suit' && r > 0;
      if (r === 0) return true;
      if (decks > 1) return false;
      if (def.build === 'suit') return true;
      if (def.grp === 'any') return false;
      if (def.build === 'any') return F.every(f => s.p[f].length >= r - 1);
      return F.every(f => s.p[f].length >= (isRed(layout[f].suit) !== RED[c] ? r - 1 : r - 2));
    }
    const usesTalon = def.stock === 'waste' && def.fam !== 'golf' && redeals > 0;
    // Each entry: [list of primitive moves, next state]
    g.expand = (s, flag) => {
      const p = s.p, out = [];
      const add = (m, pre) => { let q = s; const l = pre ? Array(pre).fill(CLICK) : []; l.push(m); for (const x of l) q = g.apply(q, x); out.push([l, q]); };
      if (def.fam === 'build') {
        if (!runs) for (const a of T.concat(C)) {
          if (!p[a].length) continue;
          const c = id(last(p[a])), f = foundFor(s, c);
          if (f < 0) continue;
          if (safeUp(s, c)) { out.length = 0; add([0, a, 1, f]); return out; }
          add([0, a, 1, f]);
        }
        const ordered = def.stock === 'row' && p[S].length > 0;
        let firstEmpty = -1;
        const targets = [];
        for (const b of T) { if (!p[b].length) { if (firstEmpty >= 0) { if (ordered) flag.pruned = true; continue; } firstEmpty = b; } targets.push(b); }
        const capE = lift(s, true), cap = lift(s, false);
        const from = (a, k) => {
          const pa = p[a];
          for (const b of targets) {
            if (a === b) continue;
            const e = b === firstEmpty, m = Math.min(k, e ? capE : cap);
            for (let n = 1; n <= m; n++) {
              const c = id(pa[pa.length - n]);
              if (e) { if (!emptyTakes(s, c)) continue; if (isT[a] && n === pa.length) { if (ordered) flag.pruned = true; continue; } }
              else if (!joins(def.build, c, id(last(p[b])))) continue;
              add([0, a, n, b]);
            }
          }
        };
        for (const t of T) { const k = maxGroup(p[t]); if (k) from(t, k); }
        for (const c of C) if (p[c].length) from(c, 1);
        if (R >= 0 && p[R].length) { const f = foundFor(s, id(last(p[R]))); if (f >= 0) add([0, R, 1, f]); from(R, 1); }
        if (def.back) for (const f of F) if (p[f].length > 1) from(f, 1);
        const free = C.find(c => !p[c].length);
        if (free !== undefined) for (const t of T) if (p[t].length) add([0, t, 1, free]);
      } else {
        for (const m of g.legal(s)) if (m[0] !== 1 && (def.fam !== 'pairs' || (m[1] !== W && m[2] !== W))) add(m);
      }
      if (usesTalon) talon(s, (k, c) => {
        if (def.fam === 'pairs') {
          if (RANK[c] === 12) add([2, W, -1], k);
          for (const t of T) if (p[t].length && exposed(s, t) && RANK[id(last(p[t]))] + RANK[c] === 11) add([2, t, W], k);
          return;
        }
        const f = foundFor(s, c); if (f >= 0) add([0, W, 1, f], k);
        let seen = false;
        for (const b of T) { const e = !p[b].length; if (e) { if (seen) continue; seen = true; } if (e ? emptyTakes(s, c) : joins(def.build, c, id(last(p[b])))) add([0, W, 1, b], k); }
      });
      else {
        if (def.fam === 'build' && W >= 0 && p[W].length) {
          const c = id(last(p[W])), f = foundFor(s, c); if (f >= 0) add([0, W, 1, f]);
          let seen = false;
          for (const b of T) { const e = !p[b].length; if (e) { if (seen) continue; seen = true; } if (e ? emptyTakes(s, c) : joins(def.build, c, id(last(p[b])))) add([0, W, 1, b]); }
        }
        if (canStock(s)) add([1]);
      }
      return out;
    };
    // Calls back with (stock clicks needed, card) for each card the stock can bring up.
    function talon(s, cb) {
      const st = s.p[S], wa = s.p[W], L = st.length + wa.length;
      if (!L) return;
      const at = i => (i < wa.length ? wa[i] : id(st[st.length - 1 - (i - wa.length)]));
      let pos = wa.length, r = s.r, k = 0; const seen = new Set();
      for (;;) {
        if (pos > 0 && !seen.has(pos)) { seen.add(pos); cb(k, at(pos - 1)); }
        if (pos < L) pos = Math.min(L, pos + draw);
        else if (r < redeals) { r++; pos = 0; if (k > 2 * L / draw + 4) return; }
        else return;
        k++;
        if (k > 2 * L / draw + 6) return;
      }
    }

    // A 53-bit fingerprint. Columns are interchangeable unless a row deal is still to come.
    const mix = (h, v) => { h = Math.imul(h ^ v, 0x9E3779B1); return h ^ (h >>> 15); };
    g.key = s => {
      const p = s.p; let a = 0, b = 0;
      const ordered = def.fam === 'golf' || def.fam === 'pairs' || (def.stock === 'row' && p[S].length > 0);
      for (let i = 0; i < T.length; i++) {
        const q = p[T[i]]; let h = ordered ? i + 7 : 7, j = ordered ? i * 31 + 3 : 3;
        for (let n = 0; n < q.length; n++) { const v = FACE[q[n] & 127] + (q[n] >= DOWN ? 64 : 0) + 1; h = mix(h, v); j = mix(j + 0x55, v * 131); }
        a = (a + mix(h, 0x1F)) | 0; b = (b + mix(j, 0x2F)) | 0;
      }
      for (const c of C) if (p[c].length) { const v = FACE[p[c][0]] + 1; a = (a + mix(0xCE11, v)) | 0; b = (b + mix(0xFACE, v * 7)) | 0; }
      if (def.fam === 'build') for (const f of F) if (p[f].length) { const v = layout[f].suit * 14 + p[f].length; a = (a + mix(0xF00, runs ? 99 : v)) | 0; b = (b + mix(0xF11, runs ? 77 : v * 3)) | 0; }
      if (def.fam === 'golf') { const w = p[W].length ? RANK[last(p[W])] : 13; a = mix(a, w + 1); b = mix(b, p[S] ? p[S].length * 14 + w : w); if (S >= 0) a = mix(a, p[S].length); }
      else {
        if (S >= 0) {
          const st = p[S], wa = W >= 0 ? p[W] : null;
          a = mix(a, st.length + (wa ? wa.length : 0)); b = mix(b, st.length + (wa ? wa.length : 0));
          if (wa) {
            for (let n = 0; n < wa.length; n++) { a = mix(a, FACE[wa[n]] + 1); b = mix(b, FACE[wa[n]] * 5 + 2); }
            for (let n = st.length - 1; n >= 0; n--) { a = mix(a, FACE[st[n] & 127] + 1); b = mix(b, FACE[st[n] & 127] * 5 + 2); }
            if (draw > 1 || redeals < INF) { a = mix(a, wa.length + 1); b = mix(b, wa.length * 3 + s.r + 1); if (redeals < INF) a = mix(a, s.r + 1); }
          }
        }
        if (R >= 0) { a = mix(a, p[R].length); b = mix(b, p[R].length + 9); }
      }
      return (a >>> 0) * 2097152 + ((b >>> 0) & 0x1FFFFF);
    };

    // Lower is closer to a win.
    g.rate = s => {
      const p = s.p; let v = 0;
      if (def.fam === 'golf') {
        let left = 0; const count = new Int8Array(13);
        for (const t of T) { left += p[t].length; for (const c of p[t]) count[RANK[id(c)]]++; }
        let lonely = 0;
        for (let r = 0; r < 13; r++) if (count[r]) { const n = (r < 12 || wrap ? count[(r + 1) % 13] : 0) + (r > 0 || wrap ? count[(r + 12) % 13] : 0); if (!n) lonely += count[r]; }
        return left * 2 + lonely - (S >= 0 ? p[S].length * 1.2 : 0);
      }
      if (def.fam === 'pairs') { let left = 0; for (const t of T) left += p[t].length; return left * 3 + s.r * 2; }
      if (def.fam === 'aces') {
        let left = 0; for (const t of T) { left += p[t].length; p[t].forEach((c, i) => { if (RANK[c] === 0) v += i * 1.5; }); if (!p[t].length) v -= 2; }
        return v + left * 2 + p[S].length * 1.7;
      }
      if (runs) {
        const k = g.tune || TUNE;
        for (const t of T) {
          const q = p[t]; if (!q.length) { v -= k.empty; continue; }
          let depth = 0;
          for (let i = 0; i < q.length; i++) {
            if (isDown(q[i])) { v += k.down; continue; }
            if (i === 0 || isDown(q[i - 1])) { v += RANK[q[i]] === 12 && i === 0 ? 0 : k.head; continue; }
            if (RANK[q[i - 1]] === RANK[q[i]] + 1) { if (SUIT[q[i - 1]] !== SUIT[q[i]]) { v += k.mixed; depth++; } } else { v += k.broken + depth * k.deep; depth++; }
          }
        }
        return v + (S >= 0 ? p[S].length * k.stock : 0);
      }
      const k = g.tune || (def.hidden ? TUNE_HIDDEN : TUNE_OPEN);
      let up = 0; for (const f of F) up += p[f].length;
      v = (N - up) * k.up;
      for (const c of C) if (p[c].length) v += k.cell;
      for (const t of T) {
        const q = p[t]; let low = 99;
        if (!q.length) { v -= k.empty; continue; }
        for (let i = 0; i < q.length; i++) {
          const c = q[i] & 127, r = (RANK[c] - s.b + 13) % 13;
          if (isDown(q[i])) v += k.down;
          if (r > low) v += k.low;
          if (r < low) low = r;
          if (k.broken && i && !joins(def.build, c, q[i - 1] & 127)) v += k.broken;
          if (k.next && foundFor(s, c) >= 0) v += (q.length - 1 - i) * k.next;
        }
      }
      if (S >= 0) v += p[S].length * k.stock + (W >= 0 ? p[W].length * k.waste : 0) + (redeals < INF ? s.r * 4 : 0);
      if (R >= 0) v += p[R].length * 4;
      return v;
    };
    return g;
  }

  root.SWEngine = { make, id, isDown, DOWN, last, INF, range };
  if (typeof module !== 'undefined') module.exports = root.SWEngine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
