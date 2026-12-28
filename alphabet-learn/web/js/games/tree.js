// Shake the tree (really shake the phone, or rub/tap the leaves) and collect the right fruit.
import { letterSVG } from '../wobblet.js';
import { decoys, shuffle, play, rand, near, clamp, burst } from '../ui.js';
import { openLetters } from '../store.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

const FRUIT = [
  { fill: '#ff5148', shape: '<path d="M50 24 C20 6 2 30 8 58 C14 88 36 98 50 90 C64 98 86 88 92 58 C98 30 80 6 50 24Z"/>' },
  { fill: '#ff8a1f', shape: '<circle cx="50" cy="56" r="42"/>' },
  { fill: '#8a55e8', shape: '<ellipse cx="50" cy="56" rx="38" ry="43"/>' },
];
const fruit = (ch, i) => {
  const f = FRUIT[i % 3];
  return `<div class="fruit"><svg viewBox="0 0 100 100"><path d="M50 26 C50 14 54 6 60 2" fill="none" stroke="#7a4a22" stroke-width="6" stroke-linecap="round"/><path d="M54 14 C68 0 84 4 88 12 C76 22 62 22 54 14Z" fill="#43b649"/><g fill="${f.fill}">${f.shape}</g></svg>${letterSVG(ch, { tight: true, color: { fill: '#fff', deep: 'rgba(40,10,50,.35)' } })}</div>`;
};

