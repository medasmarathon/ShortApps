// Small toolkit shared by every game: elements, dragging, timers that clean themselves up, confetti.
import { skills, petalsOf } from './store.js';
import { letterSVG } from './wobblet.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
export const sample = (list, n) => shuffle(list).slice(0, n);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function el(html, parent) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  const node = t.content.firstElementChild;
  if (parent) parent.appendChild(node);
  return node;
}

/** Restart a CSS animation class on a node. */
export function play(node, cls) {
  if (!node) return;
  node.classList.remove(cls);
  void node.getBoundingClientRect();
  node.classList.add(cls);
}

/** Letters that toddlers mix up are kept out of the wrong answers until later. */
const TWINS = ['BDPQRE', 'MNWVU', 'OQCGD', 'IJLTF', 'EFH', 'XKYVZ', 'SZG', 'UVY', 'NHAR'];
export function decoys(L, n, pool) {
  const list = (pool || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')).filter((x) => x !== L);
  const clear = list.filter((x) => !TWINS.some((t) => t.indexOf(x) >= 0 && t.indexOf(L) >= 0));
  return sample(clear.length >= n ? clear : list, n);
}

/**
 * The world a round lives in. Everything created through it disappears with destroy(),
 * so games never leak timers, frames or listeners.
 */
export class Stage {
  constructor(root) {
    this.root = root;
    this.W = root.clientWidth;
    this.H = root.clientHeight;
    this.u = Math.min(this.W, this.H) / 100;
    this.wide = this.W > this.H;
    const notch = parseFloat(getComputedStyle(document.getElementById('hud')).top) || 0;
    this.top = notch + Math.max(72, this.u * 21); // room for the home button and the "find me" sign
    this.dead = false;
    this.timers = [];
    this.offs = [];
  }

  destroy() {
    this.dead = true;
    this.timers.forEach(clearTimeout);
    this.offs.forEach((off) => off());
    this.root.innerHTML = '';
  }

  later(ms, fn) {
    const id = setTimeout(() => { if (!this.dead) fn(); }, ms);
    this.timers.push(id);
    return id;
  }

  /** fn(dt seconds, t seconds) every frame until the round ends or fn returns false. */
  frames(fn) {
    let last = performance.now();
    const first = last;
    // The first frame's timestamp can be slightly older than "now", hence the clamping.
    const tick = (now) => {
      if (this.dead) return;
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      if (fn(dt, Math.max(0, now - first) / 1000) !== false) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  on(target, type, fn, opt) {
    target.addEventListener(type, fn, opt);
    this.offs.push(() => target.removeEventListener(type, fn, opt));
  }

  /** A positioned object: outer node carries the position, `.in` is free for animations. */
  thing(inner, o) {
    const node = el(`<div class="thing ${o.cls || ''}"><div class="in">${inner}</div></div>`, this.root);
    if (o.size) { node.style.width = `${o.size}px`; node.style.height = `${o.h || o.size}px`; }
    node.inner = node.firstElementChild;
    this.move(node, o.x, o.y);
    return node;
  }

  move(node, x, y, ms) {
    node.x = x; node.y = y;
    node.style.transition = ms ? `transform ${ms}ms cubic-bezier(.3,1.4,.5,1)` : 'none';
    node.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }

  tap(node, fn) {
    this.on(node, 'pointerdown', (e) => { e.preventDefault(); fn(e); });
  }

  /** Finger-follow dragging. Several things can be dragged at once, one finger each. */
  drag(node, cb) {
    let id = null, dx = 0, dy = 0;
    node.classList.add('draggable');
    this.on(node, 'pointerdown', (e) => {
      if (id !== null || node.locked) return;
      e.preventDefault();
      id = e.pointerId;
      try { node.setPointerCapture(id); } catch (err) { /* synthetic pointer */ }
      dx = node.x - e.clientX; dy = node.y - e.clientY;
      node.classList.add('held');
      if (cb.start) cb.start(node);
    });
    this.on(node, 'pointermove', (e) => {
      if (e.pointerId !== id || node.locked) return;
      this.move(node, clamp(e.clientX + dx, 0, this.W), clamp(e.clientY + dy, 0, this.H));
      if (cb.move) cb.move(node, e);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      node.classList.remove('held');
      if (!node.locked && cb.drop) cb.drop(node);
    };
    this.on(node, 'pointerup', end);
    this.on(node, 'pointercancel', end);
  }
}

export const near = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;

// ---------------------------------------------------------------- flower of skills

export const PETAL_COLORS = {
  trace: '#43b649', sketch: '#8a55e8', pop: '#1599e0', tree: '#ff5148', fog: '#7fd3f7',
  match: '#ff6cab', build: '#2456c9', feed: '#2fc49a', hunt: '#ffc61a', train: '#ff8a1f',
  maze: '#8fd14f', sling: '#c2410c', pipes: '#22b8cf', potion: '#5f3dc4', say: '#f06595',
};

/** One petal for each different way a letter has been practised. */
export function flowerSVG(L, justEarned) {
  const got = petalsOf(L);
  const all = skills();
  const petals = all.map((s, i) => {
    const on = got[s];
    return `<g transform="rotate(${(i * 360) / all.length} 60 60)"><ellipse class="petal ${s === justEarned ? 'new' : ''}" cx="60" cy="24" rx="${135 / all.length}" ry="21" fill="${on ? PETAL_COLORS[s] : '#fff'}" fill-opacity="${on ? 1 : 0.45}"/></g>`;
  }).join('');
  return `<svg viewBox="0 0 120 120" class="flower" aria-hidden="true">${petals}<circle cx="60" cy="60" r="24" fill="#ffe27a"/></svg><div class="flower-letter">${letterSVG(L, { face: false })}</div>`;
}

// ---------------------------------------------------------------- confetti

const canvas = document.getElementById('fx');
const g = canvas.getContext('2d');
let bits = [];
let running = false;

export function sizeFx() {
  const r = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = window.innerWidth * r;
  canvas.height = window.innerHeight * r;
  g.setTransform(r, 0, 0, r, 0, 0);
}

const PARTY = ['#ff5148', '#ff8a1f', '#ffc61a', '#43b649', '#1599e0', '#8a55e8', '#ff6cab', '#fff'];

function tick() {
  g.clearRect(0, 0, window.innerWidth, window.innerHeight);
  bits = bits.filter((b) => b.life > 0 && b.y < window.innerHeight + 30);
  bits.forEach((b) => {
    b.vy += b.g; b.vx *= 0.985; b.vy *= 0.985;
    b.x += b.vx; b.y += b.vy; b.a += b.va; b.life -= 1;
    g.save();
    g.globalAlpha = Math.min(1, b.life / 20);
    g.translate(b.x, b.y);
    g.rotate(b.a);
    g.fillStyle = b.c;
    if (b.round) { g.beginPath(); g.arc(0, 0, b.s / 2, 0, 7); g.fill(); } else g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66);
    g.restore();
  });
  if (bits.length) requestAnimationFrame(tick);
  else running = false;
}

export function burst(x, y, n, opt) {
  const o = opt || {};
  for (let i = 0; i < (n || 14); i++) {
    const a = rand(0, Math.PI * 2), v = rand(2, o.speed || 8);
    bits.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 2), g: o.g === undefined ? 0.22 : o.g,
      a: rand(0, 6), va: rand(-0.2, 0.2), s: rand(6, o.size || 13), c: o.color || pick(PARTY), round: o.round || Math.random() < 0.4, life: rand(35, 80),
    });
  }
  if (!running) { running = true; requestAnimationFrame(tick); }
}

export function shower() {
  const W = window.innerWidth;
  for (let i = 0; i < 5; i++) setTimeout(() => burst(rand(W * 0.1, W * 0.9), rand(20, window.innerHeight * 0.4), 18), i * 130);
}
