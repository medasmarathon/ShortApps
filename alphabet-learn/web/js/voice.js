// Speech. In the APK it goes to Android's own TextToSpeech through a small bridge
// (WebView has no speechSynthesis); on the web it uses the browser's.
import { state } from './store.js';
import { duck } from './audio.js';

// Spelled-out names, because engines read a lone "A" as "uh" and a lone "a" as an article.
const NAMES = {
  A: 'ay', B: 'bee', C: 'see', D: 'dee', E: 'ee', F: 'eff', G: 'jee', H: 'aitch', I: 'eye', J: 'jay', K: 'kay',
  L: 'ell', M: 'em', N: 'en', O: 'oh', P: 'pee', Q: 'cue', R: 'are', S: 'ess', T: 'tee', U: 'you', V: 'vee',
  W: 'double you', X: 'ex', Y: 'why', Z: 'zee',
};
export const nameOf = (ch) => NAMES[ch.toUpperCase()];

const native = () => window.WobbletsNative;

function bestVoice() {
  const all = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const like = (re) => all.filter((v) => re.test(v.name))[0];
  return like(/google us english/i) || like(/natural|samantha|aria|jenny|zira/i)
    || all.filter((v) => /en[-_]US/i.test(v.lang))[0] || all[0] || null;
}

/** Speak now, replacing whatever was being said. Returns the rough length in ms. */
export function say(text) {
  const ms = 500 + text.length * 75;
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
      window.speechSynthesis.speak(u);
    }
  } catch (e) { /* no voice on this device: the pictures still carry the game */ }
  return ms;
}

export function hush() {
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
