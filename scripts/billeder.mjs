#!/usr/bin/env node
/**
 * Manual check of the photo galleries – NOT part of the build. (The build only makes thumbnails
 * that are missing, see astro.config.mjs; photos uploaded in the CMS are already scaled down there.)
 *
 *   npm run billeder          report + create missing thumbnails
 *   npm run billeder -- --ret also scale oversized originals down (in place)
 *
 * - Reports every photo in public/galleri/ with its resolution and file size,
 *   flags LAV (low resolution) and STOR (bigger than needed).
 * - Creates/updates thumbnails: public/galleri/…/lille/<name>.webp (600px wide),
 *   which the gallery grids use. Without one, the page falls back to the original.
 * - Checks that every photo listed in src/content/galleri/*.yml exists, and lists
 *   photos on disk that no gallery list uses.
 */
import { readdir, readFile, stat, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { MAX_KANT, MAX_BYTES, MIN_KANT, filer, manglerThumb, lavThumb } from './billeder-lib.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PUBLIC = path.join(ROOT, 'public');
const GALLERI = path.join(PUBLIC, 'galleri');
const LISTER = path.join(ROOT, 'src/content/galleri');
const RET = process.argv.includes('--ret');
const kb = (n) => `${Math.round(n / 1024)} KB`;

if (!existsSync(GALLERI)) {
  console.error(`Mappen ${GALLERI} findes ikke.`);
  process.exit(1);
}

const rows = [];
let nyeThumbs = 0;
let rettet = 0;

for await (const fil of filer(GALLERI)) {
  let meta = await sharp(fil).metadata();
  let { size } = await stat(fil);
  const kant = () => Math.max(meta.width ?? 0, meta.height ?? 0);

  if (RET && (kant() > MAX_KANT || size > MAX_BYTES)) {
    const tmp = `${fil}.tmp`;
    await sharp(fil)
      .rotate()
      .resize({ width: MAX_KANT, height: MAX_KANT, fit: 'inside', withoutEnlargement: true })
      .toFormat(/\.webp$/i.test(fil) ? 'webp' : /\.png$/i.test(fil) ? 'png' : 'jpeg', { quality: 82 })
      .toFile(tmp);
    await rename(tmp, fil);
    meta = await sharp(fil).metadata();
    size = (await stat(fil)).size;
    rettet++;
  }

  if (await manglerThumb(fil)) {
    await lavThumb(fil);
    nyeThumbs++;
  }

  const status = [];
  if (kant() < MIN_KANT) status.push('LAV');
  if (kant() > MAX_KANT || size > MAX_BYTES) status.push('STOR');
  rows.push({ fil: '/' + path.relative(PUBLIC, fil), w: meta.width, h: meta.height, size, status: status.join(',') || 'ok' });
}

// Gallery lists vs. files on disk
const brugt = new Set();
const mangler = [];
for (const navn of (await readdir(LISTER)).filter((f) => f.endsWith('.yml'))) {
  const tekst = await readFile(path.join(LISTER, navn), 'utf8');
  for (const [, sti] of tekst.matchAll(/^\s*-?\s*billede:\s*["']?([^"'\s#]+)/gm)) {
    brugt.add(sti);
    if (!existsSync(path.join(PUBLIC, sti))) mangler.push(`${navn}: ${sti}`);
  }
}
const ubrugte = rows.filter((r) => !brugt.has(r.fil)).map((r) => r.fil);

// Report
rows.sort((a, b) => Math.max(a.w, a.h) - Math.max(b.w, b.h));
const fremhaev = rows.filter((r) => r.status !== 'ok');
console.log(`\nBilleder i public/galleri: ${rows.length}`);
console.log(`  ok: ${rows.length - fremhaev.length}  ·  LAV (<${MIN_KANT}px): ${rows.filter((r) => r.status.includes('LAV')).length}  ·  STOR (>${MAX_KANT}px eller >${kb(MAX_BYTES)}): ${rows.filter((r) => r.status.includes('STOR')).length}`);
if (fremhaev.length) {
  console.log('\nBilleder der skal ses på:');
  for (const r of fremhaev) console.log(`  ${r.status.padEnd(9)} ${String(r.w).padStart(4)}×${String(r.h).padEnd(4)} ${kb(r.size).padStart(7)}  ${r.fil}`);
  if (rows.some((r) => r.status.includes('STOR')) && !RET) console.log('  → STOR kan skaleres ned med: npm run billeder -- --ret');
}
console.log(`\nSmå udgaver (thumbnails) oprettet/opdateret: ${nyeThumbs}`);
if (RET) console.log(`Originaler skaleret ned: ${rettet}`);
if (mangler.length) {
  console.log(`\nMANGLER – står i en galleriliste, men filen findes ikke (${mangler.length}):`);
  for (const m of mangler) console.log(`  ${m}`);
}
if (ubrugte.length) {
  console.log(`\nIkke brugt i nogen galleriliste (${ubrugte.length}):`);
  for (const u of ubrugte) console.log(`  ${u}`);
}
console.log('');
process.exit(mangler.length ? 1 : 0);
