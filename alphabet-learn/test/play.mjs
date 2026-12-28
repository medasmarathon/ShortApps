// Plays every game with real pointer input in an installed Edge/Chrome and checks that it can be won.
//   npm test                 everything
//   npm test -- trace pop    only these
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const PORT = 5200 + (process.pid % 2000); // its own port, so several runs can go side by side
const here = dirname(fileURLToPath(import.meta.url));
const server = spawn(process.execPath, [join(here, '..', 'scripts', 'serve.mjs'), String(PORT)], { stdio: 'ignore' });
const only = process.argv.slice(2);
const wanted = (id) => !only.length || only.includes(id);
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const errors = [];
let failed = 0;

const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }));
const check = (ok, what) => { if (!ok) failed += 1; console.log(`${ok ? '  ok ' : 'FAIL '} ${what}`); };

async function open(size, query, seed) {
  const ctx = await browser.newContext({ viewport: size });
  if (seed) await ctx.addInitScript((s) => { if (!localStorage['wobblets.v1']) localStorage['wobblets.v1'] = s; }, JSON.stringify(seed));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.stack}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${query}: ${r.status()} ${r.url()}`); });
  for (let i = 0; ; i++) {
    try { await page.goto(`http://localhost:${PORT}/${query}`); break; } catch (e) { if (i > 20) throw e; await page.waitForTimeout(200); }
  }
  await page.waitForTimeout(250);
  return page;
}

const won = (page, L, id) => page.waitForFunction(([l, g]) => {
  const s = JSON.parse(localStorage['wobblets.v1'] || '{}');
  return s.petals && s.petals[l] && s.petals[l][g];
}, [L, id], { timeout: 6000 }).then(() => true, () => false);

