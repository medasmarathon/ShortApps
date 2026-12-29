// All sound is synthesised live with Web Audio, so music costs zero bytes of download.
// The melodies are traditional / public-domain nursery tunes, arranged here.
import { state } from './store.js';

let ac = null;
let musicBus, sfxBus, duckBus, noise;

const settings = () => state.settings;

/** Browsers only allow sound after a touch; call this from any pointer event. */
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    const out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
    duckBus = ac.createGain();
    duckBus.connect(out);
    musicBus = ac.createGain();
    musicBus.connect(duckBus);
    sfxBus = ac.createGain();
    sfxBus.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    applySettings();
  }
  // Besides "suspended" there is "interrupted": an iPhone after a call or Siri.
  if (ac.state !== 'running' && !document.hidden) ac.resume();
}

let songForced = false;
export function applySettings() {
  if (!ac) return;
  musicBus.gain.value = settings().music || songForced ? 0.5 : 0;
  sfxBus.gain.value = settings().sfx ? 0.75 : 0;
}

/** The app must be silent the moment it leaves the screen. */
export function setAwake(awake) {
  if (!ac) return;
  if (awake) ac.resume(); else ac.suspend();
}

/** Lower the music while the voice is talking. */
export function duck(seconds) {
  if (!ac) return;
  const t = ac.currentTime, p = duckBus.gain;
  p.cancelScheduledValues(t);
  p.setTargetAtTime(0.22, t, 0.05);
  p.setTargetAtTime(1, t + seconds, 0.25);
}

// ---------------------------------------------------------------- instruments

const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

function tone(bus, type, f, t, dur, vol, opt) {
  const o = ac.createOscillator(), a = ac.createGain(), k = opt || {};
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (k.to) o.frequency.exponentialRampToValueAtTime(k.to, t + (k.slide || dur));
  a.gain.setValueAtTime(0.0001, t);
  a.gain.linearRampToValueAtTime(vol, t + (k.attack || 0.005));
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(a);
  a.connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(bus, t, dur, vol, hz, q, toHz) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
  s.buffer = noise;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(hz, t);
  if (toHz) f.frequency.exponentialRampToValueAtTime(toHz, t + dur);
  f.Q.value = q || 1;
  a.gain.setValueAtTime(vol, t);
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(a); a.connect(bus);
  s.start(t, Math.random() * 0.5, dur + 0.02);
}

const INSTRUMENTS = {
  box(bus, m, t, d, v) { // music box
    tone(bus, 'sine', freq(m + 12), t, 1.1, v * 0.5);
    tone(bus, 'sine', freq(m + 12) * 3.01, t, 0.35, v * 0.12);
    tone(bus, 'triangle', freq(m), t, 0.6, v * 0.25);
  },
  marimba(bus, m, t, d, v) {
    tone(bus, 'sine', freq(m), t, 0.45, v);
    tone(bus, 'sine', freq(m) * 3.93, t, 0.09, v * 0.35);
  },
  uke(bus, m, t, d, v) {
    tone(bus, 'triangle', freq(m), t, 0.5, v * 0.8);
    tone(bus, 'square', freq(m), t, 0.08, v * 0.1);
    tone(bus, 'sine', freq(m) * 2, t, 0.25, v * 0.25);
  },
  whistle(bus, m, t, d, v) {
    tone(bus, 'sine', freq(m + 12), t, Math.max(0.2, d * 0.95), v * 0.42, { attack: 0.04 });
    hiss(bus, t, 0.05, v * 0.06, 3000, 1);
  },
};

// ---------------------------------------------------------------- tunes
// "G4*2" is G in octave 4 for two beats. One chord per `bar` beats.

const ABC_MELODY = 'C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4*.5 D4*.5 D4*.5 D4*.5 C4*2 '
  + 'G4 G4 F4*2 E4 E4 D4*2 G4*.5 G4*.5 G4 F4*2 E4 E4 D4*2';

