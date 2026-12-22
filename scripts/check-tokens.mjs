#!/usr/bin/env node
// Memastikan warna dan font di app/ dan src/ memakai token tema (src/theme/tokens.ts),
// bukan hex, rgb()/rgba(), atau nama font PlusJakartaSans yang ditulis langsung.
//
//   npm run check:tokens
//
// Exit 1 bila ada pelanggaran. Baris komentar (// atau *) diabaikan.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['app', 'src'];
const SKIP = [join('src', 'theme') + sep];
const RULES = [
  { name: 'hex', re: /#[0-9A-Fa-f]{3,8}\b/ },
  { name: 'rgb/rgba', re: /\brgba?\(/ },
  { name: 'nama font', re: /PlusJakartaSans_/ },
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(ts|tsx)$/.test(name)) yield p;
  }
}

const hits = [];
for (const d of DIRS) {
  for (const file of files(join(ROOT, d))) {
    const rel = relative(ROOT, file);
    if (SKIP.some((s) => rel.startsWith(s))) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        const t = line.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
        for (const r of RULES) if (r.re.test(line)) hits.push(`${rel}:${i + 1}  [${r.name}]  ${t.slice(0, 120)}`);
      });
  }
}

if (hits.length) {
  console.error(`check:tokens — ${hits.length} literal warna/font di luar src/theme:\n` + hits.join('\n'));
  console.error('\nTambahkan token di src/theme/tokens.ts lalu pakai tokennya.');
  process.exit(1);
}
console.log('check:tokens — OK, semua warna dan font memakai token tema.');
