import { SCENES } from './scenes.js';
import { Stage, el, play, shower, burst, sizeFx, flowerSVG, pick, shuffle, sample } from './ui.js';
import { letterSVG } from './wobblet.js';
import { state, award, countPlay, pickLetter, remember, caseOf, petalCount, skills } from './store.js';
import { unlock, resumeWanted, playMusic, stopMusic, sfx, setAwake } from './audio.js';
import { say, hush, buzz, nameOf } from './voice.js';
import { stopListening } from './listen.js';
import { homeHTML } from './home.js';
import { openParents, closeParents } from './parents.js';

import meet from './games/meet.js';
import trace from './games/trace.js';
import sketch from './games/sketch.js';
import pop from './games/pop.js';
import tree from './games/tree.js';
import fog from './games/fog.js';
import match from './games/match.js';
import build from './games/build.js';
import feed from './games/feed.js';
import hunt from './games/hunt.js';
import train from './games/train.js';
import maze from './games/maze.js';
import sling from './games/sling.js';
import pipes from './games/pipes.js';
import potion from './games/potion.js';
import sayIt from './games/say.js';
import sing from './games/sing.js';

/*
 * A game is { tune, title, letters?(L), play(stage, ctx) → { hint?(), again?(), busy?() } }.
 * again: ask the question again, for a game that must know when it is being asked; busy: no hints now, please.
 * ctx: L      the letter being learned ("A")
 *      ch     how to write it this round ("A" or "a")
 *      ask(text, signHTML)   say the task and put a picture of it on the sign
 *      win(text, node?)      finish the round (free-play games never call it)
 */
export const GAMES = { meet, trace, sketch, pop, tree, fog, match, build, feed, hunt, train, maze, sling, pipes, potion, say: sayIt, sing };

const ROUNDS = 4;
const $ = (id) => document.getElementById(id);
const sceneNode = $('scene'), root = $('stage'), hud = $('hud'), sign = $('sign'), pips = $('pips'), cheer = $('cheer');

let stage = null;
let session = null; // { id | 'mix', round, letter, queue }
let lastTouch = Date.now();
let hintTimer = 0;
let cheerTimers = [];
let resume = null; // for a game that has to pick itself up when the app comes back

function setScene(name) {
  if (sceneNode.dataset.name === name) return;
  sceneNode.dataset.name = name;
  sceneNode.style.backgroundColor = SCENES[name].sky;
  sceneNode.innerHTML = SCENES[name].html;
  document.querySelector('meta[name=theme-color]').content = SCENES[name].sky;
}

function clearStage() {
  resume = null;
  clearInterval(hintTimer);
  cheerTimers.forEach(clearTimeout);
  cheerTimers = [];
  cheer.className = '';
  cheer.innerHTML = '';
  if (stage) stage.destroy();
  stage = new Stage(root);
}

// ---------------------------------------------------------------- home

function goHome() {
  session = null;
  hush();
  clearStage();
  setScene('home');
  hud.hidden = true;
  playMusic('farm');
  root.innerHTML = homeHTML();

  // The place visited least gently waves, inviting variety.
  const ids = Object.keys(GAMES).filter((id) => root.querySelector(`[data-go="${id}"]`));
  const least = Math.min(...ids.map((id) => state.plays[id] || 0));
  const inviting = pick(ids.filter((id) => (state.plays[id] || 0) === least));
  root.querySelector(`[data-go="${inviting}"]`).classList.add('inviting');

  root.querySelectorAll('[data-go]').forEach((node) => {
    node.addEventListener('click', () => {
      if (session) return;
      const id = node.dataset.go;
      sfx('boing');
      buzz();
      play(node, 'chosen');
      session = { opening: true };
      stage.later(380, () => (id === 'mix' ? startMix() : startGame(id)));
    });
  });
  root.querySelectorAll('.title .wob').forEach((w) => {
    w.addEventListener('pointerdown', () => { play(w, 'jump'); sfx('giggle'); });
  });
  gate(root.querySelector('#grownups'));
}

/** Grown-ups hold the gear for two seconds; toddlers just tap and move on. */
function gate(btn) {
  let t = 0;
  const start = (e) => {
    e.preventDefault();
    btn.classList.add('holding');
    t = setTimeout(() => { stop(); openParents(goHome); }, 1800);
  };
  const stop = () => { clearTimeout(t); btn.classList.remove('holding'); };
  btn.addEventListener('pointerdown', start);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
  btn.addEventListener('click', (e) => { if (e.detail === 0) openParents(goHome); }); // keyboard
}

// ---------------------------------------------------------------- sessions

function startGame(id, letter) {
  session = { id, round: 0, letter: letter || null };
  countPlay(id);
  nextRound();
}

/** The adventure: one letter, met in four different ways, then a flower party and a new letter. */
function startMix() {
  const letter = pickLetter('mix');
  const usable = skills().filter((s) => !GAMES[s].letters || GAMES[s].letters(letter));
  const fresh = shuffle(usable).sort((a, b) => ((state.petals[letter] || {})[a] || 0) - ((state.petals[letter] || {})[b] || 0));
  session = { mix: true, round: 0, letter, queue: fresh.slice(0, ROUNDS) };
  nextRound();
}