const TUNES = {
  twinkle: { bpm: 96, bar: 2, lead: 'box', second: 'whistle',
    notes: 'C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2 G4 G4 F4 F4 E4 E4 D4*2 G4 G4 F4 F4 E4 E4 D4*2 C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2',
    chords: 'C C F C F C G C C F C G C F C G C C F C F C G C' },
  mary: { bpm: 126, bar: 4, lead: 'marimba', second: 'box',
    notes: 'E4 D4 C4 D4 E4 E4 E4*2 D4 D4 D4*2 E4 G4 G4*2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4*4',
    chords: 'C C G C C C G C' },
  farm: { bpm: 138, bar: 4, lead: 'uke', second: 'marimba',
    notes: 'C5 C5 C5 G4 A4 A4 G4*2 E5 E5 D5 D5 C5*3 G4 C5 C5 C5 G4 A4 A4 G4*2 E5 E5 D5 D5 C5*4',
    chords: 'C F C C C F G C' },
  row: { bpm: 200, bar: 6, lead: 'box', second: 'marimba',
    notes: 'C4*3 C4*3 C4*2 D4 E4*3 E4*2 D4 E4*2 F4 G4*6 C5 C5 C5 G4 G4 G4 E4 E4 E4 C4 C4 C4 G4*2 F4 E4*2 D4 C4*6',
    chords: 'C C C C C C G C' },
  london: { bpm: 122, bar: 4, lead: 'whistle', second: 'uke',
    notes: 'G4*1.5 A4*.5 G4 F4 E4 F4 G4*2 D4 E4 F4*2 E4 F4 G4*2 G4*1.5 A4*.5 G4 F4 E4 F4 G4*2 D4*2 G4*2 E4 C4*3',
    chords: 'C C G C C C G C' },
  jacques: { bpm: 116, bar: 4, lead: 'marimba', second: 'whistle',
    notes: 'C4 D4 E4 C4 C4 D4 E4 C4 E4 F4 G4*2 E4 F4 G4*2 G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 G4*.5 A4*.5 G4*.5 F4*.5 E4 C4 C4 G3 C4*2 C4 G3 C4*2',
    chords: 'C C C C C C G C' },
  joy: { bpm: 118, bar: 4, lead: 'uke', second: 'box',
    notes: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4*1.5 D4*.5 D4*2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4*1.5 C4*.5 C4*2',
    chords: 'C G C G C G C G' },
  abc: { bpm: 92, bar: 2, lead: 'box', second: 'box',
    notes: ABC_MELODY + ' C4 C4 G4 G4 A4 A4 G4*2 F4 F4 E4 E4 D4 D4 C4*2',
    chords: 'C C F C F C G C C F C G C F C G C C F C F C G C' },
};

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORDS = { C: [48, 60, 64, 67], F: [41, 60, 65, 69], G: [43, 59, 62, 67] };

function parse(notes) {
  let beat = 0;
  return notes.split(' ').map((tok) => {
    const [name, len] = tok.split('*');
    const n = { midi: 12 * (Number(name[1]) + 1) + STEP[name[0]], beat, len: len ? Number(len) : 1 };
    beat += n.len;
    return n;
  });
}

/** The pitch each letter has in the ABC song, so tapping A, B, C… plays the tune. W gets its first note. */
export const ABC_NOTES = (() => {
  const seq = parse(ABC_MELODY);
  const out = {};
  let i = 0;
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((L) => {
    // "dou-ble-u" is sung on three notes; "Y and Z" on E, E, D
    if (L === 'W') { out.W = seq[i]; i += 3; return; }
    if (L === 'Z') i += 1;
    out[L] = seq[i++];
  });
  return out;
})();

