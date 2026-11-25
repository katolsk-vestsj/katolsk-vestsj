/**
 * Live calendar data via Google's Calendar API (used by worker/index.ts → /api/kalender).
 * Google expands repeating events itself (singleEvents=true) and returns only the requested
 * window, so this stays well within a free Worker's CPU limit. No dependencies.
 *
 * Needs an API key (Google Cloud → Calendar API) and PUBLIC calendars.
 */
import { UDLOEB_MS, type KalEvent, type KalKilde, type KalSvar } from './kalender-vis';

interface GoogleTid { dateTime?: string; date?: string }
interface GoogleItem { id: string; status?: string; summary?: string; location?: string; start?: GoogleTid; end?: GoogleTid }

const iso = (t: GoogleTid | undefined) => (t?.date ? t.date : t?.dateTime ? new Date(t.dateTime).toISOString() : '');

/** One Google item → our event format (same as the build-time .ics parser produces). */
export function fraGoogle(item: GoogleItem, kilde: KalKilde): KalEvent | undefined {
  const start = iso(item.start);
  const slut = iso(item.end) || start;
  if (!start || item.status === 'cancelled') return undefined;
  const titel = item.summary?.trim() ? item.summary : '(uden titel)';
  return {
    id: `${kilde}:${item.id}:${start}`,
    kilde,
    titel,
    start,
    slut,
    heldag: !!item.start?.date,
    sted: item.location || undefined,
    aflyst: /^aflyst\b/i.test(titel) || undefined,
  };
}

/**
 * Fetch the given calendars (kilde → calendar ID) for the coming `dage` days.
 * A failing calendar doesn't stop the others; it is reported in `fejl` (never with the key).
 */
export async function hentViaApi({
  ider,
  apiKey,
  dage = 45,
  fetchFn = fetch,
  nu = Date.now(),
}: {
  ider: Partial<Record<KalKilde, string>>;
  apiKey: string;
  dage?: number;
  fetchFn?: typeof fetch;
  nu?: number;
}): Promise<KalSvar> {
  const timeMin = new Date(nu - UDLOEB_MS - 24 * 3_600_000).toISOString(); // include today's ended events (1-hour rule)
  const timeMax = new Date(nu + dage * 86_400_000).toISOString();
  const fejl: string[] = [];
  const konfigureret = Object.keys(ider) as KalKilde[];

  const lister = await Promise.all(
    konfigureret.map(async (kilde) => {
      const params = new URLSearchParams({
        key: apiKey,
        singleEvents: 'true',
        orderBy: 'startTime',
        timeMin,
        timeMax,
        maxResults: '250',
        timeZone: 'Europe/Copenhagen',
        fields: 'items(id,status,summary,location,start,end)',
      });
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(ider[kilde]!)}/events?${params}`;
      try {
        const res = await fetchFn(url, { headers: { accept: 'application/json' } });
        if (!res.ok) {
          const besked = ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? '';
          throw new Error(`HTTP ${res.status}${besked ? ` – ${besked}` : ''}`);
        }
        const data = (await res.json()) as { items?: GoogleItem[] };
        return (data.items ?? []).map((i) => fraGoogle(i, kilde)).filter((e): e is KalEvent => !!e);
      } catch (e) {
        fejl.push(`${kilde}: ${(e as Error).message}`);
        return [];
      }
    }),
  );

  const events = lister.flat().sort((a, b) => a.start.localeCompare(b.start) || a.titel.localeCompare(b.titel));
  return { genereret: new Date(nu).toISOString(), konfigureret, events, fejl };
}
