// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { manglendeThumbs } from './scripts/billeder-lib.mjs';

/** Thumbnails for gallery photos that don't have one yet (e.g. uploaded in the CMS). Cheap: usually 0–3 photos. */
const smaaUdgaver = {
  name: 'smaa-udgaver',
  hooks: {
    'astro:config:setup': async ({ config, logger }) => {
      await manglendeThumbs(fileURLToPath(new URL('galleri/', config.publicDir)), logger);
    },
  },
};

export default defineConfig({
  site: 'https://katolsk-vestsj.dk',
  trailingSlash: 'ignore',
  integrations: [smaaUdgaver],
});
