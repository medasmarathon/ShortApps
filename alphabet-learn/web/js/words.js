// Picture words. `word` is what the child sees and hears, `icon` is the Fluent Emoji it is drawn from.
// Every word starts with its letter AND its usual sound. X is the exception: hardly any toddler
// word starts with X, so its words merely contain it.
const w = (word, icon) => ({ word, icon: icon || word });

export const WORDS = {
  A: [w('apple', 'red-apple'), w('ant'), w('avocado')],
  B: [w('banana'), w('bear'), w('bus'), w('balloon')],
  C: [w('cat'), w('car', 'automobile'), w('cake', 'birthday-cake'), w('cow')],
  D: [w('dog'), w('duck'), w('dolphin'), w('donut', 'doughnut')],
  E: [w('egg'), w('elephant'), w('ear')],
  F: [w('fish', 'tropical-fish'), w('frog'), w('fox'), w('fire')],
  G: [w('goat'), w('grapes'), w('ghost'), w('guitar')],
  H: [w('hat', 'top-hat'), w('horse'), w('house'), w('heart', 'red-heart')],
  I: [w('ice'), w('island', 'desert-island')],
  J: [w('jeans'), w('juice', 'beverage-box'), w('joystick')],
  K: [w('key'), w('kite'), w('koala'), w('kiwi', 'kiwi-fruit')],
  L: [w('lion'), w('lemon'), w('leaf', 'maple-leaf'), w('ladybug', 'lady-beetle')],
  M: [w('moon', 'crescent-moon'), w('monkey'), w('mouse', 'mouse-face'), w('milk', 'glass-of-milk')],
  N: [w('nose'), w('nut', 'chestnut')],
  O: [w('octopus'), w('orange', 'tangerine'), w('owl'), w('onion')],
  P: [w('pig'), w('pizza'), w('panda'), w('pear')],
  Q: [w('queen', 'princess'), w('quiet', 'shushing-face')],
  R: [w('rabbit'), w('rocket'), w('robot'), w('rainbow')],
  S: [w('sun'), w('star'), w('snake'), w('snail')],
  T: [w('tiger'), w('tree', 'deciduous-tree'), w('train', 'locomotive'), w('turtle')],
  U: [w('umbrella'), w('unicorn')],
  V: [w('violin'), w('volcano'), w('van', 'minibus')],
  W: [w('whale', 'spouting-whale'), w('watermelon'), w('wolf'), w('watch')],
  X: [w('box', 'package'), w('taxi'), w('ox')],
  Y: [w('yarn'), w('yoyo', 'yo-yo')],
  Z: [w('zebra'), w('zero', 'keycap-0')],
};

export const LETTERS = Object.keys(WORDS);
export const ALL_WORDS = LETTERS.reduce((all, L) => all.concat(WORDS[L].map((x) => x.word)), []);
export const wordsOf = (L) => WORDS[L].map((x) => x.word);
export const has = (word, L) => word.indexOf(L.toLowerCase()) >= 0;
export const isWordOf = (word, L) => (L === 'X' ? has(word, L) : word[0] === L.toLowerCase());
export const picUrl = (word) => `pics/${word}.svg`;
