// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { readdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import { manglendeThumbs } from './scripts/billeder-lib.mjs';
import { referatFiler, REFERAT_AAR } from './scripts/referater-lib.mjs';

/** Thumbnails for gallery photos that don't have one yet (e.g. uploaded in the CMS). Cheap: usually 0–3 photos. */
const smaaUdgaver = {
  name: 'smaa-udgaver',
  hooks: {
    'astro:config:setup': async ({ config, logger }) => {
      await manglendeThumbs(fileURLToPath(new URL('galleri/', config.publicDir)), logger);
    },
  },
};

/**
 * Minutes older than REFERAT_AAR years (or not listed at all) are removed from the published
 * output, so they are not only hidden on the page but also unreachable by their address.
 */
const udloebneReferater = {
  name: 'udloebne-referater',
  hooks: {
    'astro:build:done': ({ dir, logger }) => {
      const out = fileURLToPath(dir);
      const mappe = path.join(out, 'dokumenter', 'referater');
      if (!existsSync(mappe)) return;
      const { aktive } = referatFiler(fileURLToPath(new URL('./src/content/referater/', import.meta.url)));
      let fjernet = 0;
      for (const f of readdirSync(mappe, { recursive: true, withFileTypes: true })) {
        if (!f.isFile()) continue;
        const fuld = path.join(f.parentPath ?? f.path, f.name);
        const sti = '/' + path.relative(out, fuld).split(path.sep).join('/');
        if (!aktive.has(sti)) { rmSync(fuld); fjernet++; }
      }
      if (fjernet) logger.info(`${fjernet} referat(er) ældre end ${REFERAT_AAR} år (eller ikke på listen) er ikke udgivet`);
    },
  },
};

export default defineConfig({
  site: 'https://katolsk-vestsj.dk',
  trailingSlash: 'ignore',
  integrations: [smaaUdgaver, udloebneReferater],
});
