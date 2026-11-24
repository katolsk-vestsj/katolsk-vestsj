// The 4-year rule for parish-council minutes, shared by the page (what is listed) and the
// build step in astro.config.mjs (expired PDFs are removed from what gets published).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export const REFERAT_AAR = 4;

/** Minutes dated before this are hidden and not published. */
export function referatGraense(nu = new Date()) {
  const g = new Date(nu);
  g.setFullYear(g.getFullYear() - REFERAT_AAR);
  g.setHours(0, 0, 0, 0);
  return g;
}

export const erAktiv = (dato, nu = new Date()) => new Date(dato) >= referatGraense(nu);

/** All minutes from src/content/referater/*.yml, split into active and expired file paths. */
export function referatFiler(listeDir, nu = new Date()) {
  const aktive = new Set();
  const udloebne = new Set();
  if (!existsSync(listeDir)) return { aktive, udloebne };
  for (const f of readdirSync(listeDir).filter((n) => n.endsWith('.yml'))) {
    const data = parse(readFileSync(path.join(listeDir, f), 'utf8')) ?? {};
    for (const r of data.referater ?? []) {
      if (!r?.fil) continue;
      (erAktiv(r.dato, nu) ? aktive : udloebne).add(r.fil);
    }
  }
  return { aktive, udloebne };
}