/** Accompaniment + melody for one pass. pass 0: lead, 1: second voice, 2: band only (gives ears a rest). */
function arrange(tune, pass) {
  const ev = [];
  const chords = tune.chords.split(' ');
  const waltz = tune.bar === 6;
  chords.forEach((c, i) => {
    const at = i * tune.bar, n = CHORDS[c];
    ev.push({ beat: at, inst: 'uke', midi: n[0], vol: 0.3, len: 1 });
    if (tune.bar === 4) ev.push({ beat: at + 2, inst: 'uke', midi: n[0] + (c === 'C' ? -5 : 7), vol: 0.22, len: 1 });
    const offs = waltz ? [2, 5] : tune.bar === 4 ? [1, 3] : [1];
    offs.forEach((o) => n.slice(1).forEach((m) => ev.push({ beat: at + o, inst: 'uke', midi: m, vol: 0.075, len: 0.5 })));
    if (pass) offs.forEach((o) => ev.push({ beat: at + o, shaker: true, vol: 0.05 }));
    if (pass === 2) {
      const arp = waltz ? [0, 1, 2, 3, 4, 5] : tune.bar === 4 ? [0, 0.5, 1, 1.5, 2, 3] : [0, 0.5, 1];
      arp.forEach((o, k) => ev.push({ beat: at + o, inst: 'box', midi: n[1 + (k % 3)], vol: 0.1, len: 0.5 }));
    }
  });
  if (pass < 2) {
    parse(tune.notes).forEach((n, i) => ev.push({ beat: n.beat, inst: pass ? tune.second : tune.lead, midi: n.midi, vol: 0.34, len: n.len, note: i }));
  }
  return { events: ev.sort((a, b) => a.beat - b.beat), beats: chords.length * tune.bar };
}

// ---------------------------------------------------------------- sequencer

let player = null;
let wanted = null;

export function stopMusic() {
  wanted = null;
  if (player) {
    clearInterval(player.timer);
    player.dead = true;
    player.bus.gain.setTargetAtTime(0, ac.currentTime, 0.08);
    const bus = player.bus;
    setTimeout(() => bus.disconnect(), 900);
    player = null;
  }
}

/** Loops a tune. With onNote it plays the melody once and reports each note as it sounds. */
export function playMusic(name, opts) {
  const o = opts || {};
  if (wanted === name && player && !o.onNote) return;
  stopMusic();
  wanted = name;
  songForced = !!o.onNote;
  if (!ac) return; // unlock() + resumeWanted() will start it
  applySettings();
  const tune = TUNES[name];
  const spb = 60 / tune.bpm;
  const bus = ac.createGain();
  bus.connect(musicBus);
  const me = { bus, dead: false };
  player = me;
  let pass = 0, part = arrange(tune, 0), i = 0, start = ac.currentTime + 0.15;
  me.timer = setInterval(() => {
    if (ac.state !== 'running') return;
    while (!me.dead) {
      if (i >= part.events.length) {
        const end = start + part.beats * spb;
        if (end > ac.currentTime + 0.3) return;
        if (o.onNote) { clearInterval(me.timer); if (o.onEnd) o.onEnd(); return; }
        start = end; i = 0; pass = (pass + 1) % 3; part = arrange(tune, pass);
      }
      const e = part.events[i];
      const t = start + e.beat * spb;
      if (t > ac.currentTime + 0.3) return;
      i++;
      if (t < ac.currentTime - 0.1) continue; // we were asleep
      if (e.shaker) hiss(bus, t, 0.05, e.vol, 6500, 1.5);
      else INSTRUMENTS[e.inst](bus, e.midi, t, e.len * spb, e.vol);
      if (o.onNote && e.note !== undefined) {
        setTimeout(() => { if (!me.dead) o.onNote(e.note); }, Math.max(0, (t - ac.currentTime) * 1000));
      }
    }
  }, 60);
}

/** Start whatever tune was requested before sound was allowed. */
export function resumeWanted() {
  if (ac && wanted && !player) { const w = wanted; wanted = null; playMusic(w); }
}

// ---------------------------------------------------------------- effects

