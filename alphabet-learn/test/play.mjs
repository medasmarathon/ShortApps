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

async function open(size, query, seed, phone) {
  const ctx = await browser.newContext({ viewport: size });
  if (seed) await ctx.addInitScript((s) => { if (!localStorage['wobblets.v1']) localStorage['wobblets.v1'] = s; }, JSON.stringify(seed));
  if (phone) await ctx.addInitScript(phone);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.stack}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${query}: ${r.status()} ${r.url()}`); });
  for (let i = 0; ; i++) {
    try { await page.goto(`http://localhost:${PORT}/${query}`); break; } catch (e) { if (i > 20) throw e; await page.waitForTimeout(200); }
  }
  await page.waitForTimeout(250);
  return page;
}

const won = (page, L, id, before = 0, timeout = 6000) => page.waitForFunction(([l, g, n]) => {
  const s = JSON.parse(localStorage['wobblets.v1'] || '{}');
  return s.petals && s.petals[l] && s.petals[l][g] > n;
}, [L, id, before], { timeout }).then(() => true, () => false);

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
  async maze(page) {
    for (let leg = 0; leg < 2; leg++) { // with a key there are two walks
      const way = await page.evaluate(() => { const m = document.querySelector('.maze'), b = [...document.querySelectorAll('.walker')].pop(); return [{ x: b.x, y: b.y }].concat(m.way()); });
      if (way.length < 2) break;
      await line(page, way);
      await page.waitForTimeout(1500);
      if (await page.$('#cheer.show')) break;
    }
  },
  async sling(page) {
    for (let shot = 0; shot < 9 && !(await page.$('#cheer.show')); shot++) {
      const t = await page.evaluate(() => { const b = document.querySelector('.ball'); return b && !b.locked && { from: { x: b.x, y: b.y }, to: b.aim() }; });
      if (!t || !t.to) { await page.waitForTimeout(250); continue; }
      await drag(page, t.from, t.to);
      await page.waitForFunction(() => { const b = document.querySelector('.ball'); return !b || !b.locked; }, null, { timeout: 5000 });
      await page.waitForTimeout(100);
    }
  },
  async pipes(page) {
    const count = await page.$$eval('.thing', (ns) => ns.length);
    for (let i = 0; i < count; i++) {
      const t = await page.evaluate((k) => { const n = document.querySelectorAll('.thing')[k]; return n && n.goal ? { x: n.x, y: n.y, need: n.need() } : null; }, i);
      for (let k = 0; t && k < t.need; k++) { await page.mouse.click(t.x, t.y); await page.waitForTimeout(40); }
    }
  },
  async potion(page) {
    for (let i = 0; i < 5; i++) {
      const t = await page.evaluate(() => {
        const next = document.querySelector('.recipe .next');
        const all = [...document.querySelectorAll('.thing')], pot = document.querySelector('.potion-pot');
        const at = next && [...next.parentNode.children].indexOf(next);
        const word = decodeURIComponent(document.querySelector('#sign img').src).match(/([a-z]+)\.svg/)[1];
        const b = next && all.find((n) => n.ch === word[at] && !n.locked);
        return b ? { from: { x: b.x, y: b.y }, to: { x: pot.x, y: pot.y } } : null;
      });
      if (!t) break;
      await drag(page, t.from, t.to);
      await page.waitForTimeout(400);
    }
    await page.waitForSelector('.stir-pad', { timeout: 3000 });
    const p = await page.$eval('.potion-pot', (n) => ({ x: n.x, y: n.y - n.offsetWidth * 0.18, r: n.offsetWidth * 0.3 }));
    await line(page, Array.from({ length: 80 }, (_, i) => ({ x: p.x + Math.cos(i / 3.6) * p.r, y: p.y + Math.sin(i / 3.6) * p.r * 0.6 })));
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
  const playOne = async (L, i) => {
    // Every other letter is played as an old friend in small letters, which also unlocks the harder variants.
    // The offset gives every size of screen both kinds.
    const old = (i + Math.floor(i / 4)) % 2 && id !== 'trace', before = old ? 1 : 0;
    const seed = old ? { petals: { [L]: { [id]: before, train: 1 } }, settings: { letters: 'small' } } : null;
    const page = await open([phone, wide, tiny, tablet][i % 4], `?game=${id}&letter=${L}`, seed);
    let note = '';
    try { await players[id](page, L); } catch (e) { note = `(${e.message.split('\n')[0]})`; }
    const isWon = await won(page, L, id, before);
    if (!isWon) { bad.push(L + note); await page.screenshot({ path: join(here, `fail-${id}-${L}.png`) }); }
    await page.context().close();
  };
  for (let i = 0; i < ABC.length; i += 4) await Promise.all(ABC.slice(i, i + 4).map((L, k) => playOne(L, i + k)));
  check(!bad.length, `${id}: all 26 letters can be won ${bad.length ? `- stuck on ${bad.join(' ')}` : ''}`);
}