export default {
  tune: 'farm',
  play(stage, ctx) {
    const { W, H, u, top, wide } = stage;
    const L = ctx.L, low = ctx.ch !== L;
    const th = Math.min(H * (wide ? 0.72 : 0.56), W * 0.95), tw = th * 1.1;
    const tx = wide ? W * 0.4 : W * 0.5, ty = top + th / 2 - u * 2;
    const ground = Math.min(H - u * 12, ty + th / 2 + u * (wide ? 2 : 12));
    const treeNode = stage.thing(`<svg class="tree" viewBox="0 0 220 200"><path d="M92 200 L100 120 H122 L130 200Z" fill="#9a5b2c"/><path d="M110 128 L84 96 M112 130 L140 92" stroke="#9a5b2c" stroke-width="10" stroke-linecap="round"/><g class="leaves"><path d="M110 4 a52 48 0 0 1 58 34 a44 42 0 0 1 18 76 a46 40 0 0 1 -76 16 a46 40 0 0 1 -76 -16 a44 42 0 0 1 18 -76 a52 48 0 0 1 58 -34Z" fill="#2f9e44"/><path d="M60 60 q10 -14 22 -4 M126 36 q12 -12 22 0 M92 100 q12 -12 22 0 M146 86 q12 -12 22 0" fill="none" stroke="#237a35" stroke-width="6" stroke-linecap="round"/></g></svg>`, { x: tx, y: ty, size: tw, h: th, cls: 'tree-thing' });
    const basket = stage.thing('<svg viewBox="0 0 120 90"><path d="M22 40 C22 -8 98 -8 98 40" fill="none" stroke="#9a5b2c" stroke-width="8"/><path d="M6 38 H114 L102 84 q-42 10 -84 0Z" fill="#d99a4e"/><path d="M14 54 H107 M17 68 H104 M36 40 L42 86 M60 40 V88 M84 40 L78 86" stroke="#9a5b2c" stroke-width="4" opacity=".55"/><rect x="2" y="32" width="116" height="13" rx="6" fill="#b9763a"/></svg>', { x: wide ? W * 0.84 : W * 0.5, y: wide ? H * 0.72 : H - u * 13, size: u * 36, h: u * 27, cls: 'basket' });

    const goal = 2;
    let inBasket = 0, over = false;
    const letters = shuffle([L, L].concat(decoys(L, 3, openLetters())));
    const spots = [[-0.27, -0.2], [0.26, -0.24], [0, -0.33], [-0.13, 0.03], [0.17, 0.04]];
    const size = u * (wide ? 19 : 21);
    const hanging = letters.map((x, i) => {
      const f = stage.thing(fruit(low ? x.toLowerCase() : x, i), { x: tx + spots[i][0] * tw, y: ty + spots[i][1] * th, size });
      f.L = x; f.locked = true; f.branch = i;
      f.inner.classList.add('dangle');
      stage.on(f, 'pointerdown', () => { if (f.locked && !f.done) shake(); });
      stage.drag(f, { start: () => { sfx('tap'); say(nameOf(f.L)); }, drop: land });
      return f;
    });
    // Shuffled so any fruit may fall first.
    let queue = shuffle(hanging.slice());

    let lastShake = 0;
    function shake() {
      const now = Date.now();
      if (over || now - lastShake < 420) return;
      lastShake = now;
      play(treeNode.inner, 'tree-shake');
      sfx('rustle');
      buzz();
      for (let i = 0; i < 5; i++) burst(tx + rand(-tw * 0.35, tw * 0.35), ty - th * 0.1, 1, { color: '#7ed957', speed: 3, g: 0.06, size: 14, up: 0 });
      const f = queue.shift();
      if (!f) return;
      f.inner.classList.remove('dangle');
      const slots = letters.length;
      f.gx = wide ? tx + (f.branch - 2) * size * 1.12 : (W * (f.branch + 0.5)) / slots;
      f.gx = clamp(f.gx, size / 2, W - size / 2);
      f.gy = ground + (f.branch % 2 ? -u * 2 : u * 2);
      f.style.transition = 'transform .5s cubic-bezier(.5,0,.9,.6)';
      f.x = f.gx; f.y = f.gy;
      f.style.transform = `translate(${f.gx}px,${f.gy}px) translate(-50%,-50%)`;
      stage.later(500, () => { sfx('thud'); play(f.inner, 'squash'); f.locked = false; });
    }

    function land(f) {
      if (over) return;
      if (near(f, basket, u * 25)) {
        if (f.L === L) {
          f.locked = true; f.done = true;
          inBasket += 1;
          stage.move(f, basket.x + (inBasket === 1 ? -u * 6 : u * 6), basket.y - u * 5, 250);
          basket.parentNode.appendChild(basket); // tuck the fruit behind the rim
          play(basket.inner, 'squash');
          sfx('snap'); sfx('ding', inBasket + 2);
          buzz();
          if (inBasket >= goal) { over = true; ctx.win(`You found ${nameOf(L)}!`); } else say(`${nameOf(L)}! One more!`);
          return;
        }
        sfx('nope');
        say(`That's ${nameOf(f.L)}. Find ${nameOf(L)}!`);
        play(basket.inner, 'shake');
        stage.move(f, f.gx, f.gy, 450);
        return;
      }
      if (f.y < ground - u * 6) stage.move(f, f.x, ground, 380); // gravity, gently
    }

    // Tap or rub the leaves.
    let rub = null;
    stage.on(treeNode, 'pointerdown', (e) => { e.preventDefault(); rub = { x: e.clientX, dir: 0 }; shake(); });
    stage.on(window, 'pointermove', (e) => {
      if (!rub) return;
      const d = e.clientX - rub.x;
      if (Math.abs(d) > 22) { const dir = Math.sign(d); if (dir !== rub.dir) shake(); rub = { x: e.clientX, dir }; }
    });
    stage.on(window, 'pointerup', () => { rub = null; });
    // Shake the phone itself.
    let prev = null;
    stage.on(window, 'devicemotion', (e) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x === null) return;
      if (prev && Math.abs(a.x - prev.x) + Math.abs(a.y - prev.y) + Math.abs(a.z - prev.z) > 16) shake();
      prev = { x: a.x, y: a.y, z: a.z };
    });
    stage.on(window, 'wobblets-shake', shake); // the iPhone app notices shakes itself, so it needs no permission

    ctx.ask(`Shake the tree! Put ${nameOf(L)} in the basket.`, letterSVG(ctx.ch, { face: true }));
    return {
      hint() {
        const down = hanging.filter((f) => !f.locked && !f.done && f.L === L)[0];
        if (down) { play(down.inner, 'nudge'); play(basket.inner, 'nudge'); } else shake();
      },
    };
  },
};