const SFX = {
  tap(t) { tone(sfxBus, 'sine', 520, t, 0.1, 0.25, { to: 760 }); },
  pop(t) { const f = 380 + Math.random() * 300; tone(sfxBus, 'sine', f, t, 0.12, 0.5, { to: f * 3 }); hiss(sfxBus, t, 0.05, 0.25, 2500, 0.8); },
  boing(t) { tone(sfxBus, 'triangle', 170, t, 0.35, 0.4, { to: 420, slide: 0.12 }); tone(sfxBus, 'sine', 420, t + 0.12, 0.3, 0.25, { to: 210 }); },
  nope(t) { tone(sfxBus, 'triangle', 300, t, 0.14, 0.3, { to: 250 }); tone(sfxBus, 'triangle', 240, t + 0.13, 0.2, 0.3, { to: 190 }); },
  ding(t, n) { const m = 72 + [0, 2, 4, 7, 9, 12, 14, 16][(n || 0) % 8]; INSTRUMENTS.box(sfxBus, m, t, 1, 0.5); },
  snap(t) { hiss(sfxBus, t, 0.04, 0.5, 1800, 1); tone(sfxBus, 'sine', 660, t + 0.02, 0.16, 0.4, { to: 990 }); },
  whoosh(t) { hiss(sfxBus, t, 0.4, 0.35, 400, 1.2, 2600); },
  rustle(t) { for (let i = 0; i < 4; i++) hiss(sfxBus, t + i * 0.05, 0.09, 0.22, 3200 + Math.random() * 2200, 0.8); },
  splash(t) { hiss(sfxBus, t, 0.22, 0.32, 1500, 0.9, 420); [0, 0.07, 0.13].forEach((d, i) => tone(sfxBus, 'sine', 420 + i * 130, t + d, 0.1, 0.2, { to: 800 + i * 160 })); },
  thud(t) { tone(sfxBus, 'sine', 170, t, 0.16, 0.5, { to: 70 }); },
  squeak(t) { const f = 900 + Math.random() * 500; tone(sfxBus, 'sine', f, t, 0.09, 0.07, { to: f * 1.3 }); },
  munch(t) { for (let i = 0; i < 3; i++) { hiss(sfxBus, t + i * 0.16, 0.09, 0.5, 900 + i * 120, 1.2); tone(sfxBus, 'sine', 180, t + i * 0.16, 0.08, 0.3, { to: 110 }); } },
  toot(t) { [0, 0.28].forEach((d, i) => [523, 659, 784].forEach((f) => tone(sfxBus, 'triangle', f, t + d, i ? 0.6 : 0.2, 0.16, { attack: 0.03 }))); },
  chug(t) { for (let i = 0; i < 9; i++) hiss(sfxBus, t + i * 0.2 * (1 - i * 0.035), 0.1, 0.4, i % 2 ? 700 : 1000, 1); },
  giggle(t) { for (let i = 0; i < 5; i++) tone(sfxBus, 'triangle', 620 + (i % 2) * 130 + i * 25, t + i * 0.085, 0.08, 0.28, { to: 820 + i * 25 }); },
  tada(t) { [60, 64, 67, 72, 76, 79].forEach((m, i) => INSTRUMENTS.box(sfxBus, m, t + i * 0.07, 1, 0.4)); [72, 76, 79].forEach((m) => INSTRUMENTS.marimba(sfxBus, m, t + 0.46, 1, 0.22)); },
  sparkle(t) { for (let i = 0; i < 6; i++) tone(sfxBus, 'sine', 1400 + Math.random() * 1800, t + i * 0.05, 0.22, 0.09); },
};

export function sfx(name, arg) {
  if (ac && ac.state === 'running' && settings().sfx) SFX[name](ac.currentTime + 0.005, arg);
}

/** One xylophone note, for the sing-along keys. */
export function pluck(midi) {
  if (ac && ac.state === 'running') INSTRUMENTS.marimba(sfxBus, midi + 12, ac.currentTime + 0.005, 0.5, 0.6);
}
