// Runs the solver off the page so the table never freezes.
'use strict';
importScripts('engine.js', 'games.js', 'solver.js');
const { byId } = self.SWGames, { solve, prove, solveWell } = self.SWSolver;

function replay(g, seed, moves, pos) {
  const all = [g.deal(seed)];
  for (let i = 0; i < pos; i++) all.push(g.apply(all[i], moves[i]));
  return all;
}
const jobs = {
  // Look for a winnable deal, starting from a random number.
  find({ game, max, ms }) {
    const g = byId[game], until = Date.now() + ms;
    while (Date.now() < until) {
      const seed = 1 + Math.floor(Math.random() * max);
      if (solve(g, g.deal(seed), { nodes: 6000, ms: 900 }).r === 'won') return { seed };
    }
    return { seed: 0 };
  },
  check({ game, seed, moves, pos, nodes, ms }) {
    const g = byId[game], states = replay(g, seed, moves, pos);
    return solveWell(g, states[pos], { nodes, ms });
  },
  // Winning positions come first and lost ones stay lost, so the last winnable one can be found by halving.
  lastWin({ game, seed, moves, pos, nodes, ms }) {
    const g = byId[game], states = replay(g, seed, moves, pos), seen = {};
    const at = i => (seen[i] ||= prove(g, states[i], { nodes, ms }));
    if (at(pos).r === 'won') return { turn: pos, path: at(pos).path, next: null };
    let lo = -1, hi = pos;
    if (at(0).r === 'won') lo = 0;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (mid < 0) break; if (at(mid).r === 'won') lo = mid; else hi = mid; }
    if (lo < 0) return { turn: -1, path: null, next: at(pos).r };
    return { turn: lo, path: at(lo).path, next: at(lo + 1).r };
  }
};
self.onmessage = e => {
  const { id, job, args } = e.data || {};
  try { self.postMessage({ id, ok: true, out: jobs[job](args) }); }
  catch (err) { self.postMessage({ id, ok: false, error: String(err?.message || err) }); }
};