const centre = (page, sel) => page.$$eval(sel, (ns) => ns.map((n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
const things = (page) => page.$$eval('.thing', (ns) => ns.map((n) => ({ L: n.L, word: n.word, locked: !!n.locked, gone: !!n.gone, x: n.x, y: n.y, cls: n.className })));

async function drag(page, a, b) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}
async function line(page, pts) {
  await page.mouse.move(pts[0].x, pts[0].y);
  await page.mouse.down();
  for (const p of pts) await page.mouse.move(p.x, p.y);
  await page.mouse.up();
}

const players = {
  async trace(page, L) {
    for (const ch of [L, L.toLowerCase()]) {
      const lines = await page.evaluate(async (c) => {
        const { sampleStrokes } = await import('/js/glyphs.js');
        const m = document.querySelector('svg.road:not(.done)').getScreenCTM();
        const shaky = () => Math.random() * 14 - 7;
        return sampleStrokes(c, 2).map((s) => s.filter((_, i) => i % 4 === 0 || i === s.length - 1)
          .map((p) => ({ x: p.x * m.a + m.e + shaky(), y: p.y * m.d + m.f + shaky() })));
      }, ch);
      for (const s of lines) await line(page, s);
      if (ch === L) await page.waitForTimeout(1300);
    }
  },
  async sketch(page, L) {
    const lines = await page.evaluate(async (c) => {
      const { sampleStrokes } = await import('/js/glyphs.js');
      const k = Math.min(innerWidth, innerHeight - 100) / 170;
      const shaky = () => Math.random() * 12 - 6;
      return sampleStrokes(c, 5).map((s) => s.map((p) => ({ x: innerWidth / 2 + (p.x - 40) * k + shaky(), y: innerHeight / 2 + (p.y - 40) * k + shaky() })));
    }, L);
    for (const s of lines) await line(page, s);
  },
  async pop(page, L) {
    const size = page.viewportSize();
    for (let i = 0; i < 80 && !(await page.$('#cheer.show')); i++) {
      const seen = (await things(page)).filter((t) => t.L === L && !t.gone && t.y > 95 && t.y < size.height - 10 && t.x > 5 && t.x < size.width - 5);
      const b = seen[Math.floor(Math.random() * seen.length)];
      if (b) await page.mouse.click(b.x, b.y);
      await page.waitForTimeout(b ? 60 : 200);
    }
  },
  async tree(page, L) {
    const leaf = (await centre(page, '.tree-thing'))[0];
    for (let i = 0; i < 6; i++) { await page.mouse.click(leaf.x, leaf.y); await page.waitForTimeout(460); }
    await page.waitForTimeout(500);
    const all = await things(page), basket = all.find((t) => t.cls.includes('basket'));
    for (const f of all.filter((t) => t.L === L && !t.locked)) { await drag(page, f, basket); await page.waitForTimeout(300); }
  },
  async fog(page, L) {
    const c = await page.$eval('.window canvas', (n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, s: r.width }; });
    await page.mouse.move(c.x + 5, c.y + 5);
    await page.mouse.down();
    for (let i = 0; i <= 6; i++) await page.mouse.move(c.x + (i % 2 ? 0.05 : 0.95) * c.s, c.y + (0.08 + i * 0.14) * c.s, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    const t = (await things(page)).find((n) => n.L === L);
    await page.mouse.click(t.x, t.y);
  },
  async match(page) {
    const all = await things(page), mamas = all.slice(0, 3);
    for (const b of all.slice(3)) { await drag(page, b, mamas.find((m) => m.L === b.L)); await page.waitForTimeout(120); }
  },
  async build(page) {
    const n = (await things(page)).length;
    for (let i = 0; i < n; i++) {
      const t = await page.evaluate(() => {
        const node = [...document.querySelectorAll('.piece')].find((x) => !x.locked);
        const path = node.querySelector('path:last-child'), at = path.getPointAtLength(path.getTotalLength() / 2), m = path.getScreenCTM();
        return { x: at.x * m.a + at.y * m.c + m.e, y: at.x * m.b + at.y * m.d + m.f, dx: node.goal.x - node.x, dy: node.goal.y - node.y };
      });
      await drag(page, t, { x: t.x + t.dx + 8, y: t.y + t.dy - 8 });
      await page.waitForTimeout(100);
    }
  },
  async feed(page, L) {
    const mouth = (await centre(page, '.mouth'))[0];
    const fits = (w) => (L === 'X' ? w.includes('x') : w[0] === L.toLowerCase());
    for (const f of (await things(page)).filter((t) => t.word && fits(t.word))) { await drag(page, f, mouth); await page.waitForTimeout(500); }
  },
  async hunt(page, L) {
    const l = L.toLowerCase();
    if (await page.$('.case')) {
      for (const c of await centre(page, `.case .wl[data-ch="${l}"]`)) { await page.mouse.click(c.x, c.y); await page.waitForTimeout(80); }
    } else {
      const c = (await centre(page, `.card .wl[data-ch="${l}"]`))[0];
      await page.mouse.click(c.x, c.y);
    }
  },
  async train(page) {
    await page.waitForTimeout(1000);
    for (let i = 0; i < 4; i++) {
      // Try every free crate on the first empty car, as a persistent child would.
      const job = await page.evaluate(() => {
        const load = [...document.querySelectorAll('.car .load')].find((n) => n.querySelector('.q') || n.innerHTML.includes('rgba(42,26,74,.28)'));
        if (!load) return null;
        const r = load.getBoundingClientRect();
        return { car: { x: r.left + r.width / 2, y: r.top + r.height / 2 }, crates: [...document.querySelectorAll('.thing')].map((n) => ({ x: n.x, y: n.y })) };
      });
      if (!job) return;
      for (const c of job.crates) {
        await drag(page, c, job.car);
        await page.waitForTimeout(560);
        if ((await page.$$('.thing')).length < job.crates.length) break;
      }
    }
  },
};

const phone = { width: 390, height: 844 }, wide = { width: 844, height: 390 }, tiny = { width: 320, height: 568 }, tablet = { width: 800, height: 1280 };

if (wanted('data')) {
  const page = await open(phone, '');
  const r = await page.evaluate(async () => {
    const { recognize } = await import('/js/recognize.js');
    const { sampleStrokes, GLYPHS } = await import('/js/glyphs.js');
    const { ABC_NOTES } = await import('/js/audio.js');
    let top = 0, near = 0, n = 0;
    const missed = [];
    for (const ch of Object.keys(GLYPHS)) {
      for (let k = 0; k < 6; k++) {
        // A toddler's version: slanted, squashed, jittery, sometimes backwards and out of order.
        const slant = Math.random() * 0.36 - 0.18, sx = 0.8 + Math.random() * 0.4, tilt = Math.random() * 0.3 - 0.15;
        let s = sampleStrokes(ch, 6).map((pts) => pts.map((p) => {
          const x = p.x * sx + p.y * slant + Math.random() * 9 - 4.5, y = p.y + Math.random() * 9 - 4.5;
          return { x: x * Math.cos(tilt) - y * Math.sin(tilt), y: x * Math.sin(tilt) + y * Math.cos(tilt) };
        }));
        if (Math.random() < 0.5) s = s.reverse().map((x) => x.reverse());
        const at = recognize(s).map((q) => q.letter).indexOf(ch.toUpperCase());
        n += 1;
        if (at === 0) top += 1;
        if (at < 4) near += 1; else missed.push(ch);
      }
    }
    const scribble = recognize([Array.from({ length: 80 }, () => ({ x: Math.random() * 100, y: Math.random() * 100 }))]);
    return { top: top / n, near: near / n, missed, scribble: scribble[0].score, notes: Object.keys(ABC_NOTES).map((k) => ABC_NOTES[k].midi).join(' ') };
  });
  console.log(`     recogniser: ${(r.top * 100).toFixed(0)}% exact, ${(r.near * 100).toFixed(0)}% in the top four; scribble score ${r.scribble.toFixed(3)}; missed: ${r.missed.join('') || 'none'}`);
  check(r.top > 0.8 && r.near > 0.95, 'recogniser reads wobbly letters');
  check(r.notes === '60 60 67 67 69 69 67 65 65 64 64 62 62 62 62 60 67 67 65 64 64 62 67 65 64 62', 'touching A to Z plays the ABC song');
  await page.context().close();
}

for (const id of Object.keys(players)) {
  if (!wanted(id)) continue;
  const bad = [];
  for (const [i, L] of ABC.entries()) {
    // Every other letter is played as an old friend in small letters, which also unlocks the harder variants.
    const seed = i % 2 && id !== 'trace' ? { petals: { [L]: { [id]: 0, train: id === 'train' ? 0 : 1 } }, settings: { letters: 'small' } } : null;
    const page = await open([phone, wide, tiny, tablet][i % 4], `?game=${id}&letter=${L}`, seed);
    let note = '';
    try { await players[id](page, L); } catch (e) { note = `(${e.message.split('\n')[0]})`; }
    if (!(await won(page, L, id))) { bad.push(L + note); await page.screenshot({ path: join(here, `fail-${id}-${L}.png`) }); }
    await page.context().close();
  }
  check(!bad.length, `${id}: all 26 letters can be won ${bad.length ? `- stuck on ${bad.join(' ')}` : ''}`);
}

if (wanted('sketch')) {
  // After a wrong try the pad must take the very next stroke, on top of the letter that was just shown.
  for (const [pause, what] of [[2600, 'after the wrong letter has faded'], [300, 'while the wrong letter is still showing']]) {
    const page = await open(phone, '?game=sketch&letter=L');
    await players.sketch(page, 'O');
    const wrong = await page.waitForSelector('.born', { timeout: 6000 }).then(() => true, () => false);
    await page.waitForTimeout(pause);
    await players.sketch(page, 'L');
    check(wrong && await won(page, 'L', 'sketch'), `sketch: a second try works ${what}`);
    await page.context().close();
  }
}

if (wanted('flow')) {
  let page = await open(phone, '');
  await page.click('[data-go=match]', { force: true });
  for (let r = 0; r < 4; r++) {
    await page.waitForFunction((n) => document.querySelectorAll('.baby').length === 3 && !document.querySelector('#cheer.show') && document.querySelectorAll('#pips .on').length === n, r, { timeout: 12000 });
    await page.waitForTimeout(200);
    await players.match(page);
  }
  check(await page.waitForSelector('.home', { timeout: 12000 }).then(() => true, () => false), 'four rounds, then home');

  await page.click('.big-play', { force: true });
  await page.waitForSelector('#hud:not([hidden])');
  check(await page.evaluate(() => window.wobbletsBack()) === true && await page.$('.home') !== null, 'surprise adventure starts; Android back returns home');
  check(await page.evaluate(() => window.wobbletsBack()) === false, 'back on home leaves the app');

  const gear = (await centre(page, '#grownups'))[0];
  await page.mouse.click(gear.x, gear.y);
  await page.waitForTimeout(300);
  check(!(await page.$('#parents')), 'a quick tap does not open the grown-ups page');
  await page.mouse.move(gear.x, gear.y);
  await page.mouse.down();
  await page.waitForTimeout(2000);
  await page.mouse.up();
  check(!!(await page.$('#parents')), 'press and hold does');
  await page.click('.row input[data-key=music]');
  await page.click('.done');
  check(await page.evaluate(() => JSON.parse(localStorage['wobblets.v1']).settings.music) === false, 'settings are saved');
  await page.context().close();

  page = await open(phone, '?game=sing');
  await page.mouse.click(200, 5);
  const lit = await page.evaluate(() => new Promise((ok) => {
    const seen = [];
    new MutationObserver((l) => l.forEach((m) => {
      const L = m.target.dataset.l;
      if (m.target.classList.contains('strike') && seen[seen.length - 1] !== L) seen.push(L);
    })).observe(document.querySelector('.xylo'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    setTimeout(() => ok(seen.join('')), 24000);
  }));
  check(lit.length > 23 && ABC.join('').endsWith(lit), `the song lights the letters in order (${lit})`);
  await page.context().close();
}

check(!errors.length, `no script errors or missing files ${[...new Set(errors)].slice(0, 5).join('\n')}`);
await browser.close();
server.kill();
process.exit(failed ? 1 : 0);
