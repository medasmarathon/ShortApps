// Regenerates web/pics/*.svg from Microsoft Fluent Emoji Flat (MIT).
// Only needed when adding words:  npm pack @iconify-json/fluent-emoji-flat && tar xzf *.tgz
//   node scripts/fetch-pics.mjs <path-to>/icons.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORDS } from '../web/js/words.js';

const src = process.argv[2];
if (!src) { console.error('usage: node scripts/fetch-pics.mjs <icons.json>'); process.exit(1); }
const set = JSON.parse(readFileSync(src, 'utf8'));
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'pics');
mkdirSync(out, { recursive: true });

let bytes = 0;
const missing = [];
for (const list of Object.values(WORDS)) {
  for (const { word, icon } of list) {
    const alias = set.aliases && set.aliases[icon];
    const hit = set.icons[icon] || (alias && set.icons[alias.parent]);
    if (!hit) { missing.push(`${word} (${icon})`); continue; }
    const w = hit.width || set.width || 32, h = hit.height || set.height || 32;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${hit.body}</svg>`;
    writeFileSync(join(out, `${word}.svg`), svg);
    bytes += svg.length;
  }
}
console.log(`${(bytes / 1024).toFixed(0)} KB of pictures written`);
if (missing.length) { console.error('MISSING:', missing.join(', ')); process.exit(1); }
