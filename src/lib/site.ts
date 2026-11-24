import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { DAGE } from '../content.config';

export type Kirke = CollectionEntry<'kirker'>;
export type Messe = Kirke['data']['messer'][number];

export async function getKirker(): Promise<Kirke[]> {
  return (await getCollection('kirker')).sort((a, b) => a.data.orden - b.data.orden);
}

export async function getSettings() {
  const entry = await getEntry('indstillinger', 'site');
  if (!entry) throw new Error('src/content/indstillinger.yml mangler "site"');
  return entry.data;
}

/** "20 72 89 51" -> "tel:+4520728951" */
export const tel = (n: string) => `tel:+45${n.replace(/\D/g, '').replace(/^45(?=\d{8}$)/, '')}`;

export const mapsUrl = (k: Kirke) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${k.data.adresse}, ${k.data.postnrBy}`)}`;

const KORT: Record<string, string> = {
  Mandag: 'Man', Tirsdag: 'Tir', Onsdag: 'Ons', Torsdag: 'Tor', Fredag: 'Fre', Lørdag: 'Lør', Søndag: 'Søn',
};

/**
 * Merge consecutive weekdays with the same time and text:
 * Man 12 + Tir 12 + Ons 12 + Tor 12 -> "Man–tor 12:00" (short) / "Mandag–torsdag 12:00" (long).
 * Keeps the editor's order otherwise.
 */
export function groupMesser(messer: Messe[], long = false) {
  const groups: { fra: string; til: string; tid: string; tekst: string }[] = [];
  for (const m of messer) {
    const last = groups.at(-1);
    if (last && last.tid === m.tid && last.tekst === m.tekst && DAGE.indexOf(m.dag) === DAGE.indexOf(last.til as any) + 1) {
      last.til = m.dag;
    } else {
      groups.push({ fra: m.dag, til: m.dag, tid: m.tid, tekst: m.tekst });
    }
  }
  return groups.map((g) => {
    const label =
      g.fra === g.til
        ? g.fra
        : long
          ? `${g.fra}–${g.til.toLowerCase()}`
          : `${KORT[g.fra]}–${KORT[g.til].toLowerCase()}`;
    return { label: `${label} ${g.tid}`, tekst: g.tekst };
  });
}

/** Weekly table for the front page: one row per weekday, one cell per church. */
export function ugeTabel(kirker: Kirke[]) {
  return DAGE.map((dag) => ({
    dag,
    celler: kirker.map((k) => k.data.messer.filter((m) => m.dag === dag).sort((a, b) => a.tid.localeCompare(b.tid))),
  }));
}

/** Minimal, safe inline markdown for short editor fields: paragraphs, [links](url), **bold**. */
export function md(text = ''): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => {
      let h = esc(para.trim()).replace(/\n/g, '<br>');
      h = h.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|mailto:|tel:)[^)\s]+)\)/g, '<a href="$2">$1</a>');
      h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      return `<p>${h}</p>`;
    })
    .join('\n');
}

/** Light tint of a church colour for photo placeholders etc. */
export const tint = (hex: string, alpha = 0.16) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/**
 * Every "## Overskrift" in rendered markdown becomes a collapsible
 * <details>. Text before the first ## stays visible as the intro.
 */
export function foldSektioner(html = ''): string {
  const parts = html.split(/(?=<h2[\s>])/);
  return parts
    .map((part) => {
      const m = part.match(/^<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*)$/);
      return m ? `<details><summary>${m[1]}</summary>${m[2]}</details>` : part;
    })
    .join('');
}

export async function getTro() {
  return (await getCollection('tro')).sort((a, b) => a.data.orden - b.data.orden);
}
