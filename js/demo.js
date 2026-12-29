// The playable table on the front page. It uses the same rules, cards and solver as the extension.
(function () {
  'use strict';
  const el = document.getElementById('demo'), out = document.querySelector('#coach p'), undo = document.getElementById('undo');
  if (!el || !window.SWGames) return;
  document.body.insertAdjacentHTML('afterbegin', SWCards.sheet());
  document.documentElement.style.setProperty('--back', SWCards.BACKS.owl.art());
  const g = SWGames.byId.k1, brain = SWBrain(), DEALS = [12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 23, 26];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let turn = 0, seed, states, moves, busy = false;
  const s = () => states[states.length - 1], say = t => { out.textContent = t; };
  const board = SWBoard(el, { ready: () => !busy, move, stock: () => (g.canStock(s()) ? move([1]) : 0), say: () => {}, bad: () => {} });
  function draw(how) { board.show(g, s(), { calm }, how); undo.disabled = !moves.length; }
  function move(m) {
    if (!g.isLegal(s(), m)) return;
    states.push(g.apply(s(), m)); moves.push(m); draw();
    if (g.won(s())) { say('You won. There are 27 more games in the extension.'); board.celebrate(); }
  }
  function deal() { seed = DEALS[turn++ % DEALS.length]; states = [g.deal(seed)]; moves = []; draw('deal'); }
  undo.addEventListener('click', () => { if (moves.length) { moves.pop(); states.pop(); draw(); say('Undone. Undo is unlimited.'); } });
  document.getElementById('redeal').addEventListener('click', () => { deal(); say('A new deal, and it can be won.'); });
  document.getElementById('why').addEventListener('click', async () => {
    if (busy || g.won(s())) return;
    busy = true; say('Reading the table…'); let r = null; const at = moves.length;
    try { r = await brain.ask('check', { game: 'k1', seed, moves, pos: at, nodes: 40000, ms: 3500 }, 9000); } catch { /* handled below */ }
    busy = false;
    if (r && r.r === 'won' && r.path.length) { const e = SWCoach.explain(g, s(), r.path); board.hint(e.move); say(e.lead + ' ' + e.why.join(' ')); }
    else if (r && r.r === 'dead') say("This game can't be won from here. Undo a few moves and ask again.");
    else say('The solver could not settle this one in time. Undo a move and ask again.');
  });
  el.addEventListener('keydown', e => { if (board.key(e)) e.preventDefault(); });
  deal();
})();
