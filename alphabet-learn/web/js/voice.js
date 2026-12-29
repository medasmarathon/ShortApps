// Speech. In the APK it goes to Android's own TextToSpeech through a small bridge
// (WebView has no speechSynthesis); on the web it uses the browser's.
import { state } from './store.js';
import { duck } from './audio.js';

// The app speaks a lone capital A as the letter by itself: the Android and iPhone code marks it for the speech engine.
// Do not spell names out: what engines make of "ay" or "eigh" differs between phones, and is often "eye".
export const nameOf = (ch) => ch.toUpperCase();

const native = () => window.WobbletsNative;
let now = null; // the browser's current sentence; also keeps it from being thrown away while it is spoken

function bestVoice() {
  const all = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  // American first: in an Australian voice the letter A sounds like "eye".
  const us = all.filter((v) => /^en[-_]US/i.test(v.lang));
  const like = (re) => us.filter((v) => re.test(v.name))[0];
  return like(/google us english/i) || like(/natural|samantha|aria|jenny|zira/i) || us[0]
    || all.filter((v) => !/^en[-_](AU|NZ)/i.test(v.lang))[0] || all[0] || null;
}

/** What the Android and iPhone code tells us, by kind: "quiet" when a sentence is over; the rest is in listen.js. */
export const fromPhone = {};
window.wobbletsHear = (kind, value) => { if (fromPhone[kind]) fromPhone[kind](value); };

let after = null; // what to do when the sentence being said is over
fromPhone.quiet = () => { if (after) after(); };

/** Speak, then call fn. It is not called if something else is said, or silence is asked for, before the end. */
export function sayThen(text, fn) {
  const ms = say(text);
  const mine = () => { if (after === mine) { after = null; setTimeout(fn, 200); } };
  after = mine;
  setTimeout(mine, state.settings.voice ? ms * 1.6 + 2500 : 600); // in case nobody tells us
}

/** Speak now, replacing whatever was being said. Returns the rough length in ms. */
export function say(text) {
  const ms = 500 + text.length * 75;
  after = null;
  if (!state.settings.voice) return 300;
  duck(ms / 1000);
  try {
    if (native()) {
      native().speak(text);
    } else if (window.speechSynthesis) {
      const u = new SpeechSynthesisUtterance(text);
      const v = bestVoice();
      if (v) u.voice = v;
      u.lang = 'en-US';
      u.rate = 0.88;
      u.pitch = 1.2;
      window.speechSynthesis.cancel();
      u.onend = () => { if (now === u) fromPhone.quiet(); };
      now = u;
      window.speechSynthesis.speak(u);
    }
  } catch (e) { /* no voice on this device: the pictures still carry the game */ }
  return ms;
}

export function hush() {
  after = null;
  try {
    if (native()) native().hush();
    else if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch (e) { /* nothing to stop */ }
}

export function buzz(ms) {
  try {
    if (native()) native().tick();
    else if (navigator.vibrate) navigator.vibrate(ms || 12);
  } catch (e) { /* no vibration */ }
}
