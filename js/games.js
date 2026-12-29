// The 28 games: rules, table layouts and how-to-play text.
(function (root) {
  'use strict';
  const { make, DOWN, INF, range } = root.SWEngine || require('./engine.js');
  const down = c => c | DOWN;
  // Layout units: x in card widths, y in card heights.
  const col = (x, y = 0) => ({ t: 'T', x, y, fan: 'd' });
  const cell = (x, y = 0) => ({ t: 'C', x, y });
  const found = (x, y, suit) => ({ t: 'F', x, y, suit });
  const stock = (x, y) => ({ t: 'S', x, y }), waste = (x, y, n = 1) => ({ t: 'W', x, y, show: n }), bin = (x, y) => ({ t: 'X', x, y });
  // Deal columns: downs[i] face down then ups[i] face up. The rest goes to the stock.
  const deal = (downs, ups) => (s, d, g) => {
    let k = 0;
    g.T.forEach((t, i) => { const a = []; for (let n = 0; n < downs[i]; n++) a.push(down(d[k++])); for (let n = 0; n < ups[i]; n++) a.push(d[k++]); s.p[t] = a; });
    if (g.S >= 0) s.p[g.S] = d.slice(k).reverse().map(down);
    return k;
  };
  const rows = n => (s, d, g) => { d.forEach((c, i) => { s.p[g.T[i % n]] = s.p[g.T[i % n]].concat(c); }); };
  const fill = (n, v) => Array(n).fill(v);

  const klondike = extra => ({
    fam: 'build', build: 'alt', grp: 'seq', empty: 'king', back: true, hidden: true, stock: 'waste', redeals: INF, size: [7, 3.4],
    layout: () => [...range(7).map(i => col(i, 1.2)), ...range(4).map(i => found(3 + i, 0, i)), stock(0, 0), waste(1, 0, extra.draw)],
    setup: deal(range(7), fill(7, 1)), ...extra
  });
  const spider = extra => ({
    fam: 'build', decks: 2, build: 'any', grpBuild: 'suit', grp: 'seq', empty: 'any', found: 'run', stock: 'row', fullRows: true, size: [10, 3.6],
    layout: () => [...range(10).map(i => col(i, 1.2)), ...range(8).map(i => found(2 + i, 0, 0)), stock(0, 0)],
    setup: deal([5, 5, 5, 5, 4, 4, 4, 4, 4, 4], fill(10, 1)), ...extra
  });
  const scorpion = extra => ({
    fam: 'build', build: 'suit', grp: 'any', found: 'run', stock: 'row', rowCols: 3, size: [7, 3.6],
    layout: () => [...range(7).map(i => col(i, 1.2)), ...range(4).map(i => found(3 + i, 0, 0)), stock(0, 0)],
    setup: deal([3, 3, 3, 3, 0, 0, 0], [4, 4, 4, 4, 7, 7, 7]), ...extra
  });
  const yukon = extra => ({
    fam: 'build', grp: 'any', empty: 'king', back: true, hidden: true, size: [8.2, 4.2],
    layout: () => [...range(7).map(i => col(i)), ...range(4).map(i => found(7.2, i * 1.05, i))],
    setup: deal([0, 1, 2, 3, 4, 5, 6], [1, 5, 5, 5, 5, 5, 5]), ...extra
  });
  const pyramid = [];
  for (let r = 0; r < 7; r++) for (let i = 0; i <= r; i++) pyramid.push({ t: 'T', x: 3 - r / 2 + i, y: r * 0.42, cover: r < 6 ? [(r + 1) * (r + 2) / 2 + i, (r + 1) * (r + 2) / 2 + i + 1] : null });
  const peaks = [];
  [[1.5, 4.5, 7.5], [1, 2, 4, 5, 7, 8], [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5], range(10)].forEach((xs, r) => xs.forEach(x => peaks.push({ t: 'T', x, y: r * 0.5, row: r })));
  peaks.forEach(a => { a.cover = a.row === 3 ? null : peaks.map((b, i) => (b.row === a.row + 1 && Math.abs(b.x - a.x) === 0.5 ? i : -1)).filter(i => i >= 0); });

  const DEFS = [
    klondike({ id: 'k1', name: 'Klondike', draw: 1, basic: true, group: 'Classics', level: 1, blurb: 'The solitaire everyone knows, one card at a time.',
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in alternating colours, like a red 6 on a black 7.', 'Move whole sequences together. Only a king can fill an empty column.', 'Tap the stock to turn one card. Go through it as often as you like.'] }),
    klondike({ id: 'k3', name: 'Klondike, draw 3', draw: 3, basic: true, group: 'Classics', level: 2, blurb: 'Three cards at a time, and only the top one plays.',
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in alternating colours. Only a king can fill an empty column.', 'The stock turns three cards at a time, and you can play only the top one.', 'Playing one waste card changes which cards come up next time through.'] }),
    spider({ id: 's1', name: 'Spider, 1 suit', suits: 1, basic: true, group: 'Spider family', level: 1, blurb: 'Two decks, all spades. A gentle way into Spider.',
      goal: 'Make eight runs from king down to ace. Finished runs leave the table.',
      how: ['Build columns down by rank. Any card or sequence can fill an empty column.', 'Tap the stock to deal one card to every column.', 'Fill every empty column before you deal.'] }),
    { id: 'fc', name: 'FreeCell', basic: true, group: 'Open games', level: 2, blurb: 'Every card in view. Almost pure skill.', classic: true,
      fam: 'build', build: 'alt', grp: 'seq', empty: 'any', size: [8, 3.6],
      layout: () => [...range(8).map(i => col(i, 1.2)), ...range(4).map(i => cell(i)), ...range(4).map(i => found(4 + i, 0, i))], setup: rows(8),
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in alternating colours.', 'Each of the four free cells holds one card.', 'The more cells and columns you have empty, the longer the sequence you can move.'] },

    klondike({ id: 'kv', name: 'Klondike, Vegas rules', draw: 3, redeals: 2, vegas: true, group: 'Classics', level: 4, blurb: 'Draw three, three times through, and every card counts.',
      goal: 'Score as many points as you can: start on -52 and earn 5 for each card you send up.',
      how: ['Build columns down in alternating colours. Only a king can fill an empty column.', 'The stock turns three cards at a time, and you go through it three times in all.', 'Send up 11 cards to finish above zero.'] }),
    { id: 'dk', name: 'Double Klondike', group: 'Classics', level: 2, blurb: 'Two decks, nine columns, a longer game.', decks: 2,
      fam: 'build', build: 'alt', grp: 'seq', empty: 'king', back: true, hidden: true, stock: 'waste', redeals: INF, draw: 1, size: [10, 3.7],
      layout: () => [...range(9).map(i => col(0.5 + i, 1.2)), ...range(8).map(i => found(2 + i, 0, i % 4)), stock(0, 0), waste(1, 0)], setup: deal(range(9), fill(9, 1)),
      goal: 'Build eight suits up from ace to king.',
      how: ['Build columns down in alternating colours. Only a king can fill an empty column.', 'There are two of every card, so each suit is built twice.', 'Tap the stock to turn one card. Go through it as often as you like.'] },
    { id: 'eh', name: 'Easthaven', group: 'Classics', level: 3, blurb: 'Klondike building with Spider dealing.',
      fam: 'build', build: 'alt', grp: 'seq', empty: 'king', back: true, hidden: true, stock: 'row', size: [7, 3.6],
      layout: () => [...range(7).map(i => col(i, 1.2)), ...range(4).map(i => found(3 + i, 0, i)), stock(0, 0)], setup: deal(fill(7, 2), fill(7, 1)),
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in alternating colours. Only a king can fill an empty column.', 'Tap the stock to deal one card to every column.', 'Clear what you can before each deal, because it buries your sequences.'] },
    { id: 'cf', name: 'Canfield', group: 'Classics', level: 4, blurb: 'A 13-card reserve and a different starting rank every time.',
      fam: 'build', build: 'alt', wrap: true, grp: 'seq', empty: 'any', back: true, base: true, stock: 'waste', redeals: INF, draw: 3, size: [6.4, 3.4],
      layout: () => [...range(4).map(i => col(2.4 + i, 1.2)), ...range(4).map(i => found(2.4 + i, 0, i)), stock(0, 0), waste(1, 0, 3), { t: 'R', x: 0, y: 1.3, fan: 's' }],
      setup: (s, d, g) => { s.p[g.R] = d.slice(0, 13).map(down); const f = d[13]; s.b = g.RANK[f]; s.p[g.F[g.SUIT[f]]] = [f]; g.T.forEach((t, i) => { s.p[t] = [d[14 + i]]; }); s.p[g.S] = d.slice(18).reverse().map(down); },
      goal: 'Build all four suits up from the rank of the first card dealt, going round from king to ace.',
      how: ['Build columns down in alternating colours. A king can go on an ace.', 'Empty columns fill from the reserve while it lasts.', 'The stock turns three cards at a time, with no limit on passes.'] },
    { id: 'ft', name: 'Forty Thieves', group: 'Classics', level: 5, blurb: 'Two decks, one pass, one card at a time. Brutal.', decks: 2,
      fam: 'build', build: 'suit', grp: 'one', empty: 'any', stock: 'waste', redeals: 0, draw: 1, size: [10, 3.5],
      layout: () => [...range(10).map(i => col(i, 1.2)), ...range(8).map(i => found(2 + i, 0, i % 4)), stock(0, 0), waste(1, 0)], setup: deal(fill(10, 0), fill(10, 4)),
      goal: 'Build eight suits up from ace to king.',
      how: ['Build columns down in the same suit.', 'Move one card at a time. Any card can fill an empty column.', 'You go through the stock once only.'] },

    spider({ id: 's2', name: 'Spider, 2 suits', suits: 2, group: 'Spider family', level: 3, blurb: 'Spades and hearts. The balanced Spider.',
      goal: 'Make eight runs from king down to ace, each in one suit.',
      how: ['Build columns down by rank, in any suit.', 'You can only move a sequence when it is all one suit.', 'Fill every empty column before you deal a new row.'] }),
    spider({ id: 's4', name: 'Spider, 4 suits', suits: 4, group: 'Spider family', level: 5, blurb: 'The full game. Few people win it.',
      goal: 'Make eight runs from king down to ace, each in one suit.',
      how: ['Build columns down by rank, in any suit.', 'You can only move a sequence when it is all one suit.', 'Fill every empty column before you deal a new row.'] }),
    { id: 'sr', name: 'Spiderette', group: 'Spider family', level: 4, blurb: 'Spider with one deck on a Klondike table.',
      fam: 'build', build: 'any', grpBuild: 'suit', grp: 'seq', empty: 'any', found: 'run', stock: 'row', fullRows: true, size: [7, 3.6],
      layout: () => [...range(7).map(i => col(i, 1.2)), ...range(4).map(i => found(3 + i, 0, 0)), stock(0, 0)], setup: deal(range(7), fill(7, 1)),
      goal: 'Make four runs from king down to ace, each in one suit.',
      how: ['Build columns down by rank, in any suit.', 'You can only move a sequence when it is all one suit.', 'Fill every empty column before you deal a new row.'] },
    { id: 'ss', name: 'Simple Simon', group: 'Spider family', level: 3, blurb: 'Spider with no stock and nothing hidden.',
      fam: 'build', build: 'any', grpBuild: 'suit', grp: 'seq', empty: 'any', found: 'run', size: [10, 3.6],
      layout: () => [...range(10).map(i => col(i, 1.2)), ...range(4).map(i => found(3 + i, 0, 0))], setup: deal(fill(10, 0), [8, 8, 8, 7, 6, 5, 4, 3, 2, 1]),
      goal: 'Make four runs from king down to ace, each in one suit.',
      how: ['Build columns down by rank, in any suit.', 'You can only move a sequence when it is all one suit.', 'Any card or sequence can fill an empty column.'] },
    scorpion({ id: 'sc', name: 'Scorpion', empty: 'king', group: 'Spider family', level: 4, blurb: 'Move any face-up card, with everything on top of it.',
      goal: 'Make four runs from king down to ace, each in one suit.',
      how: ['Build columns down in the same suit.', 'Pick up any face-up card and everything on top comes too, in any order.', 'Only a king can fill an empty column. The stock deals three last cards.'] }),
    scorpion({ id: 'wa', name: 'Wasp', empty: 'any', group: 'Spider family', level: 2, blurb: 'Scorpion with a kinder rule for empty columns.',
      goal: 'Make four runs from king down to ace, each in one suit.',
      how: ['Build columns down in the same suit.', 'Pick up any face-up card and everything on top comes too, in any order.', 'Anything can fill an empty column. The stock deals three last cards.'] }),

    yukon({ id: 'yk', name: 'Yukon', build: 'alt', group: 'Open games', level: 3, blurb: 'Klondike with no stock and bolder moves.',
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in alternating colours.', 'Pick up any face-up card and everything on top comes too, in any order.', 'Only a king can fill an empty column.'] }),
    yukon({ id: 'ru', name: 'Russian', build: 'suit', group: 'Open games', level: 5, blurb: 'Yukon, but every column builds in one suit.',
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in the same suit.', 'Pick up any face-up card and everything on top comes too, in any order.', 'Only a king can fill an empty column.'] }),
    { id: 'bg', name: "Baker's Game", group: 'Open games', level: 4, blurb: 'FreeCell built in suit. Older and harder.',
      fam: 'build', build: 'suit', grp: 'seq', empty: 'any', size: [8, 3.6],
      layout: () => [...range(8).map(i => col(i, 1.2)), ...range(4).map(i => cell(i)), ...range(4).map(i => found(4 + i, 0, i))], setup: rows(8),
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in the same suit.', 'Each of the four free cells holds one card.', 'The more cells and columns you have empty, the longer the sequence you can move.'] },
    { id: 'eo', name: 'Eight Off', group: 'Open games', level: 3, blurb: 'Eight cells, four of them already full.',
      fam: 'build', build: 'suit', grp: 'seq', empty: 'king', size: [9.2, 4.2],
      layout: () => [...range(8).map(i => col(i, 1.2)), ...range(8).map(i => cell(i)), ...range(4).map(i => found(8.2, i * 1.05, i))],
      setup: (s, d, g) => { rows(8)(s, d.slice(0, 48), g); d.slice(48).forEach((c, i) => { s.p[g.C[i]] = [c]; }); },
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in the same suit.', 'Each of the eight cells holds one card. Four start full.', 'Only a king can fill an empty column.'] },
    { id: 'sh', name: 'Seahaven Towers', group: 'Open games', level: 3, blurb: 'Ten short columns and four towers.',
      fam: 'build', build: 'suit', grp: 'seq', empty: 'king', size: [10, 3.6],
      layout: () => [...range(10).map(i => col(i, 1.2)), ...range(4).map(i => cell(3 + i)), ...[0, 1, 8, 9].map((x, i) => found(x, 0, i))],
      setup: (s, d, g) => { rows(10)(s, d.slice(0, 50), g); s.p[g.C[1]] = [d[50]]; s.p[g.C[2]] = [d[51]]; },
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down in the same suit.', 'Each of the four cells holds one card. Two start full.', 'Only a king can fill an empty column.'] },
    { id: 'pg', name: 'Penguin', group: 'Open games', level: 3, blurb: 'Free the beak at the bottom of the first column.',
      fam: 'build', build: 'suit', wrap: true, grp: 'seq', freeRuns: true, empty: 'below', base: true, size: [8.2, 4.2],
      layout: () => [...range(7).map(i => col(i, 1.2)), ...range(7).map(i => cell(i)), ...range(4).map(i => found(7.2, i * 1.05, i))],
      setup: (s, d, g) => { const b = g.RANK[d[0]]; s.b = b; const rest = []; d.forEach((c, i) => { if (i && g.RANK[c] === b) s.p[g.F[g.SUIT[c]]] = [c]; else rest.push(c); }); g.T.forEach((t, i) => { s.p[t] = rest.slice(i * 7, i * 7 + 7); }); },
      goal: 'Build all four suits up from the rank of the beak, going round from king to ace.',
      how: ['The beak is the bottom card of the first column. The other three of its rank start your suits.', 'Build columns down in the same suit, and move sequences of any length.', 'An empty column takes only the rank just below the beak. Seven cells hold one card each.'] },
    { id: 'bc', name: 'Beleaguered Castle', group: 'Open games', level: 4, blurb: 'Aces out, no cells, no mercy.',
      fam: 'build', build: 'any', grp: 'one', empty: 'any', size: [9.2, 4.25],
      layout: () => [...range(4).map(i => col(i)), ...range(4).map(i => col(5.2 + i)), ...range(4).map(i => found(4.1, i * 1.06, i))],
      setup: (s, d, g) => { for (const f of g.F) s.p[f] = [g.piles[f].suit * 13]; rows(8)(s, d.filter(c => g.RANK[c] !== 0), g); },
      goal: 'Build all four suits up to the king. The aces are already out.',
      how: ['Build columns down by rank, in any suit.', 'Move one card at a time.', 'Any card can fill an empty column.'] },
    { id: 'bd', name: "Baker's Dozen", group: 'Open games', level: 3, blurb: 'Thirteen columns with the kings at the bottom.',
      fam: 'build', build: 'any', grp: 'one', empty: 'none', size: [13, 3.4],
      layout: () => [...range(13).map(i => col(i, 1.2)), ...range(4).map(i => found(4.5 + i, 0, i))],
      setup: (s, d, g) => { rows(13)(s, d, g); for (const t of g.T) s.p[t] = [...s.p[t].filter(c => g.RANK[c] === 12), ...s.p[t].filter(c => g.RANK[c] !== 12)]; },
      goal: 'Build all four suits up from ace to king.',
      how: ['Build columns down by rank, in any suit.', 'Move one card at a time.', 'Empty columns stay empty.'] },

    { id: 'py', name: 'Pyramid', group: 'Quick games', level: 3, blurb: 'Pair cards that add up to 13.',
      fam: 'pairs', stock: 'waste', redeals: 2, draw: 1, tableau: 28, size: [7, 5.0],
      layout: () => [...pyramid.map(p => ({ ...p })), stock(1, 3.75), waste(2.1, 3.75), bin(5, 3.75)],
      setup: (s, d, g) => { g.T.forEach((t, i) => { s.p[t] = [d[i]]; }); s.p[g.S] = d.slice(28).reverse().map(down); },
      goal: 'Clear the pyramid by removing pairs that add up to 13.',
      how: ['Jacks count 11 and queens 12. Kings go on their own.', 'A card is open when nothing covers it. The top waste card is open too.', 'You go through the stock three times in all.'] },
    { id: 'tp', name: 'TriPeaks', group: 'Quick games', level: 1, blurb: 'Run up and down the ranks to clear three peaks.',
      fam: 'golf', wrap: true, stock: 'waste', redeals: 0, draw: 1, tableau: 28, size: [10, 3.9],
      layout: () => [...peaks.map(p => ({ ...p })), stock(3.8, 2.8), waste(5.2, 2.8)],
      setup: (s, d, g) => { g.T.forEach((t, i) => { s.p[t] = [i < 18 ? down(d[i]) : d[i]]; }); s.p[g.W] = [d[28]]; s.p[g.S] = d.slice(29).reverse().map(down); },
      goal: 'Clear all three peaks.',
      how: ['Play any open card that is one higher or lower than the waste card.', 'Ace and king are next to each other.', 'When nothing plays, tap the stock for a new card. You go through it once.'] },
    { id: 'gf', name: 'Golf', group: 'Quick games', level: 3, blurb: 'Seven columns, one long run.',
      fam: 'golf', stock: 'waste', redeals: 0, draw: 1, tableau: 35, size: [7, 3.5],
      layout: () => [...range(7).map(i => col(i)), stock(2.4, 2.45), waste(3.6, 2.45)],
      setup: (s, d, g) => { g.T.forEach((t, i) => { s.p[t] = d.slice(i * 5, i * 5 + 5); }); s.p[g.W] = [d[35]]; s.p[g.S] = d.slice(36).reverse().map(down); },
      goal: 'Clear all seven columns.',
      how: ['Play the last card of any column if it is one higher or lower than the waste card.', 'Ace and king are not next to each other.', 'When nothing plays, tap the stock for a new card. You go through it once.'] },
    { id: 'bh', name: 'Black Hole', group: 'Quick games', level: 2, blurb: 'Seventeen stars fall into one black hole.',
      fam: 'golf', wrap: true, tableau: 51, size: [9, 3.5],
      layout: () => [...range(17).map(i => ({ t: 'T', x: i < 9 ? i : i < 13 ? i - 9 : i - 8, y: i < 9 ? 0 : 1.8, fan: 'd' })), waste(4, 1.8)],
      setup: (s, d, g) => { const r = d.filter(c => c !== 0); s.p[g.W] = [0]; g.T.forEach((t, i) => { s.p[t] = r.slice(i * 3, i * 3 + 3); }); },
      goal: 'Play every card into the black hole.',
      how: ['Play the last card of any pile if it is one higher or lower than the card in the hole.', 'Ace and king are next to each other.', 'There is no stock, so plan the whole run.'] },
    { id: 'au', name: 'Aces Up', group: 'Quick games', level: 4, blurb: 'Discard down to the four aces.',
      fam: 'aces', stock: 'row', size: [6.6, 2.7],
      layout: () => [...range(4).map(i => col(1.3 + i)), stock(0, 0), bin(5.6, 0)],
      setup: (s, d, g) => { g.T.forEach((t, i) => { s.p[t] = [d[i]]; }); s.p[g.S] = d.slice(4).reverse().map(down); },
      goal: 'Finish with only the four aces on the table.',
      how: ['Tap the last card of a column to discard it if another column ends in a higher card of the same suit.', 'Aces are high. Any last card can move to an empty column.', 'Tap the stock to deal one card to every column.'] }
  ];
  // Search weights, found by automatic tuning (tools/tune.js). They steer the solver; they never change the rules.
  const H = (up, empty, down, low, broken, next, stock, waste) => ({ up, cell: 0, empty, down, low, broken, next, stock, waste });
  const O = (up, cell, empty, low, broken, next, stock, waste) => ({ up, cell, empty, down: 0.1, low, broken, next, stock, waste });
  const P = (empty, down, head, mixed, broken, deep, stock) => ({ empty, down, head, mixed, broken, deep, stock });
  const TUNED = {
    k1: [H(12.4, 0.19, 10.38, 0.36, 1.38, 0.56, 2.34, 1.89), 0.31], k3: [H(1.92, 0.3, 13.15, 0.94, 0.67, 0.11, 0.98, 1.31), 0.27],
    eh: [H(4.33, 1.91, 9.3, 0.85, 1.97, 0.62, 0.99, 6.73), 0.36], yk: [H(1.47, 0.88, 59.51, 2.72, 1.44, 0.56, 4.62, 7.53), 0.14],
    cf: [O(1.09, 1.73, 0.81, 0.62, 1.6, 1.43, 1.42, 1.43), 0.49], fc: [O(24.25, 5.59, 2.46, 0.79, 0.46, 1.81, 2.09, 5.34), 0.24],
    bc: [O(3.99, 3.92, 1.04, 1.91, 1.2, 1.65, 0.75, 1.24), 0.28], ft: [O(4.98, 5.76, 3.22, 0.85, 0.15, 0.7, 2.41, 4.4), 0.36],
    s1: [P(10.18, 11.16, 1.5, 3.99, 11.76, 0.35, 11.2), 0.45], s2: [P(9.37, 8.87, 0.64, 2.05, 4.01, 0.17, 3.17), 0.49],
    s4: [P(6.1, 4.38, 0.89, 2.44, 5.81, 0.16, 4.72), 0.07], sr: [P(23.87, 26.33, 5.15, 16.66, 4.55, 0.2, 2.43), 0.43], sc: [P(19.53, 23.99, 1.27, 7.66, 7.11, 0.8, 1.21), 0.35]
  };
  Object.assign(TUNED, { dk: TUNED.k1, kv: TUNED.k3, ru: TUNED.yk, bg: TUNED.fc, bd: TUNED.bc, ss: TUNED.sr, wa: TUNED.sc });
  const list = DEFS.map(d => { const [tune, w] = TUNED[d.id] || []; return make({ ...d, tune, w }); });
  const byId = Object.fromEntries(list.map(g => [g.id, g]));
  root.SWGames = { list, byId };
  if (typeof module !== 'undefined') module.exports = root.SWGames;
})(typeof globalThis !== 'undefined' ? globalThis : this);
