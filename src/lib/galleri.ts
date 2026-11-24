import { existsSync } from 'node:fs';
import path from 'node:path';
import { getEntry } from 'astro:content';

export interface Foto {
  billede: string;
  lille: string; // thumbnail if `npm run billeder` has made one, else the original
  aar: string;
  album?: string;
  alt: string;
}
export interface Album { titel?: string; fotos: Foto[] }
export interface Aargang { id: string; titel: string; albums: Album[]; antal: number }

/** /galleri/x/2017/a.jpg -> /galleri/x/2017/lille/a.webp (made by scripts/billeder.mjs) */
function lilleUdgave(src: string): string {
  const t = src.replace(/\/([^/]+)\.(jpe?g|png|webp)$/i, '/lille/$1.webp');
  return t !== src && existsSync(path.join(process.cwd(), 'public', t)) ? t : src;
}

/**
 * The church's gallery, grouped like the old site: "Kirken" first, then years newest
 * first. Within a year, events keep the order of the list (chronological on the old site).
 */
export async function getGalleri(kirke: string, kirkenavn: string) {
  const entry = await getEntry('galleri', kirke);
  const fotos: Foto[] = (entry?.data.billeder ?? []).map((b) => ({
    ...b,
    lille: lilleUdgave(b.billede),
    alt: b.album
      ? `${b.album}${b.aar !== 'kirken' ? `, ${b.aar}` : ''}`
      : b.aar === 'kirken' ? kirkenavn : `${kirkenavn}, ${b.aar}`,
  }));

  const ids = [...new Set(fotos.map((f) => f.aar))].sort((a, b) =>
    a === 'kirken' ? -1 : b === 'kirken' ? 1 : b.localeCompare(a),
  );
  const aargange: Aargang[] = ids.map((id) => {
    const albums: Album[] = [];
    for (const f of fotos.filter((x) => x.aar === id)) {
      const sidste = albums.at(-1);
      if (sidste && sidste.titel === f.album) sidste.fotos.push(f);
      else albums.push({ titel: f.album, fotos: [f] });
    }
    return { id, titel: id === 'kirken' ? 'Kirken' : id, albums, antal: albums.reduce((n, a) => n + a.fotos.length, 0) };
  });

  // Preview on the church page: the newest year's photos first, the church itself last.
  const udvalg = [...aargange.filter((a) => a.id !== 'kirken'), ...aargange.filter((a) => a.id === 'kirken')]
    .flatMap((a) => a.albums.flatMap((al) => al.fotos))
    .slice(0, 6);

  return { fotos, aargange, udvalg, antal: fotos.length };
}
