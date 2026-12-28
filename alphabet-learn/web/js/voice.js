// Speech. In the APK it goes to Android's own TextToSpeech through a small bridge
// (WebView has no speechSynthesis); on the web it uses the browser's.
import { state } from './store.js';
import { duck } from './audio.js';

// Speech engines read a lone capital as the letter's name, except that "A fell apart" becomes "uh fell apart".
// "eigh", as in "eight", is always said right. Other spellings are not: "ay" comes out as "eye", "eff" as "E F F".
export const nameOf = (ch) => (/a/i.test(ch) ? 'eigh' : ch.toUpperCase());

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
