// Shared by scripts/billeder.mjs (manual, full check) and the build step in astro.config.mjs
// (only thumbnails that are missing, so the build stays fast).
import { readdir, stat, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export const MAX_KANT = 1600; // longest edge kept for originals
export const MAX_BYTES = 900 * 1024;
export const MIN_KANT = 800; // below this, photos look soft when opened large
export const THUMB_BREDDE = 600;
export const BILLEDE = /\.(jpe?g|png|webp)$/i;

/** All gallery photos under dir (thumbnail folders skipped). */
export async function* filer(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'lille') yield* filer(p);
    } else if (BILLEDE.test(e.name)) yield p;
  }
}

/** …/2017/a.jpg -> …/2017/lille/a.webp */
export const thumbSti = (fil) => path.join(path.dirname(fil), 'lille', path.basename(fil).replace(BILLEDE, '.webp'));

/** True if the thumbnail is missing or older than the photo. */
export async function manglerThumb(fil) {
  const t = thumbSti(fil);
  return !existsSync(t) || (await stat(t)).mtimeMs < (await stat(fil)).mtimeMs;
}

export async function lavThumb(fil) {
  const t = thumbSti(fil);
  await mkdir(path.dirname(t), { recursive: true });
  await sharp(fil).rotate().resize({ width: THUMB_BREDDE, withoutEnlargement: true }).webp({ quality: 72 }).toFile(t);
}

/**
 * Build step: create only the thumbnails that are missing (photos added in the CMS since the
 * last `npm run billeder`) and warn about low-resolution ones. Returns what it did.
 */
export async function manglendeThumbs(galleriDir, log = console) {
  if (!existsSync(galleriDir)) return { nye: 0, lave: [] };
  let nye = 0;
  const lave = [];
  for await (const fil of filer(galleriDir)) {
    // Existence only: in a fresh CI checkout all files get the same mtime, so comparing
    // timestamps would remake many thumbnails on every build. (The manual script compares them.)
    if (existsSync(thumbSti(fil))) continue;
    await lavThumb(fil);
    nye++;
    const { width = 0, height = 0 } = await sharp(fil).metadata();
    if (Math.max(width, height) < MIN_KANT) lave.push(`${path.relative(galleriDir, fil)} (${width}×${height})`);
  }
  if (nye) log.info?.(`[billeder] ${nye} små udgave(r) lavet til nye billeder`);
  for (const l of lave) log.warn?.(`[billeder] lav opløsning: ${l} – brug helst mindst ${MIN_KANT}px`);
  return { nye, lave };
}
