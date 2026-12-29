// Best-first solver. "won" and "dead" are proofs; "unknown" only means it ran out of budget.
(function (root) {
  'use strict';
  function solve(g, start, opt = {}) {
    if (g.won(start)) return { r: 'won', path: [], n: 0 };
    const limit = opt.nodes || 40000, until = opt.ms ? Date.now() + opt.ms : Infinity;
    const seen = new Set([g.key(start)]), flag = { pruned: false };
    // Heap of nodes. A node keeps only its parent and its moves: its table is rebuilt when it is opened, which saves a lot of memory.
    const hp = [], hv = [];
    const push = (v, x) => { let i = hv.length; hv.push(v); hp.push(x); while (i) { const q = (i - 1) >> 1; if (hv[q] <= v) break; hv[i] = hv[q]; hp[i] = hp[q]; i = q; } hv[i] = v; hp[i] = x; };
    const pop = () => {
      const x = hp[0], v = hv.pop(), y = hp.pop(), n = hv.length;
      if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hv[c + 1] < hv[c]) c++; if (v <= hv[c]) break; hv[i] = hv[c]; hp[i] = hp[c]; i = c; } hv[i] = v; hp[i] = y; }
      return x;
    };
    push(0, { s: start, up: null, m: null, d: 0 });
    let n = 0;
    const w = opt.w ?? g.w ?? 0.12;
    while (hp.length) {
      const x = pop();
      if (++n > limit || ((n & 127) === 0 && Date.now() > until)) return { r: 'unknown', n };
      const s = x.s || (x.s = x.m.reduce((q, m) => g.apply(q, m), x.up.s));
      for (const [m, q] of g.expand(s, flag)) {
        if (g.won(q)) { const path = [m]; for (let y = x; y.up; y = y.up) path.push(y.m); return { r: 'won', n, path: path.reverse().flat() }; }
        const k = g.key(q);
        if (seen.has(k)) continue;
        seen.add(k);
        const d = x.d + 1 + (m.length - 1) * 0.6;
        push(g.rate(q) + d * w, { s: null, up: x, m, d });
      }
    }
    return { r: flag.pruned ? 'unknown' : 'dead', n };
  }
  // Layer by layer: keep only the best few tables at each depth. It cannot prove a loss,
  // but it finds wins that best-first search misses, above all in Spider.
  function beam(g, start, width, until) {
    let layer = [{ s: start, up: null, m: null }], n = 0; const seen = new Set([g.key(start)]);
    for (let depth = 0; depth < 300 && layer.length; depth++) {
      const next = [];
      for (const x of layer) {
        if ((++n & 31) === 0 && Date.now() > until) return { r: 'unknown', n };
        for (const [m, q] of g.expand(x.s, {})) {
          const k = g.key(q); if (seen.has(k)) continue; seen.add(k);
          if (g.won(q)) { const path = [m]; for (let y = x; y.up; y = y.up) path.push(y.m); return { r: 'won', n, path: path.reverse().flat() }; }
          next.push({ s: null, up: x, m, v: g.rate(q) });
        }
      }
      next.sort((a, b) => a.v - b.v); if (next.length > width) next.length = width;
      for (const y of next) y.s = y.m.reduce((q, m) => g.apply(q, m), y.up.s);
      for (const x of layer) x.s = null;
      layer = next;
    }
    return { r: 'unknown', n };
  }
  // Both searches, sharing one time budget.
  function prove(g, start, opt = {}) {
    if (g.won(start)) return { r: 'won', path: [], n: 0 };
    const ms = opt.ms || 4000, until = Date.now() + ms, spidery = g.found === 'run' && g.decks > 1;
    if (spidery) { const b = beam(g, start, 150, until); if (b.r === 'won') return b; }
    const a = solve(g, start, { ...opt, ms: Math.max(200, spidery ? until - Date.now() : ms * 0.6) });
    if (a.r !== 'unknown') return a;
    for (const width of spidery ? [400] : [120, 400]) { if (Date.now() > until - 50) break; const b = beam(g, start, width, until); if (b.r === 'won') return b; }
    return a;
  }
  // A win in hand, look again with more weight on short lines, so hints read like good play.
  function solveWell(g, start, opt = {}) {
    let best = prove(g, start, opt);
    if (best.r !== 'won') return best;
    const w = g.w ?? 0.12;
    for (const k of [4, 12, 40]) {
      const r = solve(g, start, { nodes: Math.min(8000, opt.nodes || 8000), ms: 500, w: w * k });
      if (r.r === 'won' && r.path.length < best.path.length) best = r;
    }
    // Prefer a play on the table over the stock when one also wins and improves the position.
    if (best.path.length && best.path[0][0] === 1 && g.fam === 'build') {
      const now = g.rate(start);
      const ways = g.expand(start, {}).filter(([m, q]) => m[0][0] !== 1 && g.rate(q) < now).sort((a, b) => g.rate(a[1]) - g.rate(b[1])).slice(0, 4);
      for (const [m, q] of ways) { const r = solve(g, q, { nodes: Math.min(12000, opt.nodes || 12000), ms: 600 }); if (r.r === 'won') return { r: 'won', n: best.n, path: m.concat(r.path) }; }
    }
    return best;
  }
  root.SWSolver = { solve, prove, solveWell };
  if (typeof module !== 'undefined') module.exports = root.SWSolver;
})(typeof globalThis !== 'undefined' ? globalThis : this);
