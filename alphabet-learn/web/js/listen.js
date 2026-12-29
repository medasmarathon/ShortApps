// Hearing the child. The phone's own speech recognition does the work, through the Android or iPhone bridge;
// in a browser it is the browser's. Nothing is recorded or kept. Off until a grown-up turns it on.
import { ALL_WORDS } from './words.js';
import { fromPhone } from './voice.js';

const native = () => window.WobbletsNative;
const Web = window.SpeechRecognition || window.webkitSpeechRecognition;

export function canListen() {
  try {
    if (native()) return !!(native().canListen && native().canListen());
  } catch (e) { return false; }
  return !!Web;
}

let answer = null;
fromPhone.allowed = (yes) => { const fn = answer; answer = null; if (fn) fn(!!yes); };

/** Shows the phone's own question about the microphone. fn(true or false) */
export function askToListen(fn) {
  answer = fn;
  if (native()) { native().allowListening(); return; }
  const media = navigator.mediaDevices;
  if (!media || !media.getUserMedia) { fromPhone.allowed(false); return; }
  media.getUserMedia({ audio: true }).then((s) => { s.getTracks().forEach((t) => t.stop()); fromPhone.allowed(true); }, () => fromPhone.allowed(false));
}

// ---------------------------------------------------------------- one turn of listening

const WAIT = 8000; // for the child to begin
const PAUSE = 1300; // after the last sound, before we ask for the final answer
let turn = null;

function finish(why) {
  const t = turn;
  if (!t) return;
  turn = null;
  clearTimeout(t.timer);
  if (t.web) { try { t.web.abort(); } catch (e) { /* already over */ } }
  t.on.end(why);
}

/** Ask for the final answer; if none comes, make do with what we have. */
function wrapUp() {
  const t = turn;
  if (!t) return;
  clearTimeout(t.timer);
  t.timer = setTimeout(() => { if (turn === t) { stopNative(); finish('done'); } }, 2500);
  try { if (t.web) t.web.stop(); else native().finishListening(); } catch (e) { finish('done'); }
}
function restart(ms) {
  if (!turn) return;
  clearTimeout(turn.timer);
  turn.timer = setTimeout(wrapUp, ms);
}
function stopNative() { try { if (native()) native().stopListening(); } catch (e) { /* nothing to stop */ } }

fromPhone.ready = () => { if (turn && !turn.began) restart(WAIT); };
fromPhone.loud = (level) => { if (turn) turn.on.loud(level); };
fromPhone.spoke = () => { if (turn && !turn.began) { turn.began = true; turn.on.spoke(); restart(WAIT); } };
fromPhone.maybe = (list) => { if (turn && list.length) { fromPhone.spoke(); restart(PAUSE); turn.on.text(list); } };
fromPhone.text = (list) => { if (turn && list.length) { fromPhone.spoke(); turn.on.text(list); } };
fromPhone.end = finish;

/**
 * Listen for one answer. `on`: loud(0..1), spoke(), text(guesses), and at last end(why):
 * 'done', 'silence', 'blocked' (no permission) or 'broken' (no recogniser, no language, no network).
 */
export function listen(word, on) {
  stopListening();
  turn = { on, began: false, timer: 0, web: null };
  restart(WAIT + 2000);
  if (native()) {
    try { native().listen(word); } catch (e) { finish('broken'); }
    return;
  }
  if (!Web) { const t = turn; setTimeout(() => { if (turn === t) finish('broken'); }, 0); return; }
  const r = new Web(), mine = turn, live = (fn) => (e) => { if (turn === mine) fn(e); };
  mine.web = r;
  r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 10;
  r.onaudiostart = live(() => fromPhone.ready());
  r.onspeechstart = live(() => { fromPhone.loud(0.7); fromPhone.spoke(); });
  r.onresult = live((e) => {
    const last = e.results[e.results.length - 1];
    fromPhone[last.isFinal ? 'text' : 'maybe'](Array.from(last).map((x) => x.transcript));
  });
  r.onerror = live((e) => finish(e.error === 'no-speech' ? 'silence' : /not-allowed/.test(e.error) ? 'blocked' : 'broken'));
  r.onend = live(() => finish(mine.began ? 'done' : 'silence'));
  try { r.start(); } catch (e) { finish('broken'); }
}