if (wanted('pop')) {
  // Once the round is won, none of the asked-for bubbles may be left or rise again.
  await Promise.all(['A', 'B', 'M', 'S'].map(async (L) => {
    const page = await open(phone, `?game=pop&letter=${L}`);
    await players.pop(page, L);
    await page.waitForSelector('#cheer.show', { timeout: 3000 }).catch(() => {});
    const left = await page.evaluate((l) => new Promise((ok) => {
      let most = 0;
      const seen = setInterval(() => { most = Math.max(most, [...document.querySelectorAll('.thing')].filter((n) => n.L === l).length); }, 30);
      setTimeout(() => { clearInterval(seen); ok(document.querySelector('#cheer.show') ? most : 'no cheer'); }, 1300);
    }), L);
    check(left === 0, `pop ${L}: no bubble with it is left after winning (${left})`);
    await page.context().close();
  }));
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

if (wanted('sketch')) {
  // Unfinished letters, dots and lines beside the letter must never be judged, and never spoil a good one.
  const state = (page) => page.evaluate(() => ({ judged: !!document.querySelector('.born, .float-off'), won: !!document.querySelector('#cheer.show') }));
  const strokesOf = (page, L) => page.evaluate(async (c) => {
    const { sampleStrokes } = await import('/js/glyphs.js');
    const m = document.querySelector('.sky-guide path').getScreenCTM();
    return sampleStrokes(c, 5).map((s) => s.map((p) => ({ x: p.x * m.a + m.e, y: p.y * m.d + m.f })));
  }, L);
  const dots = async (page) => { for (const [x, y] of [[30, 780], [350, 120], [200, 420]]) await page.mouse.click(x, y); };
  const beside = [{ x: 20, y: 800 }, { x: 120, y: 810 }, { x: 240, y: 800 }, { x: 370, y: 815 }];
  await Promise.all(['A', 'E', 'L', 'T'].map(async (L) => {
    const page = await open(phone, `?game=sketch&letter=${L}`);
    await dots(page);
    await line(page, beside);
    await page.waitForTimeout(3500);
    let now = await state(page);
    check(!now.judged && !now.won, `sketch ${L}: dots and a line beside the letter are ignored`);
    await players.sketch(page, 'O'); // a wrong try first
    await page.waitForSelector('.born, .float-off', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(2600);
    const lines = await strokesOf(page, L), half = L === 'L' ? [lines[0].slice(0, 12)] : lines.slice(0, 1);
    for (const s of half) await line(page, s);
    await page.waitForTimeout(4500);
    now = await state(page);
    check(!now.judged && !now.won, `sketch ${L}: after a wrong try, the first line alone is not judged`);
    await line(page, beside);
    await dots(page);
    for (const s of L === 'L' ? [lines[0].slice(11)] : lines.slice(1)) await line(page, s);
    check(await won(page, L, 'sketch'), `sketch ${L}: finishing it after a long pause wins, in spite of stray marks`);
    await page.context().close();
  }));
}

/** Stands in for the Android or iPhone code: speaks at once, and "hears" what the test puts in window.child. */
function pretendPhone() {
  const later = (ms, ...what) => setTimeout(() => window.wobbletsHear(...what), ms);
  const log = window.log = { said: [], listens: 0, stops: 0, talkedOver: 0, open: false };
  window.child = []; // one entry for each time we listen: a list of guesses, or a reason to end
  let n = 0, talking = false;
  window.WobbletsNative = {
    speak(text) { log.said.push(text); if (log.open) log.talkedOver += 1; talking = true; const me = ++n; setTimeout(() => { if (me === n) { talking = false; window.wobbletsHear('quiet', true); } }, 250); },
    hush() { n += 1; talking = false; },
    tick() {},
    canListen: () => true,
    allowListening() { later(50, 'allowed', window.permission !== false); },
    listen(word) {
      log.listens += 1; log.word = word; log.open = true;
      if (talking) log.talkedOver += 1;
      const answer = window.child.length ? window.child.shift() : 'silence';
      const end = (why) => setTimeout(() => { if (log.open) { log.open = false; window.wobbletsHear('end', why); } }, 260);
      later(30, 'ready', true);
      if (typeof answer === 'string') { end(answer); return; }
      later(90, 'loud', 0.8); later(100, 'spoke', true);
      setTimeout(() => { if (log.open) window.wobbletsHear('text', answer.map((x) => (x === '*' ? word : x))); }, 200);
      end('done');
    },
    finishListening() {},
    stopListening() { log.open = false; log.stops += 1; },
  };
}

if (wanted('say')) {
  const on = { petals: {}, settings: { letters: 'big', mic: true } };
  const talk = (page, list) => page.evaluate((l) => { window.child = l; }, list);
  const says = async (what, L, list, expect) => {
    const page = await open(phone, `?game=say&letter=${L}`, on, pretendPhone);
    await talk(page, list);
    const ok = await won(page, L, 'say', 0, 16000);
    const log = await page.evaluate(() => window.log);
    check(ok && log.talkedOver === 0 && expect(log), `say: ${what} (${log.listens} listens${log.talkedOver ? ', TALKED OVER' : ''})`);
    await page.context().close();
  };
  const bad = [];
  for (let i = 0; i < ABC.length; i += 7) {
    await Promise.all(ABC.slice(i, i + 7).map(async (L, k) => {
      const page = await open([phone, wide, tiny, tablet][(i + k) % 4], `?game=say&letter=${L}`, on, pretendPhone);
      await talk(page, [['*'], ['*']]);
      if (!(await won(page, L, 'say', 0, 12000))) bad.push(L);
      await page.context().close();
    }));
  }
  check(!bad.length, `say: all 26 letters can be won ${bad.length ? `- stuck on ${bad.join(' ')}` : ''}`);
  await Promise.all([
    says('any third try counts, and nobody is told they are wrong', 'B', [['hello'], ['blah'], ['mommy'], ['*']], (l) => l.listens === 4 && !l.said.some((t) => /wrong|no,|oops/i.test(t))),
    says('a silent child is encouraged, then helped', 'B', ['silence', 'silence', ['*'], ['*']], (l) => l.said.some((t) => /listening/.test(t)) && l.said.some((t) => /with me/.test(t))),
    says('without a working recogniser the child just says it along', 'B', ['broken'], (l) => l.listens === 1),
    says('nor without permission', 'B', ['blocked'], (l) => l.listens === 1),
    (async () => { // nobody there: it stops listening by itself, and starts again with a tap
      const page = await open(phone, '?game=say&letter=B', on, pretendPhone);
      const rests = await page.waitForSelector('.mic-rest', { timeout: 12000 }).then(() => true, () => false);
      const before = await page.evaluate(() => window.log.listens);
      await page.waitForTimeout(3000);
      const still = await page.evaluate(() => window.log.listens);
      await talk(page, [['*'], ['*']]);
      const m = (await centre(page, '.mic button'))[0];
      await page.mouse.click(m.x, m.y);
      check(rests && before === 3 && still === 3 && await won(page, 'B', 'say', 0, 12000), 'say: with nobody there the microphone goes off; a tap starts it again');
      await page.context().close();
    })(),
    (async () => { // leaving in the middle of listening
      const page = await open(phone, '?game=say&letter=B', on, pretendPhone);
      await page.evaluate(() => { window.WobbletsNative.listen = () => { window.log.open = true; window.log.listens += 1; }; });
      await page.waitForSelector('.mic-hear', { timeout: 8000 });
      await page.evaluate(() => window.wobbletsAwake(false));
      const away = await page.evaluate(() => window.log.open);
      await page.evaluate(() => window.wobbletsAwake(true));
      const back = await page.waitForFunction(() => window.log.open, null, { timeout: 5000 }).then(() => true, () => false);
      await page.click('#homeBtn');
      await page.waitForTimeout(600);
      const n = await page.evaluate(() => [window.log.open, window.log.listens]);
      await page.waitForTimeout(1500);
      check(!away && back && !n[0] && await page.evaluate((k) => window.log.listens === k, n[1]), 'say: the microphone goes off when the app is hidden or the game is left');
      await page.context().close();
    })(),
    (async () => { // the switch for grown-ups
      const page = await open(phone, '', null, pretendPhone);
      const places = () => page.$$eval('.place', (n) => n.length);
      const enter = async () => { const g = (await centre(page, '#grownups'))[0]; await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.waitForTimeout(2000); await page.mouse.up(); };
      const first = await places();
      await enter();
      await page.evaluate(() => { window.permission = false; });
      await page.click('[data-key=mic]'); await page.waitForTimeout(200);
      const refused = await page.$eval('[data-key=mic]', (n) => n.checked);
      await page.evaluate(() => { window.permission = true; });
      await page.click('[data-key=mic]'); await page.waitForTimeout(200);
      const allowed = await page.$eval('[data-key=mic]', (n) => n.checked);
      await page.click('.done');
      check(first === 16 && !refused && allowed && await places() === 17 && !!(await page.$('[data-go=say]')), 'say: the game appears only after a grown-up and the phone allow the microphone');
      await page.context().close();
    })(),
  ]);
  const r = await (async () => {
    const page = await open(phone, '');
    const out = await page.evaluate(async () => {
      const { matches } = await import('/js/listen.js');
      const { ALL_WORDS } = await import('/js/words.js');
      const small = { cat: 'tat|cap|kitty|a cat', rabbit: 'wabbit|bunny', banana: 'nana|bananas|it is a banana', elephant: 'efant|elephants', fish: 'fis|fishy', tree: 'three|twee', lion: 'wion', ladybug: 'lady bug', star: 'tar', snake: 'nake', umbrella: 'umbwella|brella', yoyo: 'yo-yo', watermelon: 'water melon', robot: 'wobot', zero: '0' };
      const chat = ['i dont know', 'mommy look', 'what is this', 'no', 'yes', 'hello', 'i want to play', 'daddy', 'go away', 'thank you', 'where is it'];
      const missed = [], fooled = [];
      Object.keys(small).forEach((w) => small[w].split('|').forEach((g) => { if (!matches([g], w)) missed.push(`${g} for ${w}`); }));
      ALL_WORDS.forEach((w) => { if (!matches(['x y', w], w)) missed.push(w); chat.forEach((g) => { if (matches([g], w)) fooled.push(`${g} for ${w}`); }); });
      return { missed, fooled };
    });
    await page.context().close();
    return out;
  })();
  check(!r.missed.length && !r.fooled.length, `say: small voices are understood, chatter is not taken for an answer ${[...r.missed, ...r.fooled].join(', ')}`);
}

if (wanted('flow')) {
  {
    const page = await open(wide, '?game=trace&letter=L', { petals: {}, settings: { letters: 'big' } });
    await players.trace(page, 'L').catch(() => {}); // only the capital is asked for
    const covers = await page.waitForSelector('#cheer.bloom', { timeout: 9000 }).then(() => page.$eval('#cheer', (n) => n.offsetWidth === innerWidth && n.offsetHeight === innerHeight), () => false);
    check(covers, 'the celebration and its flower cover the whole screen');
    await page.context().close();
  }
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
