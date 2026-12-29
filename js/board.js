// Draws the table and handles mouse, touch and keyboard play.
(function (root) {
  'use strict';
  const { id, isDown, last } = SWEngine;
  function Board(el, on) {
    const cardsEl = document.createElement('div'), slots = document.createElement('div'), ring = document.createElement('div');
    slots.className = 'slots'; cardsEl.className = 'cards'; ring.className = 'ring'; ring.hidden = true;
    el.append(slots, cardsEl, ring);
    const els = new Map();
    let g = null, s = null, geo = null, opt = {}, drag = null, held = null, cur = null, raf = 0;

    function geometry() {
      const W = el.clientWidth, H = el.clientHeight, [sx, sy] = g.size;
      // Size cards as if a hint were always showing, so they never change size when one appears.
      const steady = Math.min(H, (el.parentElement?.clientHeight || H) - 142);
      let cw = Math.max(26, Math.min(opt.big ? 150 : 132, W / (sx * 1.07 - 0.07), steady / sy / 1.4));
      // Long columns squeeze first. If ranks would be cut off, every card shrinks a little instead.
      const least = opt.big || cw < 58 ? 0.28 : 0.23;
      for (let i = 0; s && i < g.piles.length; i++) {
        const p = g.piles[i], a = s.p[i]; if (p.t !== 'T' || p.fan !== 'd' || a.length < 2) continue;
        const hidden = a.filter(isDown).length, need = p.y + 1 + hidden * 0.045 + (a.length - hidden - 1) * least;
        cw = Math.max(Math.min(cw, 30), Math.min(cw, (steady - 6) / need / 1.4));
      }
      cw = Math.floor(cw);
      const ux = cw * 1.07, ch = Math.round(cw * 1.4), x0 = (W - (sx * ux - cw * 0.07)) / 2;
      const big = opt.big || cw < 58;
      const x = p => x0 + (opt.left ? sx - 1 - p.x : p.x) * ux;
      const piles = g.piles.map((p, i) => {
        const a = s ? s.p[i] : [], px = x(p), py = p.y * ch + 2, off = [];
        if (p.t === 'T' && p.fan === 'd') {
          const tall = H > sy * ch * 1.45, dn = ch * (tall ? 0.15 : 0.1), up = ch * (big ? (tall ? 0.42 : 0.34) : tall ? 0.33 : 0.255); let y = 0;
          a.forEach((c, k) => { off.push(y); if (k < a.length - 1) y += isDown(c) ? dn : up; });
          const row2 = g.piles.some(q => q !== p && q.t !== 'F' && q.t !== 'C' && q.y > p.y + 0.5 && Math.abs(q.x - p.x) < 1 && g.fam !== 'aces');
          const room = (row2 ? Math.min(...g.piles.filter(q => q.y > p.y + 0.5).map(q => q.y)) * ch - 6 : H - 4) - py - ch;
          if (y > room && y > 0) { const n = a.filter(isDown).length, m = a.length - 1 - n, d = Math.max(ch * 0.045, Math.min(dn, dn - (y - room) / (n || 1))), u = Math.max(ch * 0.1, Math.min(up, (room - d * n) / (m || 1))); let t = 0; a.forEach((c, k) => { off[k] = t; t += isDown(c) ? d : u; }); }
          return { x: px, y: py, off };
        }
        const step = p.t === 'W' && p.show > 1 ? cw * 0.19 : 0;
        a.forEach((c, k) => off.push(step ? Math.max(0, k - Math.max(0, a.length - p.show)) * step * (opt.left ? -1 : 1) : p.fan === 's' ? k * 1.4 : 0));
        return { x: px, y: py, off, side: step > 0 };
      });
      return { cw, ch, big, piles };
    }
    function drawSlots() {
      slots.replaceChildren(...g.piles.map((p, i) => {
        if ((g.fam === 'golf' || g.fam === 'pairs') && p.t === 'T') return null;
        const d = document.createElement('div'); d.className = `slot slot-${p.t}`; d.dataset.i = i;
        if (p.t === 'F' && g.found !== 'run') d.innerHTML = `<svg viewBox="0 0 100 100"><use href="#suit${p.suit}"/></svg>`;
        if (p.t === 'S') d.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 18a32 32 0 1 1-29 18" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/><path d="M12 20l8 22 21-9" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        return d;
      }).filter(Boolean));
    }
    function card(c) {
      let e = els.get(c);
      if (!e) {
        e = document.createElement('div'); e.className = 'card'; e.dataset.c = c;
        e.innerHTML = '<div class="turn"><svg class="front" viewBox="0 0 100 140"><use/></svg><div class="back"></div></div>';
        els.set(c, e); cardsEl.append(e);
      }
      return e;
    }
    const where = new Map(); let tallies = [];
    function draw(how = '') {
      if (!g || !s) return;
      geo = geometry();
      el.style.setProperty('--cw', `${geo.cw}px`); el.style.setProperty('--ch', `${geo.ch}px`);
      el.classList.toggle('still', how === 'still' || !!opt.calm);
      for (const d of slots.children) { const p = geo.piles[d.dataset.i]; d.style.transform = `translate(${p.x}px,${p.y}px)`; if (d.classList.contains('slot-S')) d.classList.toggle('used', !g.canStock(s) && !s.p[g.S].length); }
      let z = 1, order = 0;
      g.piles.forEach((p, i) => {
        const at = geo.piles[i], a = s.p[i], hide = (p.t === 'F' || p.t === 'X' || p.t === 'S' || (p.t === 'W' && !at.side) || (g.id === 'bh' && p.t === 'W')) ? a.length - 3 : p.t === 'W' ? a.length - 6 : -1;
        a.forEach((raw, k) => {
          const c = id(raw), e = card(c), dn = isDown(raw), was = where.get(c);
          const x = at.x + (at.side ? at.off[k] : 0), y = at.y + (at.side ? 0 : at.off[k]);
          const key = `${geo.big ? 'b' : 'f'}${g.FACE[c]}`;
          if (e.dataset.k !== key) { e.dataset.k = key; e.querySelector('use').setAttribute('href', `#${key}`); }
          e.dataset.p = i; e.dataset.n = k;
          e.classList.toggle('down', dn); e.classList.toggle('buried', k < hide);
          e.classList.toggle('dim', !!g.piles[i].cover && !dn && g.piles[i].cover.some(j => s.p[j].length));
          const moved = !was || Math.abs(was.x - x) > 1 || Math.abs(was.y - y) > 1;
          e.style.transitionDelay = how === 'deal' ? `${Math.min(order++ * 7, 520)}ms` : '';
          e.style.zIndex = moved && how !== 'still' ? 400 + z : z; z++;
          e.style.transform = `translate(${x}px,${y}px)`;
          where.set(c, { x, y, z: z - 1 });
        });
      });
      for (const t of tallies) { const n = s.p[t.i].length, p = geo.piles[t.i], deals = g.stock === 'row'; t.e.hidden = !n; t.e.textContent = deals ? Math.ceil(n / (g.rowCols || g.T.length)) : n; t.e.title = deals ? 'Rows left to deal' : 'Cards left'; t.e.style.transform = `translate(${p.x + 4}px,${p.y + (last(p.off) || 0) + geo.ch - 26}px)`; }
      clearTimeout(draw.t); draw.t = setTimeout(() => { for (const [c, w] of where) { const e = els.get(c); if (e && !drag) e.style.zIndex = w.z; } }, 260);
      paintRing();
    }
    function gather() {                                   // stack every card in one place before a deal
      el.classList.add('still'); geo = geometry();
      const at = geo.piles[g.S >= 0 ? g.S : 0];
      for (let c = 0; c < g.N; c++) { const e = card(c); e.classList.add('down'); e.style.transitionDelay = ''; e.style.transform = `translate(${at.x}px,${at.y}px)`; where.set(c, { x: at.x, y: at.y, z: 1 }); }
      void el.offsetWidth;
    }
    function show(game, state, options, how) {
      const fresh = g !== game; g = game; s = state; opt = options || opt; held = null; mark();
      if (fresh) { for (const [c, e] of els) if (c >= g.N) { e.remove(); els.delete(c); where.delete(c); } drawSlots(); cur = null; tallies.forEach(t => t.e.remove()); tallies = [g.S, g.R].filter(i => i >= 0).map(i => { const e = document.createElement('span'); e.className = 'tally'; el.append(e); return { i, e }; }); }
      if (how === 'deal' && !opt.calm) gather();
      draw(how);
    }
    const topOf = i => els.get(id(last(s.p[i]) ?? -1));
    function mark(list = [], cls = 'lit', together = false) {
      el.querySelectorAll('.lit,.pick,.goal').forEach(e => e.classList.remove('lit', 'pick', 'goal', 'first', 'end'));
      list.forEach((e, i) => { if (!e) return; e.classList.add(cls); if (!together || i === 0) e.classList.add('first'); if (!together || i === list.length - 1) e.classList.add('end'); });
    }
    function hint(m) {
      if (!m) return mark();
      if (m[0] === 1) return mark([topOf(g.S) || slots.querySelector('.slot-S')]);
      if (m[0] === 2) return mark([topOf(m[1]), m[2] >= 0 ? topOf(m[2]) : null]);
      const a = s.p[m[1]]; mark(a.slice(a.length - m[2]).map(c => els.get(id(c))), 'lit', true);
      (topOf(m[3]) || slots.querySelector(`[data-i="${m[3]}"]`))?.classList.add('goal');
    }

    // ---- choosing a move for a tap ------------------------------------------
    function best(a, n) {
      const legal = g.legal(s).filter(m => (m[0] === 0 && m[1] === a && m[2] === n) || (m[0] === 2 && (m[1] === a || m[2] === a)));
      if (!legal.length) return null;
      const c = s.p[a][s.p[a].length - n];
      const score = m => {
        if (m[0] === 2) return m[2] < 0 ? 9 : legal.length === 1 ? 5 : -1;
        const t = g.piles[m[3]].t, on = last(s.p[m[3]]);
        if (t === 'F' || t === 'W') return 10;
        if (t === 'T' && on !== undefined) return 6 + (g.SUIT[id(on)] === g.SUIT[id(c)] ? 2 : 0) + s.p[m[3]].length / 100;
        return t === 'T' ? 3 : 1;
      };
      legal.sort((x, y) => score(y) - score(x));
      return score(legal[0]) < 0 ? null : legal[0];
    }
    const shake = list => list.forEach(e => { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); setTimeout(() => e.classList.remove('no'), 300); });
    const group = (a, n) => s.p[a].slice(s.p[a].length - n).map(c => els.get(id(c)));
    function tap(a, n) {
      if (a === g.S) return on.stock();
      if (g.fam === 'pairs' && s.p[a].length) {
        if (held && held.a !== a) { const m = g.legal(s).find(q => q[0] === 2 && [q[1], q[2]].includes(a) && [q[1], q[2]].includes(held.a)); held = null; mark(); if (m) return on.move(m); }
        const m = best(a, 1); if (m) { held = null; mark(); return on.move(m); }
        if (!g.legal(s).some(q => q[0] === 2 && (q[1] === a || q[2] === a))) return shake(group(a, 1));
        held = { a, n: 1 }; return mark(group(a, 1), 'pick');
      }
      const m = best(a, n);
      if (m) return on.move(m);
      shake(group(a, n)); on.bad(a, n);
    }

    // ---- pointer -------------------------------------------------------------
    el.addEventListener('pointerdown', e => {
      if (e.button || drag || !g || !on.ready()) return;
      el.classList.remove('keys'); ring.hidden = true;
      const t = e.target.closest('.card'), slot = e.target.closest('.slot');
      if (!t) { if (slot && +slot.dataset.i === g.S) on.stock(); return; }
      const a = +t.dataset.p, n = s.p[a].length - +t.dataset.n;
      if (a === g.S) { on.stock(); return; }
      if (t.classList.contains('down')) return;
      const list = group(a, n), can = g.legal(s).some(m => (m[0] === 0 && m[1] === a && m[2] === n) || (m[0] === 2 && n === 1 && (m[1] === a || m[2] === a)));
      drag = { a, n, list, can, x: e.clientX, y: e.clientY, on: false, id: e.pointerId, from: list.map(q => where.get(+q.dataset.c)) };
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) { if (Math.hypot(dx, dy) < 6 || !drag.can) return; drag.on = true; mark(); drag.list.forEach((q, i) => { q.classList.add('drag'); q.style.zIndex = 900 + i; }); }
      drag.dx = dx; drag.dy = dy;
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (drag?.on) drag.list.forEach((q, i) => { q.style.transform = `translate(${drag.from[i].x + drag.dx}px,${drag.from[i].y + drag.dy}px)`; }); });
    });
    function drop(e, cancel) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      d.list.forEach(q => q.classList.remove('drag'));
      if (cancel) return draw();
      if (!d.on) return tap(d.a, d.n);
      const x = d.from[0].x + d.dx, y = d.from[0].y + d.dy; let top = null, most = 0;
      for (const m of g.legal(s)) {
        const to = m[0] === 0 && m[1] === d.a && m[2] === d.n ? m[3] : m[0] === 2 && m[1] === d.a ? m[2] : m[0] === 2 && m[2] === d.a ? m[1] : -1;
        if (to < 0) continue;
        const p = geo.piles[to], h = geo.ch + (p.side ? 0 : last(p.off) || 0);
        const w = Math.min(x + geo.cw, p.x + geo.cw) - Math.max(x, p.x), v = Math.min(y + geo.ch, p.y + h) - Math.max(y, p.y);
        if (w > 0 && v > 0 && w * Math.min(v, geo.ch) > most) { most = w * Math.min(v, geo.ch); top = m; }
      }
      // Any foundation will do: the card finds its own suit.
      if (!top) { const over = g.F.some(f => Math.abs(geo.piles[f].x - x) < geo.cw * 0.7 && Math.abs(geo.piles[f].y - y) < geo.ch * 0.7); if (over) top = g.legal(s).find(m => m[0] === 0 && m[1] === d.a && m[2] === d.n && g.F.includes(m[3])); }
      if (top) on.move(top); else { d.list.forEach(q => where.delete(+q.dataset.c)); draw(); }
    }
    el.addEventListener('pointerup', e => drop(e, false));
    el.addEventListener('pointercancel', e => drop(e, true));

    // ---- keyboard ------------------------------------------------------------
    const upCount = i => { const a = s.p[i]; let n = 0; while (n < a.length && !isDown(a[a.length - 1 - n])) n++; return n; };
    function paintRing() {
      if (!cur || !el.classList.contains('keys')) { ring.hidden = true; return; }
      const p = geo.piles[cur.i], a = s.p[cur.i], k = Math.max(0, a.length - cur.n), o = a.length ? p.off[Math.min(k, a.length - 1)] || 0 : 0;
      const end = a.length ? last(p.off) || 0 : 0;
      ring.hidden = false; ring.style.transform = `translate(${p.x + (p.side ? o : 0)}px,${p.y + (p.side ? 0 : o)}px)`;
      ring.style.height = `${geo.ch + (p.side ? 0 : end - o)}px`;
    }
    const usable = i => { const t = g.piles[i].t; return t !== 'X' && !(g.piles[i].cover !== undefined && !s.p[i].length); };
    function step(dx, dy) {
      const c = geo.piles[cur.i]; let best = -1, far = 1e9;
      g.piles.forEach((p, i) => {
        if (i === cur.i || !usable(i)) return;
        const q = geo.piles[i], X = (q.x - c.x) / geo.cw, Y = (q.y - c.y) / geo.ch;
        const along = dx ? X * dx : Y * dy, side = Math.abs(dx ? Y : X);
        if (along < 0.2 || (dx && side > 0.9)) return;
        const v = along + side * 2.5; if (v < far) { far = v; best = i; }
      });
      if (best >= 0) { cur = { i: best, n: 1 }; return true; }
      return false;
    }
    function key(e) {
      if (!g || !on.ready()) return false;
      const k = e.key;
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' ', 'Escape'].includes(k)) return false;
      if (k === 'Escape') { if (!held) return false; held = null; mark(); on.say('Put back'); return true; }
      if (k === ' ') { if (g.S >= 0) on.stock(); return true; }
      const first = !cur || !el.classList.contains('keys'); el.classList.add('keys');
      if (!cur) cur = { i: g.T.find(t => s.p[t].length) ?? g.T[0], n: 1 };
      cur.n = Math.max(1, Math.min(cur.n, upCount(cur.i) || 1));
      if (!first) {
        if (k === 'ArrowLeft') step(-1, 0); else if (k === 'ArrowRight') step(1, 0);
        else if (k === 'ArrowUp') { if (!held && g.piles[cur.i].fan === 'd' && cur.n < upCount(cur.i)) cur.n++; else step(0, -1); }
        else if (k === 'ArrowDown') { if (!held && cur.n > 1) cur.n--; else step(0, 1); }
        else if (k === 'Enter') { enter(); paintRing(); return true; }
      }
      paintRing(); speak(); return true;
    }
    function speak() {
      const a = s.p[cur.i], c = a[a.length - cur.n], t = g.piles[cur.i].t, name = SWCoach.place(g, cur.i);
      if (t === 'S') return on.say(a.length ? `Stock, ${a.length} cards` : 'Stock, empty');
      on.say(c === undefined ? `${name}, empty` : `${SWCoach.spoken(g, c)}, ${name}${cur.n > 1 ? `, with ${cur.n - 1} on top` : ''}`);
    }
    function enter() {
      const { i, n } = cur;
      if (i === g.S) return on.stock();
      if (!held) {
        if (!s.p[i].length) return on.say('Nothing here to pick up');
        if (g.fam !== 'build') return tap(i, 1);
        held = { a: i, n }; mark(group(i, n), 'pick', true); return on.say(`Picked up ${SWCoach.spoken(g, s.p[i][s.p[i].length - n])}. Choose where to put it, or press Enter again to send it to the best spot.`);
      }
      const h = held; held = null; mark();
      if (h.a === i) return tap(h.a, h.n);
      const m = g.legal(s).find(q => q[0] === 0 && q[1] === h.a && q[2] === h.n && (q[3] === i || (g.piles[i].t === 'F' && g.piles[q[3]].t === 'F')));
      if (m) { cur = { i: m[3], n: 1 }; on.move(m); } else { shake(group(h.a, h.n)); on.say("It can't go there"); }
    }
    // The flock: every card takes off in a slow arc, then the table settles.
    function celebrate() {
      if (opt.calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const W = el.clientWidth, H = el.clientHeight; let i = 0;
      const top = [...els.values()].filter(e => g.F.includes(+e.dataset.p) || g.fam !== 'build').slice(0, 104);
      for (const e of top.sort((a, b) => b.dataset.n - a.dataset.n)) {
        const w = where.get(+e.dataset.c), d = Math.random() < 0.5 ? -1 : 1, x = w.x + d * (80 + Math.random() * W * 0.6), y = -geo.ch - 80 - Math.random() * 160, k = i++;
        const dip = w.y + 60 + Math.random() * (H - w.y) * 0.5;
        e.classList.remove('buried'); e.classList.add('fly');
        const a = e.animate([{ transform: `translate(${w.x}px,${w.y}px)` }, { transform: `translate(${(w.x * 2 + x) / 3}px,${dip}px) rotate(${d * 14}deg)`, offset: 0.4, easing: 'ease-in' }, { transform: `translate(${x}px,${y}px) rotate(${d * 40}deg)` }], { duration: 1500 + Math.random() * 500, delay: k * 16, easing: 'ease-out', fill: 'backwards' });
        a.onfinish = a.oncancel = () => { e.classList.remove('fly'); e.classList.add('buried'); };
      }
      setTimeout(() => { if (s && g.won(s)) draw('still'); }, 3200);
    }
    new ResizeObserver(() => { if (g && s && el.clientWidth) draw('still'); }).observe(el);
    return { show, celebrate, draw, hint, mark, key, shake: i => { const e = topOf(i); if (e) shake([e]); }, el, cards: els, get geo() { return geo; } };
  }
  root.SWBoard = Board;
})(globalThis);
