import { getEntry } from 'astro:content';
import { erAktiv, REFERAT_AAR } from '../../scripts/referater-lib.mjs';

export { REFERAT_AAR };

export interface Dokument { titel: string; fil: string }
export interface Aar { aar: string; dokumenter: Dokument[] }

const efterAar = (rows: { aar: string; titel: string; fil: string }[]): Aar[] => {
  const map = new Map<string, Dokument[]>();
  for (const r of rows) map.set(r.aar, [...(map.get(r.aar) ?? []), { titel: r.titel, fil: r.fil }]);
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([aar, dokumenter]) => ({ aar, dokumenter }));
};

/** Minutes from the last REFERAT_AAR years, newest first, grouped by year. */
export async function getReferater(kirke: string): Promise<Aar[]> {
  const rows = (await getEntry('referater', kirke))?.data.referater ?? [];
  return efterAar(
    rows
      .filter((r) => erAktiv(r.dato))
      .sort((a, b) => b.dato.getTime() - a.dato.getTime())
      .map((r) => ({ aar: String(r.dato.getFullYear()), titel: r.titel, fil: r.fil })),
  );
}

/** Newsletters, newest year first (order within a year as in the list). */
export async function getSogneblade(kirke: string): Promise<Aar[]> {
  return efterAar((await getEntry('sogneblade', kirke))?.data.sogneblade ?? []);
}

/** Optional other files for the church (shown under its newsletters, hidden when empty). */
export async function getFiler(kirke: string): Promise<Dokument[]> {
  return (await getEntry('sogneblade', kirke))?.data.filer ?? [];
}
