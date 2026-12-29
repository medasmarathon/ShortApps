// Settings, behind a press-and-hold so small fingers do not end up here.
import { el, flowerSVG } from './ui.js';
import { state, save, resetProgress, petalCount, SKILLS } from './store.js';
import { LETTERS } from './words.js';
import { applySettings } from './audio.js';
import { hush } from './voice.js';

let panel = null;
let after = null;

export function closeParents() {
  if (!panel) return false;
  panel.remove();
  panel = null;
  if (after) after();
  return true;
}

export function openParents(done) {
  if (panel) return;
  after = done;
  const s = state.settings;
  const toggle = (key, title, note) => `<label class="row"><span><b>${title}</b><small>${note}</small></span><input type="checkbox" data-key="${key}" ${s[key] ? 'checked' : ''}></label>`;
  const choice = (value, title) => `<label class="seg"><input type="radio" name="letters" value="${value}" ${s.letters === value ? 'checked' : ''}><span>${title}</span></label>`;
  panel = el(`<section id="parents" class="scrolls" role="dialog" aria-modal="true" aria-label="For grown-ups">
    <div class="sheet">
      <div class="sheet-top"><h1>For grown-ups</h1><button class="done">Done</button></div>
      ${toggle('music', 'Music', 'Nursery tunes while playing')}
      ${toggle('voice', 'Voice', 'Reads out letters, words and what to do')}
      ${toggle('sfx', 'Sound effects', 'Pops, dings and giggles')}
      <div class="row stack"><span><b>Letter shapes in games</b><small>“Both” starts with capitals and adds small letters as each one becomes familiar</small></span>
        <div class="segs">${choice('mix', 'Both')}${choice('big', 'ABC')}${choice('small', 'abc')}</div></div>
      ${toggle('all', 'Use all 26 letters now', 'Otherwise games start with A–E and add a letter whenever one gets 3 petals')}
      <h2>Flowers</h2>
      <p>Each petal is a different way your child has practised that letter: tracing, drawing, popping, shaking, wiping, matching, building, feeding, finding, ordering, finding the way, aiming, joining pipes and cooking words.</p>
      <div class="beds">${LETTERS.map((L) => `<div class="bed" aria-label="${L}: ${petalCount(L)} of ${SKILLS.length} petals">${flowerSVG(L)}</div>`).join('')}</div>
      <button class="reset">Start over with empty flowers</button>
      <p class="tip">To keep little hands inside the app, turn on App pinning in your phone’s security settings. The app works offline and collects nothing.</p>
    </div></section>`, document.body);
  panel.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'letters') s.letters = t.value;
    else if (t.dataset.key) s[t.dataset.key] = t.checked;
    save();
    applySettings();
    if (!s.voice) hush();
  });
  panel.querySelector('.done').addEventListener('click', closeParents);
  const reset = panel.querySelector('.reset');
  reset.addEventListener('click', () => {
    if (!reset.classList.contains('sure')) {
      reset.classList.add('sure');
      reset.textContent = 'Tap again to clear all petals';
      return;
    }
    resetProgress();
    closeParents();
  });
  panel.querySelector('.done').focus();
}
