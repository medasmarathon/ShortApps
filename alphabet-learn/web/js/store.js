// Progress and parent settings, kept in localStorage. Nothing leaves the device.
import { LETTERS } from './words.js';

const KEY = 'wobblets.v1';

/** Every way of learning that earns a petal on a letter's flower. */
const SKILLS = ['trace', 'sketch', 'pop', 'tree', 'fog', 'match', 'build', 'feed', 'hunt', 'train', 'maze', 'sling', 'pipes', 'potion'];
/** The speaking game counts only where a grown-up has turned the microphone on. */
export const skills = () => (state.settings.mic ? SKILLS.concat('say') : SKILLS);

const fresh = () => ({
  petals: {}, // { A: { trace: 2, pop: 1 } }
  plays: {},  // { trace: 7 }
  settings: { music: true, voice: true, sfx: true, letters: 'mix', all: false, mic: false },
});

function load() {
  const base = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    return {
      petals: saved.petals || base.petals,
      plays: saved.plays || base.plays,
      settings: Object.assign(base.settings, saved.settings),
    };
  } catch (e) {
    return base;
  }
}

export const state = load();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: play on without saving */ }
}

export function resetProgress() {
  state.petals = {};
  state.plays = {};
  save();
}

export const petalsOf = (L) => state.petals[L] || {};
export const petalCount = (L) => skills().filter((s) => petalsOf(L)[s]).length;

export function award(L, skill) {
  const p = state.petals[L] || (state.petals[L] = {});
  const isNew = !p[skill];
  p[skill] = (p[skill] || 0) + 1;
  save();
  return isNew;
}

export function countPlay(id) {
  state.plays[id] = (state.plays[id] || 0) + 1;
  save();
}

/** Start with A–E; each letter that has bloomed a little (3 petals) invites one more to the party. */
export function openLetters() {
  if (state.settings.all) return LETTERS;
  const grown = LETTERS.filter((L) => petalCount(L) >= 3).length;
  return LETTERS.slice(0, Math.min(26, 5 + grown));
}

const recent = [];

/** Prefers letters this skill has practised least, and avoids the last few used. */
export function pickLetter(skill, allowed) {
  let pool = openLetters().filter((L) => !allowed || allowed(L));
  if (!pool.length) pool = LETTERS.filter((L) => !allowed || allowed(L));
  const notRecent = pool.filter((L) => recent.indexOf(L) < 0);
  if (notRecent.length) pool = notRecent;
  const seen = (L) => petalsOf(L)[skill] || 0;
  const least = Math.min(...pool.map(seen));
  const best = pool.filter((L) => seen(L) === least);
  const L = best[Math.floor(Math.random() * best.length)];
  remember(L);
  return L;
}

export function remember(L) {
  recent.push(L);
  if (recent.length > 3) recent.shift();
}

/** The written form to show: capital, small, or (in "mix") capitals first and small ones once a letter is familiar. */
export function caseOf(L) {
  const mode = state.settings.letters;
  if (mode === 'big') return L;
  if (mode === 'small') return L.toLowerCase();
  return petalCount(L) >= 2 && Math.random() < 0.5 ? L.toLowerCase() : L;
}
