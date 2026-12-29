// Each game has its own place. Flat paper-cut scenery, drawn in a few shapes so it costs almost nothing.
const land = (color, h, d) => `<svg class="land" style="height:${h}%" viewBox="0 0 400 100" preserveAspectRatio="none"><path fill="${color}" d="${d}"/></svg>`;
const HILL_A = 'M0 100 V48 C60 10 130 8 210 40 S350 70 400 30 V100 Z';
const HILL_B = 'M0 100 V30 C70 60 140 66 220 34 S360 6 400 44 V100 Z';
const DUNE = 'M0 100 V60 C90 10 170 70 250 46 S360 20 400 52 V100 Z';
const cloud = (x, y, s, t) => `<svg class="cloud" style="left:${x}%;top:${y}%;width:calc(var(--u)*${s});animation-duration:${t}s" viewBox="0 0 120 60"><path fill="#fff" d="M22 56a20 20 0 0 1 2-40 28 28 0 0 1 52-6 22 22 0 0 1 24 46Z"/></svg>`;
const sun = (x, y) => `<svg class="sun" style="left:${x}%;top:${y}%" viewBox="-60 -60 120 120"><g class="spin">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<path transform="rotate(${a})" d="M-6 -38 L0 -56 L6 -38Z" fill="#ffc61a"/>`).join('')}</g><circle r="33" fill="#ffd84a"/></svg>`;
const star = (x, y, s, d) => `<i class="twinkle" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:-${d}s"></i>`;
const daisy = (x, y, c) => `<svg class="daisy" style="left:${x}%;bottom:${y}%" viewBox="-20 -20 40 60"><path d="M0 0V38" stroke="#2f8a3a" stroke-width="4"/>${[0, 72, 144, 216, 288].map((a) => `<ellipse transform="rotate(${a})" cy="-10" rx="6" ry="9" fill="${c}"/>`).join('')}<circle r="6" fill="#ffc61a"/></svg>`;
const weed = (x, h, c, d) => `<svg class="weed" style="left:${x}%;height:${h}%;animation-delay:-${d}s" viewBox="0 0 40 200" preserveAspectRatio="none"><path fill="none" stroke="${c}" stroke-width="14" stroke-linecap="round" d="M20 200 C-10 150 50 120 20 80 S30 30 20 8"/></svg>`;
const leafy = (side, y, rot, c) => `<svg class="leafy" style="${side}:-4%;top:${y}%;transform:rotate(${rot}deg)" viewBox="0 0 160 80"><path fill="${c}" d="M0 40 C40 -16 120 -8 160 40 C120 88 40 96 0 40Z"/><path d="M6 40 H146" stroke="rgba(0,0,0,.14)" stroke-width="4"/></svg>`;

export const SCENES = {
  home: { sky: '#7ad3ff', html: sun(-9, -5) + cloud(34, 1, 22, 40) + cloud(48, 17, 18, 55) + land('#a5df6b', 66, HILL_A) + land('#7ccb4e', 45, HILL_B) + land('#57b344', 22, HILL_A) },
  meet: { sky: '#ffd447', html: `<svg class="rays" viewBox="-100 -100 200 200">${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30})" d="M0 0 L-13 -140 H13Z" fill="#ffdf73"/>`).join('')}</svg>` },
  trace: { sky: '#9ddc62', html: `${daisy(4, 6, '#fff')}${daisy(88, 12, '#ff9cc6')}${daisy(14, 60, '#ffb3d1')}${daisy(84, 58, '#fff')}${daisy(5, 34, '#fff')}` },
  sketch: { sky: '#251f5c', html: [[8, 18, 6, 0], [22, 32, 4, 1], [84, 20, 7, 2], [92, 44, 4, 0.5], [12, 72, 5, 1.6], [70, 12, 4, 2.4], [88, 78, 6, 1.2], [40, 90, 4, 0.2], [30, 15, 5, 2.8]].map((s) => star(...s)).join('') + `<svg class="moonlet" viewBox="0 0 60 60"><path fill="#ffe27a" d="M42 6a26 26 0 1 0 12 34A22 22 0 0 1 42 6Z"/></svg>` },
  pop: { sky: '#19b5d8', html: land('#1094ba', 40, HILL_A) + weed(4, 42, '#2dbd7f', 0) + weed(12, 28, '#1f9d6b', 1.4) + weed(84, 34, '#2dbd7f', 2) + weed(92, 48, '#1f9d6b', 0.7) + land('#f3d08a', 12, HILL_B) },
  tree: { sky: '#ffcf8f', html: cloud(6, 14, 20, 48) + cloud(66, 9, 16, 60) + land('#b9d957', 60, HILL_B) + land('#86c440', 54, 'M0 100 V20 C90 6 180 0 250 6 S360 16 400 8 V100 Z') },
  fog: { sky: '#9466d6', html: '<div class="wallpaper"></div>' },
  match: { sky: '#ffb9d3', html: cloud(8, 16, 18, 50) + cloud(70, 26, 16, 44) + land('#ff8fb8', 44, HILL_A) + land('#f76a9f', 20, HILL_B) },
  build: { sky: '#2a68c8', html: '<div class="blueprint"></div>' },
  feed: { sky: '#8fe0c2', html: '<div class="tiles"></div><div class="table"></div>' },
  hunt: { sky: '#17805f', html: leafy('left', -4, 24, '#2ba673') + leafy('right', 0, -28, '#0f6a4d') + leafy('left', 30, -18, '#0f6a4d') + leafy('right', 36, 20, '#2ba673') + leafy('left', 82, 12, '#2ba673') + leafy('right', 84, -12, '#0f6a4d') },
  train: { sky: '#ffbf94', html: `<svg class="sunset" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ffe08a"/></svg>` + land('#f79a6b', 56, DUNE) + land('#e9774b', 38, HILL_A) },
  maze: { sky: '#8edb9a', html: `${daisy(3, 3, '#fff')}${daisy(90, 5, '#ff9cc6')}${daisy(46, 1, '#ffe27a')}${daisy(5, 84, '#ffb3d1')}${daisy(90, 82, '#fff')}` },
  sling: { sky: '#8fd8ff', html: cloud(4, 40, 18, 46) + cloud(68, 48, 20, 58) + land('#ffe3a1', 34, DUNE) + land('#f6c667', 20, HILL_A) },
  pipes: { sky: '#ffe9a8', html: sun(80, -4) + land('#b98552', 30, HILL_B) + land('#8f5f36', 14, HILL_A) },
  potion: { sky: '#46307d', html: [[8, 26, 6, 0], [88, 30, 7, 2], [18, 52, 4, 1], [92, 62, 5, 0.5], [6, 74, 5, 1.6]].map((s) => star(...s)).join('') + land('#6a4bb0', 34, HILL_A) + land('#2f1f5c', 18, HILL_B) },
  say: { sky: '#2c3f86', html: [[8, 22, 6, 0], [86, 26, 5, 2], [14, 48, 4, 1], [92, 56, 6, 0.5], [6, 70, 5, 1.6]].map((s) => star(...s)).join('') + land('#41579f', 38, HILL_A) + land('#22326e', 20, HILL_B) },
  sing: { sky: '#5b1a5e', html: '<div class="beam b1"></div><div class="beam b2"></div><div class="curtain left"></div><div class="curtain right"></div>' },
};