/** Stop at once, without an answer. */
export function stopListening() {
  if (!turn) return;
  const t = turn;
  turn = null;
  clearTimeout(t.timer);
  if (t.web) { try { t.web.abort(); } catch (e) { /* already over */ } } else stopNative();
}

// ---------------------------------------------------------------- was that the word?

/** Other things a child may rightly call the picture, and what recognisers make of a small voice. */
const ALSO = {
  ant: 'aunt and', apple: 'apples', avocado: 'guacamole', banana: 'nana', balloon: 'boon', bear: 'teddy bare beer pear', bus: 'buzz',
  box: 'present', cake: 'birthday', car: 'vroom', cat: 'kitty kitten meow', cow: 'moo', dog: 'doggy doggie puppy woof', donut: 'doughnut',
  duck: 'ducky quack', ear: 'hear here year', egg: 'eggs', fire: 'hot', fish: 'fishy nemo', frog: 'froggy', ghost: 'boo', heart: 'love hard',
  horse: 'horsey horsie pony', house: 'home', ice: 'eyes eis', island: 'beach', jeans: 'pants trousers', joystick: 'game', juice: 'drink',
  key: 'keys', kiwi: 'qiwi', ladybug: 'bug ladybird', lion: 'roar', monkey: 'monkeys', mouse: 'mickey mousey', nut: 'acorn not', octopus: 'squid',
  orange: 'mandarin', owl: 'hoot', ox: 'cow bull', pear: 'pair bear', pig: 'piggy oink', queen: 'princess', quiet: 'shush shh hush finger',
  rabbit: 'bunny', star: 'twinkle', sun: 'sunny son', taxi: 'car cab', train: 'choo', tree: 'three', turtle: 'tortoise', unicorn: 'horse',
  van: 'car bus', watch: 'clock', watermelon: 'melon', whale: 'fish wail', wolf: 'dog doggy', yarn: 'string wool', yoyo: 'yo', zebra: 'horse', zero: '0 o oh',
};
const alsoOf = (word) => (ALSO[word] || '').split(' ').filter(Boolean);
/** Everyday words that must not pass as a baby version of a short word. */
const FILLER = 'a an the i is it its this that what no yes yeah um uh oh hi mama mommy mom dada daddy dad me my you know dont want see look here there where who how why go to do in on of and hello hey want play away more please thank thanks'.split(' ');

/** Roughly how a word sounds when small mouths say it: r and l become w, hard and soft sounds are one. */
function sound(w) {
  return w.replace(/ph/g, 'f').replace(/qu/g, 'kw').replace(/x/g, 'ks').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/ch|sh|[jz]/g, 's')
    .replace(/th/g, 't').replace(/aw|au/g, 'o').replace(/c|q|g/g, 'k').replace(/b/g, 'p').replace(/d/g, 't').replace(/v/g, 'f').replace(/[rl]/g, 'w')
    .replace(/e$/, '').replace(/ee|ea|ie|y|e/g, 'i').replace(/oo/g, 'u').replace(/ou|ow/g, 'o').replace(/ai/g, 'a').replace(/h/g, '')
    .replace(/(.)\1+/g, '$1');
}
function changes(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}

/** Did any of the guesses contain the word, or something a small child would say for it? */
export function matches(guesses, word) {
  const also = alsoOf(word), want = sound(word);
  const spare = want.length < 3 ? 0 : want.length < 6 ? 1 : want.length < 8 ? 2 : 3;
  return guesses.some((g) => {
    const said = g.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
    const small = (w) => FILLER.indexOf(w) >= 0;
    // Neighbours together as well: "lady bug".
    const joined = said.concat(said.slice(1).map((w, i) => (small(w) || small(said[i]) ? 'a' : said[i] + w)));
    return joined.some((w) => {
      if (w === word || also.indexOf(w) >= 0) return true;
      if (w.length < 2 || small(w) || ALL_WORDS.indexOf(w) >= 0) return false; // clearly another word
      if (word.length > 2 && w.indexOf(word) === 0) return true; // "bananas"
      const got = sound(w);
      return got.length > 1 && changes(got, want) <= spare;
    });
  });
}
