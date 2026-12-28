// Push the ladybug along the road. The road is the letter, in true writing order.
import { GLYPHS, sampleStrokes } from '../glyphs.js';
import { hueOf, letterSVG } from '../wobblet.js';
import { ladybug } from '../home.js';
import { state } from '../store.js';
import { el, burst } from '../ui.js';
import { sfx } from '../audio.js';
import { say, nameOf, buzz } from '../voice.js';

export default {
  tune: 'mary',
  play(stage, ctx) {
    const mode = state.settings.letters;
    const forms = mode === 'big' ? [ctx.L] : mode === 'small' ? [ctx.L.toLowerCase()] : [ctx.L, ctx.L.toLowerCase()];
    let api = {};
    const run = (i) => {
      api = write(stage, forms[i], () => {
        if (i + 1 < forms.length) stage.later(1100, () => { say(`Now little ${nameOf(ctx.L)}!`); run(i + 1); });
        else stage.later(500, () => ctx.win(`You wrote ${nameOf(ctx.L)}!`));
      });
    };
    ctx.ask(`Help the ladybug write ${nameOf(ctx.L)}!`, letterSVG(forms[0], { face: true }));
    run(0);
    return { hint: () => api.hint && api.hint() };
  },
};

function write(stage, ch, done) {
  const glyph = GLYPHS[ch], strokes = sampleStrokes(ch, 2), hue = hueOf(ch);
  const desc = 'gjpqy'.indexOf(ch) >= 0;
  const view = { x: -26, y: -26, w: glyph.w + 52, h: (desc ? 136 : 100) + 52 };
  const free = { w: stage.W * 0.92, h: stage.H - stage.top - stage.u * 5 };
  const k = Math.min(free.w / view.w, free.h / view.h);
  const line = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
  Array.from(stage.root.querySelectorAll('.road')).forEach((n) => n.remove());
  const svg = el(`<svg class="road" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" style="width:${view.w * k}px;height:${view.h * k}px;left:${(stage.W - view.w * k) / 2}px;top:${stage.top + (free.h - view.h * k) / 2}px">
    ${glyph.strokes.map((d) => `<path d="${d}" ${line} stroke="#7a5230" stroke-opacity=".35" stroke-width="35" transform="translate(0 3)"/>`).join('')}
    ${glyph.strokes.map((d) => `<path d="${d}" ${line} stroke="#d9a566" stroke-width="31"/>`).join('')}
    ${glyph.strokes.map((d) => `<path d="${d}" ${line} stroke="#fff" stroke-opacity=".9" stroke-width="2.6" stroke-dasharray="5 7"/>`).join('')}
    ${glyph.strokes.map((d) => `<path class="paint" d="${d}" ${line} stroke="${hue.fill}" stroke-width="25" style="opacity:0"/>`).join('')}
    <g class="goal"><circle r="9" fill="#fff"/><path d="M-3 7 V-9 L9 -4 L-3 1" fill="#ff5148" stroke="#c22d33" stroke-width="1.6" stroke-linejoin="round"/></g>
    <circle class="ghost" r="8" fill="#fff" opacity="0"/>
    <g class="bug"><g class="bug-in">${ladybug}</g></g></svg>`, stage.root);
  const paints = svg.querySelectorAll('.paint');
  const bug = svg.querySelector('.bug'), goal = svg.querySelector('.goal'), ghost = svg.querySelector('.ghost');
  let s = 0, at = 0, finger = null, finished = false, ghosting = false;

  paints.forEach((p) => {
    p.len = p.getTotalLength();
    p.style.strokeDasharray = `${p.len} ${p.len + 60}`;
    p.style.strokeDashoffset = p.len;
  });

  function put() {
    const pts = strokes[s], p = pts[at];
    const q = pts[Math.min(pts.length - 1, at + 3)], r = pts[Math.max(0, at - (at + 3 >= pts.length ? 3 : 0))];
    const a = pts.length < 3 ? -90 : (Math.atan2(q.y - r.y, q.x - r.x) * 180) / Math.PI;
    bug.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${a}) scale(.86)`);
    const end = pts[pts.length - 1];
    goal.setAttribute('transform', `translate(${end.x} ${end.y})`);
    goal.style.display = at > pts.length - 6 ? 'none' : '';
    const paint = paints[s];
    paint.style.opacity = at > 0 ? 1 : 0;
    paint.style.strokeDashoffset = paint.len * (1 - at / (pts.length - 1));
  }

  const toUnits = (e) => {
    const b = svg.getBoundingClientRect();
    return { x: view.x + (e.clientX - b.left) / k, y: view.y + (e.clientY - b.top) / k };
  };

  function follow(e) {
    if (finished) return;
    const f = toUnits(e), pts = strokes[s];
    const reach = Math.max(24, 34 / k); // generous for tiny screens and wobbly fingers
    let best = -1, bestD = reach;
    // Only look a little ahead, so loops and crossings must be followed in order.
    for (let i = at; i <= Math.min(pts.length - 1, at + 16); i++) {
      const d = Math.hypot(f.x - pts[i].x, f.y - pts[i].y);
      if (d <= bestD) { bestD = d; best = i; }
    }
    if (best > at) {
      if (Math.floor(best / 9) !== Math.floor(at / 9)) { sfx('ding', Math.floor(best / 9)); buzz(6); }
      at = best;
      put();
    }
    // Reaching the flag is enough: it disappears a little before the very end of a line.
    if (at >= pts.length - (pts.length > 12 ? 5 : 3) && (best >= 0 || pts.length > 3)) nextStroke();
  }

  function nextStroke() {
    at = strokes[s].length - 1;
    put();
    const p = strokes[s][at], b = svg.getBoundingClientRect();
    burst(b.left + (p.x - view.x) * k, b.top + (p.y - view.y) * k, 12, { color: hue.fill });
    sfx('snap');
    if (s + 1 < strokes.length) {
      s += 1; at = 0;
      put();
      finger = null; // lift and start again from the new spot
      return;
    }
    finished = true;
    bug.style.display = 'none';
    goal.style.display = 'none';
    svg.classList.add('done');
    const alive = el(`<div class="alive">${letterSVG(ch, { face: true })}</div>`, stage.root);
    // Lay the living letter exactly over the road.
    const scale = k * (glyph.w + 28);
    alive.style.width = `${scale}px`;
    alive.style.left = `${b.left + (-14 - view.x) * k}px`;
    alive.style.top = `${b.top + (-14 - view.y) * k}px`;
    alive.classList.add('road');
    sfx('giggle');
    done();
  }

  stage.on(svg, 'pointerdown', (e) => {
    e.preventDefault();
    if (finished) return;
    finger = e.pointerId;
    try { svg.setPointerCapture(finger); } catch (err) { /* synthetic */ }
    follow(e);
  });
  stage.on(svg, 'pointermove', (e) => {
    if (finger !== e.pointerId) return;
    const all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (all.length ? all : [e]).forEach((x) => { if (finger !== null) follow(x); });
  });
  const lift = (e) => { if (e.pointerId === finger) finger = null; };
  stage.on(svg, 'pointerup', lift);
  stage.on(svg, 'pointercancel', lift);
  put();

  /** A white dot shows the way along the current stroke. */
  function hint() {
    if (ghosting || finished) return;
    ghosting = true;
    const pts = strokes[s], from = at, sNow = s;
    stage.frames((dt, t) => {
      const i = Math.floor(from + t * 45);
      if (i >= pts.length || finished || s !== sNow || !svg.isConnected) { ghost.setAttribute('opacity', 0); ghosting = false; return false; }
      ghost.setAttribute('opacity', 0.9);
      ghost.setAttribute('cx', pts[i].x);
      ghost.setAttribute('cy', pts[i].y);
      return true;
    });
  }
  stage.later(1400, () => { if (at === 0 && s === 0) hint(); });
  return { hint };
}
