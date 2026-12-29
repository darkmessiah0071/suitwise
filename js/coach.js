// Turns a solver line into plain words.
(function (root) {
  'use strict';
  const { id, isDown, last } = SWEngine; const { RANKS, WORDS, SUITS, SIGNS } = SWCards;
  const short = (g, c) => RANKS[g.RANK[id(c)]] + SIGNS[g.SUIT[id(c)]];
  const spoken = (g, c) => `${WORDS[g.RANK[id(c)]]} of ${SUITS[g.SUIT[id(c)]]}`;
  const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth'];
  const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  function place(g, i) {
    const t = g.piles[i].t;
    if (t === 'T') return g.fam === 'build' || g.id === 'gf' || g.fam === 'aces' ? `the ${NTH[g.T.indexOf(i)]} column` : 'the table';
    return { F: 'the foundation', C: 'a free cell', W: g.id === 'bh' ? 'the black hole' : 'the waste', R: 'the reserve', S: 'the stock', X: 'the discard pile' }[t];
  }
  // One move in words.
  function tell(g, s, m, name = short) {
    if (m[0] === 1) return s.p[g.S].length ? (g.stock === 'row' ? 'Deal a new row' : 'Turn the stock') : 'Go through the stock again';
    if (m[0] === 2) {
      const a = name(g, last(s.p[m[1]]));
      return m[2] < 0 ? (g.fam === 'aces' ? `Discard ${a}` : `Remove ${a}`) : `Pair ${a} with ${name(g, last(s.p[m[2]]))}`;
    }
    const [, a, n, b] = m, c = name(g, s.p[a][s.p[a].length - n]), to = g.piles[b].t, on = last(s.p[b]);
    if (to === 'F') return `Send ${c} up`;
    if (to === 'C') return `Park ${c} in a free cell`;
    if (to === 'W') return `Play ${c}`;
    const what = n > 1 ? `${c} and the ${n - 1 === 1 ? 'card' : `${n - 1} cards`} on it` : c;
    return on === undefined ? `Move ${what} to the empty ${NTH[g.T.indexOf(b)]} column` : `Move ${what} onto ${name(g, on)}`;
  }
  function explain(g, s, path) {
    let k = 0, q = s;
    while (k < path.length && path[k][0] === 1) { q = g.apply(q, path[k]); k++; }
    const m = path[k] || path[0], rowDeal = path[0][0] === 1 && g.stock === 'row';
    const lead = rowDeal ? 'Deal a new row.' : k ? `Turn the stock ${times(k)}, then ${tell(g, q, m).replace(/^./, x => x.toLowerCase())}.` : `${tell(g, s, m)}.`;
    const why = [];
    if (rowDeal) { const plays = g.legal(s).some(x => x[0] === 0); why.push(plays ? 'The plays left on the table do not lead anywhere better, so it is time for fresh cards.' : 'Nothing on the table plays, so it is time for fresh cards.'); return { lead, why, move: path[0] }; }
    const after = g.apply(q, m), next = path[k + 1];
    if (g.fam === 'golf') {
      let run = 0; for (let i = k; i < path.length && path[i][0] !== 1; i++) run++;
      if (run > 1) why.push(`It starts a run of ${run} cards before you need the stock.`);
      const opened = g.T.filter(t => q.p[t].length && isDown(q.p[t][0]) && !isDown(after.p[t][0] ?? 0)).length;
      if (opened) why.push(`It uncovers ${opened === 1 ? 'a hidden card' : 'two hidden cards'}.`);
      if (!why.length) why.push('The other plays leave cards with nothing to follow them.');
    } else if (g.fam === 'pairs') {
      const covered = g.T.filter(t => q.p[t].length && g.piles[t].cover?.some(x => q.p[x].length) && !g.piles[t].cover.some(x => after.p[x].length)).length;
      if (covered) why.push(`It opens ${covered === 1 ? 'a card' : `${covered} cards`} further up the pyramid.`);
      why.push(m[2] >= 0 ? 'It uses this pair now, while both cards are open and nothing else needs them.' : 'Kings leave alone, so this costs you nothing.');
    } else if (m[0] === 2) why.push('A higher card of the same suit covers it, so it can go for good.');
    else {
      const [, a, n, b] = m, pa = q.p[a], under = pa[pa.length - n - 1], ta = g.piles[a].t, tb = g.piles[b].t;
      if (tb === 'F') why.push(g.RANK[id(last(pa))] <= 1 ? 'Low cards are never worth holding back.' : 'Nothing you still need depends on it staying down.');
      if (ta === 'T' && under !== undefined && isDown(under)) { const hid = pa.filter(isDown).length - 1; why.push(`It turns over a hidden card${hid ? `, with ${hid} more under it` : ''}.`); }
      if (ta === 'T' && under === undefined) why.push({ king: 'It clears a column for a king.', any: 'It clears a column, and an empty column takes anything.', none: 'It clears the column for good.' }[g.empty] || 'It clears a column.');
      if (ta === 'T' && under !== undefined && !isDown(under)) {
        const goes = next && next[0] === 0 && next[1] === a;
        why.push(goes ? `It frees ${short(g, under)}, which goes ${g.piles[next[3]].t === 'F' ? 'up' : `to ${place(g, next[3])}`} next.` : `It frees ${short(g, under)}.`);
      }
      if (tb === 'T' && q.p[b].length && g.found === 'run' && g.SUIT[id(last(q.p[b]))] === g.SUIT[id(pa[pa.length - n])]) why.push('It joins its own suit, so the cards can travel together.');
      if (ta === 'W') why.push('It takes a card out of the waste, which changes what comes up next.');
      if (ta === 'R') why.push(`It works through the reserve, with ${q.p[a].length - 1} left in it.`);
      if (ta === 'F') why.push('Bringing it back down gives another card somewhere to land.');
    }
    return { lead, why: why.slice(0, 2), move: path[0], play: m, turns: k };
  }
  root.SWCoach = { short, spoken, tell, explain, place };
})(globalThis);