function nextRound() {
  if (session.round >= ROUNDS) {
    if (session.mix) startMix(); else goHome();
    return;
  }
  const id = session.mix ? session.queue[session.round] : session.id;
  const game = GAMES[id];
  let L = session.letter;
  if (!L) L = pickLetter(id, game.letters);
  else if (!session.mix) { remember(L); session.letter = null; }
  runRound(id, L);
}

function runRound(id, L) {
  const game = GAMES[id];
  clearStage();
  setScene(id);
  hud.hidden = false;
  sign.style.visibility = 'hidden';
  pips.innerHTML = game.free ? '' : Array.from({ length: ROUNDS }, (_, i) => `<i class="${i < session.round ? 'on' : ''}"></i>`).join('');
  session.now = { id, L };
  if (game.tune) playMusic(game.tune); else stopMusic();

  let asked = '';
  let over = false;
  const ctx = {
    L,
    ch: caseOf(L),
    ask(text, html) {
      asked = text;
      if (html) { sign.innerHTML = html; sign.style.visibility = ''; play(sign, 'drop-in'); }
      if (text) say(text);
    },
    openGame: (gid, letter) => startGame(gid, letter),
    win(text) {
      if (over) return;
      over = true;
      const isNew = award(L, id);
      celebrate(L, id, text, isNew);
    },
  };
  sign.onclick = () => { if (!over && api && api.again) { play(sign, 'nudge'); api.again(); return; } if (!over && asked) { say(asked); play(sign, 'nudge'); if (api && api.hint) api.hint(); } };

  const api = game.play(stage, ctx) || {};
  resume = () => { if (!over && api.again) api.again(); };
  lastTouch = Date.now();
  hintTimer = setInterval(() => {
    if (api.busy && api.busy()) lastTouch = Date.now();
    if (over || document.hidden || Date.now() - lastTouch < 8000) return;
    lastTouch = Date.now();
    if (asked) say(asked);
    if (api.hint) api.hint();
  }, 1000);
}

const PRAISE = ['Yay!', 'Hooray!', 'Wow!', 'You did it!', 'Super!', 'Woo hoo!'];
const DANCES = ['hop', 'twirl', 'shimmy', 'peek'];

function celebrate(L, id, text, isNew) {
  const last = session.round === ROUNDS - 1;
  const wait = (ms, fn) => cheerTimers.push(setTimeout(fn, ms));
  buzz(30);
  wait(450, () => {
    sfx('tada');
    shower();
    const line = `${pick(PRAISE)} ${text || `${nameOf(L)}!`}`;
    const ms = say(line);
    cheer.className = `show ${pick(DANCES)}`;
    cheer.innerHTML = `<div class="cheer-pair">${letterSVG(L, { face: true, feet: true })}${letterSVG(L.toLowerCase(), { face: true, feet: true })}</div>`;
    const flowerAt = Math.max(1500, Math.min(ms, 2600));
    if (isNew || last) {
      wait(flowerAt, () => {
        sfx('sparkle');
        cheer.className = 'show bloom';
        cheer.innerHTML = `<div class="flower-box">${flowerSVG(L, id)}</div>`;
        wait(250, () => burst(window.innerWidth / 2, window.innerHeight / 2, 24, { speed: 10 }));
      });
    }
    wait(flowerAt + (isNew || last ? 1900 : 300), () => {
      cheer.className = '';
      session.round += 1;
      nextRound();
    });
  });
}

// ---------------------------------------------------------------- app plumbing

$('homeBtn').addEventListener('click', () => { sfx('tap'); goHome(); });

/** Called by the Android back button. True means "handled, stay in the app". */
window.wobbletsBack = () => {
  if (closeParents()) return true;
  if (session) { goHome(); return true; }
  return false;
};
/** Called by Android when the app leaves or returns to the screen. */
window.wobbletsAwake = (awake) => {
  if (!awake) { hush(); stopListening(); } else if (resume) resume();
  setAwake(awake);
  lastTouch = Date.now();
};

document.addEventListener('visibilitychange', () => window.wobbletsAwake(!document.hidden));
const touched = () => { lastTouch = Date.now(); unlock(); resumeWanted(); };
['pointerdown', 'pointerup', 'keydown'].forEach((t) => window.addEventListener(t, touched, true));
window.addEventListener('pointermove', () => { lastTouch = Date.now(); }, true);
['contextmenu', 'dragstart', 'selectstart'].forEach((t) => document.addEventListener(t, (e) => e.preventDefault()));
document.addEventListener('touchmove', (e) => { if (!e.target.closest('.scrolls')) e.preventDefault(); }, { passive: false });

function measure() {
  document.documentElement.style.setProperty('--u', `${Math.min(window.innerWidth, window.innerHeight) / 100}px`);
  document.documentElement.classList.toggle('wide', window.innerWidth > window.innerHeight);
  sizeFx();
}
let resizeTimer = 0;
window.addEventListener('resize', () => {
  measure();
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (document.getElementById('parents')) return;
    if (session && session.now) {
      const { id, L } = session.now;
      if (session.round < ROUNDS) runRound(id, L); // lay the same round out again for the new shape
    } else goHome();
  }, 250);
});

measure();
unlock(); // allowed immediately inside the APK; on the web it waits for the first touch
goHome();

// Deep links for testing:  /?game=trace&letter=B
const q = new URLSearchParams(window.location.search);
if (GAMES[q.get('game')]) startGame(q.get('game'), (q.get('letter') || '').toUpperCase() || null);
else if (q.get('game') === 'mix') startMix();
