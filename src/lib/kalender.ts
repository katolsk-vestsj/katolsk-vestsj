/**
 * Google Calendar (.ics) → simple event list, at BUILD time (snapshot in the HTML).
 * The live update (/api/kalender in worker/index.ts) uses Google's Calendar API instead,
 * because parsing these feeds takes far more CPU than a free Worker request allows.
 *
 * Calendar addresses come from build variables (Cloudflare → Settings → Build → Variables),
 * never from the repo or the CMS.
 */
import ICAL from 'ical.js';
import { KIRKER, type KalenderModel, type KalEvent, type KalKilde, type KalSvar } from './kalender-vis';

/** Env variable per calendar. Which ones are read depends on the model (see kilderFor). */
export const KILDER: Record<KalKilde, string> = {
  faelles: 'KALENDER_FAELLES',
  slagelse: 'KALENDER_SLAGELSE',
  holbaek: 'KALENDER_HOLBAEK',
  kalundborg: 'KALENDER_KALUNDBORG',
};

/**
 * The env var may hold any of:
 *  - the iCal address  …/calendar/ical/<ID>/(private-…|public)/basic.ics
 *  - the embed address …/calendar/embed?src=<ID>&…
 *  - the bare ID        abc…@group.calendar.google.com
 */
function raaVaerdi(env: Record<string, unknown>, kilde: KalKilde): string {
  const v = env[KILDER[kilde]];
  return typeof v === 'string' ? v.trim().replace(/^["']|["']$/g, '') : '';
}

/** Calendar ID (for the iframe). Never returns the private part of an iCal address. */
export function kalenderId(env: Record<string, unknown>, kilde: KalKilde): string | undefined {
  const v = raaVaerdi(env, kilde);
  if (!v) return undefined;
  const ical = v.match(/\/calendar\/ical\/([^/]+)\//);
  if (ical) return decodeURIComponent(ical[1]);
  if (/\/calendar\/embed\b/.test(v)) {
    try {
      return new URL(v.replace(/^webcal:/, 'https:')).searchParams.get('src') ?? undefined;
    } catch {
      return undefined;
    }
  }
  return /^[^\s/?&]+@[^\s/?&]+$/.test(v) ? v : undefined;
}

/** Address of the .ics feed: the given iCal address, or the public feed for an embed address / ID. */
export function icsUrl(env: Record<string, unknown>, kilde: KalKilde): string | undefined {
  const v = raaVaerdi(env, kilde);
  if (/\/calendar\/ical\//.test(v) || /\.ics(\?|$)/.test(v)) return v.replace(/^webcal:/, 'https:');
  const id = kalenderId(env, kilde);
  return id ? `https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics` : undefined;
}

const MAX_OCCURRENCES = 5000; // safety net for endless RRULEs

/** Parse one .ics file and return the events that overlap [fra, til). */
export function parseIcs(ics: string, kilde: KalKilde, fra: Date, til: Date): KalEvent[] {
  const root = new ICAL.Component(ICAL.parse(ics));
  for (const tz of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);

  const vevents = root.getAllSubcomponents('vevent');
  const masters = new Map<string, ICAL.Component>();
  const exceptions = new Map<string, ICAL.Component[]>();
  for (const v of vevents) {
    const uid = String(v.getFirstPropertyValue('uid') ?? '');
    if (v.hasProperty('recurrence-id')) {
      exceptions.set(uid, [...(exceptions.get(uid) ?? []), v]);
    } else {
      masters.set(uid, v);
    }
  }

  // Margin of a week so occurrences moved into the window (RECURRENCE-ID) are still found.
  const fraT = ICAL.Time.fromJSDate(new Date(fra.getTime() - 7 * 86_400_000), true);
  const tilT = ICAL.Time.fromJSDate(new Date(til.getTime() + 86_400_000), true);
  const out: KalEvent[] = [];
  const push = (item: ICAL.Event, start: ICAL.Time, slut: ICAL.Time) => {
    const heldag = start.isDate;
    const s = heldag ? start.toString() : start.toJSDate().toISOString();
    const e = heldag ? slut.toString() : slut.toJSDate().toISOString();
    const startMs = heldag ? Date.parse(s) : start.toJSDate().getTime();
    const slutMs = heldag ? Date.parse(e) : slut.toJSDate().getTime();
    if (slutMs <= fra.getTime() || startMs >= til.getTime()) return;
    const status = String(item.component.getFirstPropertyValue('status') ?? '').toUpperCase();
    out.push({
      id: `${kilde}:${item.uid}:${s}`,
      kilde,
      titel: item.summary || '(uden titel)',
      start: s,
      slut: e,
      heldag,
      sted: item.location || undefined,
      aflyst: status === 'CANCELLED' || /^aflyst\b/i.test(item.summary ?? '') || undefined,
    });
  };

  for (const [uid, comp] of masters) {
    const event = new ICAL.Event(comp, { exceptions: exceptions.get(uid) ?? [] });
    exceptions.delete(uid);
    if (!event.isRecurring()) {
      push(event, event.startDate, event.endDate);
      continue;
    }
    const it = event.iterator();
    for (let i = 0, next = it.next(); next && i < MAX_OCCURRENCES; i++, next = it.next()) {
      if (next.compare(tilT) > 0) break;
      if (next.compare(fraT) < 0) continue; // cheap skip of past occurrences
      const d = event.getOccurrenceDetails(next);
      push(d.item, d.startDate, d.endDate);
    }
  }
  // Exceptions whose master is missing from the feed: show them as single events.
  for (const list of exceptions.values()) for (const c of list) {
    const ev = new ICAL.Event(c);
    push(ev, ev.startDate, ev.endDate);
  }
  return out;
}

/**
 * Fetch all configured calendars. A failing calendar doesn't break the others;
 * its name ends up in `fejl`.
 */
/** The calendars a model reads: the shared one, or the three church calendars. */
export const kilderFor = (model: KalenderModel): KalKilde[] => (model === 'faelles' ? ['faelles'] : [...KIRKER]);

/** Calendar IDs per source for the model – for the live function. IDs only, never private addresses. */
export function kalenderIder(env: Record<string, unknown>, model: KalenderModel): Partial<Record<KalKilde, string>> {
  const ud: Partial<Record<KalKilde, string>> = {};
  for (const k of kilderFor(model)) {
    const id = kalenderId(env, k);
    if (id) ud[k] = id;
  }
  return ud;
}

export async function hentKalender(
  env: Record<string, unknown>,
  { dage = 90, fetchFn = fetch, kilder = [...KIRKER] }: { dage?: number; fetchFn?: typeof fetch; kilder?: KalKilde[] } = {},
): Promise<KalSvar> {
  const fra = new Date(Date.now() - 6 * 3_600_000); // keep today's events a while after they started
  const til = new Date(Date.now() + dage * 86_400_000);
  const fejl: string[] = [];
  const konfigureret: KalKilde[] = [];

  const lister = await Promise.all(
    kilder.map(async (kilde) => {
      const url = icsUrl(env, kilde);
      if (!url) {
        if (raaVaerdi(env, kilde)) fejl.push(`${kilde}: ukendt format (brug iCal-adresse, embed-adresse eller kalender-ID)`);
        return [];
      }
      konfigureret.push(kilde);
      try {
        const res = await fetchFn(url, { headers: { accept: 'text/calendar' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return parseIcs(await res.text(), kilde, fra, til);
      } catch (e) {
        fejl.push(`${kilde}: ${(e as Error).message}`);
        return [];
      }
    }),
  );

  const events = lister.flat().sort((a, b) => a.start.localeCompare(b.start) || a.titel.localeCompare(b.titel));
  return { genereret: new Date().toISOString(), konfigureret, events, fejl };
}

/** One fetch per build: every calendar on every page shares this result. */
let enGang: Promise<KalSvar> | undefined;
export function hentKalenderEnGang(env: Record<string, unknown>, model: KalenderModel) {
  enGang ??= hentKalender(env, { kilder: kilderFor(model) }).then((svar) => {
    // Diagnostics for the build log: names only, never values.
    const fundet = kilderFor(model).map((k) => KILDER[k]).filter((n) => typeof env[n] === 'string' && (env[n] as string).trim());
    console.log(`[kalender] model: ${model} · variabler fundet: ${fundet.length ? fundet.join(', ') : 'INGEN'} · kalendre læst: ${svar.konfigureret.join(', ') || 'ingen'} · begivenheder: ${svar.events.length}`);
    for (const f of svar.fejl) console.warn(`[kalender] ${f}`);
    return svar;
  });
  return enGang;
}
