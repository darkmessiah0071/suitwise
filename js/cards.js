// All card art is drawn here as SVG symbols. Colours come from CSS variables, so decks can restyle it.
(function (root) {
  'use strict';
  const SUIT = [
    'M50 6C40 26 8 40 8 64c0 15 11 24 23 24 7 0 12-3 15-7-1 7-4 11-9 15h26c-5-4-8-8-9-15 3 4 8 7 15 7 12 0 23-9 23-24C92 40 60 26 50 6Z',
    'M50 94C38 78 6 60 6 34 6 18 17 8 29 8c9 0 17 5 21 14C54 13 62 8 71 8c12 0 23 10 23 26 0 26-32 44-44 60Z',
    'M50 4C60 22 74 37 90 50 74 63 60 78 50 96 40 78 26 63 10 50 26 37 40 22 50 4Z',
    'M50 5c12 0 21 9 21 20 0 7-3 12-7 16 3-1 6-2 9-2 12 0 21 9 21 21s-9 21-21 21c-8 0-14-3-18-9 1 11 4 18 10 23H35c6-5 9-12 10-23-4 6-10 9-18 9C15 81 6 72 6 60s9-21 21-21c3 0 6 1 9 2-4-4-7-9-7-16C29 14 38 5 50 5Z'
  ];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const WORDS = ['ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];
  const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'], SIGNS = ['♠', '♥', '♦', '♣'];
  const L = 27, M = 50, Q = 73;
  const PIPS = {
    2: [[M, 58], [M, 118]], 3: [[M, 56], [M, 88], [M, 120]], 4: [[L, 58], [Q, 58], [L, 118], [Q, 118]], 5: [[L, 58], [Q, 58], [M, 88], [L, 118], [Q, 118]],
    6: [[L, 56], [Q, 56], [L, 88], [Q, 88], [L, 120], [Q, 120]], 7: [[L, 56], [Q, 56], [M, 72], [L, 88], [Q, 88], [L, 120], [Q, 120]],
    8: [[L, 56], [Q, 56], [M, 72], [L, 88], [Q, 88], [M, 104], [L, 120], [Q, 120]], 9: [[L, 53], [Q, 53], [L, 76], [Q, 76], [M, 88], [L, 100], [Q, 100], [L, 123], [Q, 123]],
    10: [[L, 53], [Q, 53], [M, 64.5], [L, 76], [Q, 76], [L, 100], [Q, 100], [M, 111.5], [L, 123], [Q, 123]]
  };
  const pip = (s, x, y, z, extra = '') => `<use href="#suit${s}" x="${x - z / 2}" y="${y - z / 2}" width="${z}" height="${z}" ${extra}/>`;

  // The court are owls: jacks wear a feathered cap, queens a circlet, kings a crown.
  function owl(rank, s) {
    const hat = rank === 12
      ? '<path d="M29 58 25 36l13 9 12-14 12 14 13-9-4 22Z" fill="var(--gold)"/><circle cx="50" cy="49" r="3.4" fill="var(--i)"/><circle cx="38" cy="51" r="2.2" fill="var(--i)"/><circle cx="62" cy="51" r="2.2" fill="var(--i)"/>'
      : rank === 11
        ? '<path d="M27 58c5-11 14-15 23-15s18 4 23 15c-7-5-15-7-23-7s-16 2-23 7Z" fill="var(--gold)"/><circle cx="50" cy="40" r="5" fill="var(--gold)"/><circle cx="34" cy="46" r="3" fill="var(--gold)"/><circle cx="66" cy="46" r="3" fill="var(--gold)"/>'
        : '<path d="M28 58c0-13 9-20 22-20s22 7 22 20c-14-5-30-5-44 0Z" fill="var(--gold)"/><path d="M64 44c4-10 13-13 24-11-3 9-11 15-22 15Z" fill="var(--i)"/><path d="M66 47c6-5 12-9 19-12" stroke="var(--face)" stroke-width="1.6" fill="none"/>';
    return `<path d="M20 57c-3-7-3-13 0-20 5 6 11 9 17 11h26c6-2 12-5 17-11 3 7 3 13 0 20 5 9 7 20 7 32 0 30-15 45-37 45S13 119 13 89c0-12 2-23 7-32Z" fill="var(--i)"/>`
      + '<path d="M50 88c14 0 22 8 22 22 0 13-9 21-22 21s-22-8-22-21c0-14 8-22 22-22Z" fill="var(--face)"/>'
      + pip(s, 40, 104, 11) + pip(s, 60, 104, 11) + pip(s, 50, 119, 11)
      + '<path d="M17 84c-3 20 2 34 13 42-3-13-4-26-13-42ZM83 84c3 20-2 34-13 42 3-13 4-26 13-42Z" fill="var(--gold)"/>'
      + '<circle cx="35" cy="74" r="14.5" fill="var(--face)"/><circle cx="65" cy="74" r="14.5" fill="var(--face)"/><circle cx="35" cy="74" r="10" fill="var(--gold)"/><circle cx="65" cy="74" r="10" fill="var(--gold)"/><circle cx="35" cy="74" r="5.6" fill="var(--pupil)"/><circle cx="65" cy="74" r="5.6" fill="var(--pupil)"/><path d="M45 81h10l-5 9Z" fill="var(--gold)"/>' + hat;
  }
  function face(rank, s, big) {
    const two = rank === 9, r = RANKS[rank];
    const index = big
      ? `<text x="${two ? 3 : 6}" y="36" class="ix ixb"${two ? ' textLength="46" lengthAdjust="spacingAndGlyphs"' : ''}>${r}</text>` + pip(s, 76, 21, 33)
      : `<text x="${two ? 5 : 7}" y="27" class="ix"${two ? ' textLength="35" lengthAdjust="spacingAndGlyphs"' : ''}>${r}</text>` + pip(s, 82, 16.5, 22);
    let mid;
    if (big) mid = rank > 9 ? `<g transform="translate(9 25) scale(.82)">${owl(rank, s)}</g>` : pip(s, 50, 92, 62);
    else if (rank > 9) mid = `<g transform="translate(3.5 9) scale(.93)">${owl(rank, s)}</g>`;
    else if (rank === 0) mid = s === 0 ? pip(0, 50, 87, 84) + '<g fill="var(--gold)"><circle cx="35.500" cy="93" r="12.500"/><circle cx="64.500" cy="93" r="12.500"/></g><g fill="var(--pupil)"><circle cx="35.500" cy="93" r="6.800"/><circle cx="64.500" cy="93" r="6.800"/><path d="M45 103h10l-5 8Z"/></g>' : pip(s, 50, 88, 58);
    else mid = PIPS[rank + 1].map(([x, y]) => pip(s, x, y, rank > 7 ? 19 : 22, y > 90 ? `transform="rotate(180 ${x} ${y})"` : '')).join('');
    return `<symbol id="${big ? 'b' : 'f'}${s * 13 + rank}" viewBox="0 0 100 140"><g class="s${s}">${index}${mid}</g></symbol>`;
  }
  function sheet() {
    let h = SUIT.map((d, i) => `<symbol id="suit${i}" viewBox="0 0 100 100"><path d="${d}"/></symbol>`).join('');
    for (let s = 0; s < 4; s++) for (let r = 0; r < 13; r++) h += face(r, s, false) + face(r, s, true);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" class="sheet" aria-hidden="true">${h}</svg>`;
  }

  // Card backs: [background, line, accent]
  const svgUrl = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
  const wrapBack = (bg, inner, line) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140"><rect width="100" height="140" fill="${bg}"/>${inner}<rect x="5" y="5" width="90" height="130" rx="6" fill="none" stroke="${line}" stroke-width="1.500"/></svg>`);
  const scallops = (a, b) => { let h = ''; for (let y = 8; y >= 0; y--) for (let x = -1; x < 7; x++) { const cx = x * 18 + (y % 2 ? 9 : 0) + 5, cy = y * 16 + 6; h += `<circle cx="${cx}" cy="${cy}" r="12" fill="${a}" stroke="${b}" stroke-width="1.400"/><circle cx="${cx}" cy="${cy}" r="5" fill="none" stroke="${b}" stroke-width="1"/>`; } return `<svg x="5" y="5" width="90" height="130" viewBox="5 5 90 130">${h}</svg>`; };
  const BACKS = {
    owl: { name: 'Night owl', art: () => wrapBack('#26346b', `<path transform="translate(14 32) scale(.72)" d="${SUIT[0]}" fill="#f7f1e3"/><circle cx="38" cy="75" r="9.500" fill="#f2a93b"/><circle cx="62" cy="75" r="9.500" fill="#f2a93b"/><circle cx="38" cy="75" r="5" fill="#1b2447"/><circle cx="62" cy="75" r="5" fill="#1b2447"/><path d="M46 83h8l-4 7Z" fill="#1b2447"/>`, '#7484c4') },
    feather: { name: 'Feathers', art: () => wrapBack('#8f2f3a', scallops('#8f2f3a', '#e0a5a0'), '#e0a5a0') },
    moon: { name: 'Moon phases', premium: true, art: () => { let h = ''; for (let i = 0; i < 5; i++) { const y = 22 + i * 24, r = 9, o = [-14, -7, 0, 7, 14][i]; h += `<circle cx="50" cy="${y}" r="${r}" fill="#f1e2b8"/>${i === 2 ? '' : `<circle cx="${50 + o}" cy="${y}" r="${r + 0.6}" fill="#14363b"/>`}<circle cx="22" cy="${y}" r="1.500" fill="#f1e2b8"/><circle cx="78" cy="${y}" r="1.500" fill="#f1e2b8"/>`; } return wrapBack('#14363b', h, '#6fa3a0'); } },
    lattice: { name: 'Lattice', premium: true, art: () => { let h = ''; for (let i = -14; i < 14; i++) h += `<path d="M${i * 12} 0l140 140M${i * 12 + 140} 0L${i * 12} 140" stroke="#cfe3c4" stroke-width="1.200"/>`; return wrapBack('#2f5d3a', `<svg x="8" y="8" width="84" height="124" viewBox="8 8 84 124">${h}</svg>`, '#cfe3c4'); } },
    plume: { name: 'Plume', premium: true, art: () => wrapBack('#4a2b57', scallops('#4a2b57', '#d3b0dd'), '#d3b0dd') },
    dawn: { name: 'Dawn', premium: true, art: () => { let h = ''; for (let i = 9; i > 0; i--) h += `<circle cx="50" cy="135" r="${i * 14}" fill="${i % 2 ? '#e8793f' : '#f6c26b'}"/>`; return wrapBack('#f6c26b', `<svg x="5" y="5" width="90" height="130" viewBox="5 5 90 130">${h}</svg>`, '#fff3d6'); } }
  };
  // Tables and decks. Colours only: every pair keeps at least 4.5:1 contrast between text and background.
  const TABLES = { night: ['Night', '#1b2447'], moss: ['Moss', '#1f3d2f'], plum: ['Plum', '#3a2145', 1], slate: ['Slate', '#2b333b', 1], lagoon: ['Lagoon', '#0f3f4a', 1], walnut: ['Walnut', '#43291d', 1], paper: ['Paper', '#dfe3ea', 1] };
  const DECKS = { ivory: ['Ivory', '#fbf7ec', '#1b2447', '#c22f2b'], snow: ['Snow', '#ffffff', '#111318', '#d11f1f'], owlight: ['Owl light', '#232b45', '#e9e4d4', '#ff8d7d', 1], mint: ['Mint', '#e8f4ec', '#12403a', '#b8324f', 1], rose: ['Rosewood', '#fbeae6', '#4a1f2b', '#b3431c', 1] };
  root.SWCards = { TABLES, DECKS, sheet, RANKS, WORDS, SUITS, SIGNS, SUIT, BACKS };
})(globalThis);
