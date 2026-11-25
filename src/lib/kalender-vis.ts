/**
 * Calendar model, filtering and rendering. No dependencies, so the same code runs at build
 * time, in the Worker (/api/kalender) and in the browser (bundled into the page script).
 */
export type KalKilde = 'faelles' | 'slagelse' | 'holbaek' | 'kalundborg';

/**
 * How the parish keeps its calendars (Indstillinger → Kalender → model):
 *  - "kirker":  one Google calendar per church; the front page merges them.
 *  - "faelles": one shared Google calendar; each event's church is found from its title/location.
 */
export type KalenderModel = 'kirker' | 'faelles';

export const KIRKER: KalKilde[] = ['slagelse', 'holbaek', 'kalundborg'];

/** An event is shown until 1 hour after it has ended. */
export const UDLOEB_MS = 60 * 60 * 1000;

export interface KalEvent {
  id: string;
  /** the calendar it came from; after normaliser(): its church, or 'faelles' for shared events */
  kilde: KalKilde;
  titel: string;
  /** ISO timestamp, or YYYY-MM-DD for all-day events */
  start: string;
  slut: string;
  heldag: boolean;
  sted?: string;
  aflyst?: boolean;
  /** set by normaliser(): the church(es) the event belongs to */
  kirker?: KalKilde[];
}

export interface KalSvar {
  genereret: string;
  konfigureret: KalKilde[];
  events: KalEvent[];
  fejl: string[];
}

export interface KildeInfo { navn: string; farve: string }

/** Church names to look for in an event's title (first) or location, for the one-calendar model. */
const REGLER: [KalKilde, RegExp][] = [
  ['slagelse', /vor frue|slagelse/i],
  ['holbaek', /elisabeth|holbæk|holbaek/i],
  ['kalundborg', /mariæ|mariae|kalundborg/i],
];
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9æøå]+/g, ' ').trim();

/** Church(es) named in a text; empty when none. */
const kirkerI = (tekst = '') => REGLER.filter(([, re]) => re.test(tekst)).map(([k]) => k);

/**
 * Turn raw calendar events into events that know their church(es) (`kirker`).
 *  - model "kirker": the three church calendars; an event in several of them with the same
 *    start and title (e.g. a shared retreat day) becomes one shared event.
 *  - model "faelles": events from the shared calendar; the church is taken from the title,
 *    else from the location. No church found = shared by all three.
 * Shared events get kilde 'faelles' (gold colour).
 */
export function normaliser(events: KalEvent[], model: KalenderModel): KalEvent[] {
  if (model === 'faelles') {
    return events
      .filter((e) => e.kilde === 'faelles')
      .map((e) => {
        const fundet = kirkerI(e.titel);
        const kirker = fundet.length ? fundet : kirkerI(e.sted);
        return kirker.length === 1
          ? { ...e, kilde: kirker[0], kirker }
          : { ...e, kilde: 'faelles' as KalKilde, kirker: kirker.length ? kirker : [...KIRKER] };
      });
  }
  const grupper = new Map<string, KalEvent[]>();
  for (const e of events) {
    if (!KIRKER.includes(e.kilde)) continue;
    const k = `${e.start}|${norm(e.titel)}`;
    grupper.set(k, [...(grupper.get(k) ?? []), e]);
  }
  return [...grupper.values()].map((g) => {
    if (g.length === 1) return { ...g[0], kirker: [g[0].kilde] };
    const kirker = KIRKER.filter((k) => g.some((e) => e.kilde === k));
    return {
      ...g[0],
      id: `faelles:${g[0].id}`,
      kilde: 'faelles' as KalKilde,
      kirker,
      aflyst: g.every((e) => e.aflyst) || undefined,
      sted: undefined,
    };
  });
}

/** Events for one church page (incl. shared events); without a church = all (front page). */
export const tilSide = (events: KalEvent[], kirke?: KalKilde) =>
  kirke ? events.filter((e) => e.kirker?.includes(kirke)) : events;

/** Events still current (until UDLOEB_MS after they end) and starting within `dage` days. */
export function filtrer(events: KalEvent[], dage: number, nu = Date.now()) {
  const graense = nu + dage * 86_400_000;
  return events
    .filter((e) => Date.parse(e.slut) + UDLOEB_MS > nu && Date.parse(e.start) < graense)
    .sort((a, b) => a.start.localeCompare(b.start) || a.titel.localeCompare(b.titel));
}

const TZ = 'Europe/Copenhagen';
const dagNoegle = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const dagNavnUTC = new Intl.DateTimeFormat('da-DK', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const klok = new Intl.DateTimeFormat('da-DK', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const stort = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const tid = (iso: string) => klok.format(new Date(iso)).replace('.', ':');

// All-day events carry a plain date; format it at noon UTC so no timezone shifts the day.
/** Day key (YYYY-MM-DD in Copenhagen time) for grouping. */
const noegle = (e: KalEvent) => (e.heldag ? e.start : dagNoegle.format(new Date(e.start)));

/**
 * @param visKirke show the church name on every event (front page). Shared events always
 * show their churches ("Alle kirker" when all three).
 */
export function renderListe(events: KalEvent[], info: Record<string, KildeInfo>, visKirke: boolean): string {
  if (events.length === 0) return '<p class="kal-tom">Ingen begivenheder i den kommende periode.</p>';

  const dage = new Map<string, KalEvent[]>();
  for (const e of events) {
    const k = noegle(e);
    dage.set(k, [...(dage.get(k) ?? []), e]);
  }

  let html = '<ol class="kal-liste">';
  for (const [dag, liste] of dage) {
    const overskrift = stort(dagNavnUTC.format(new Date(`${dag}T12:00:00Z`)));
    html += `<li class="kal-dag"><h3 class="kal-dato">${esc(overskrift)}</h3><ul>`;
    for (const e of liste) {
      const i = info[e.kilde] ?? { navn: '', farve: '#1B2B44' };
      const klokken = e.heldag ? 'Hele dagen' : tid(e.start);
      const delt = (e.kirker?.length ?? 0) > 1;
      const navn = delt
        ? e.kirker!.length === KIRKER.length ? 'Alle kirker' : e.kirker!.map((k) => info[k]?.navn ?? k).join(', ')
        : i.navn;
      const meta = [visKirke || delt ? navn : '', e.sted ?? ''].filter(Boolean).map(esc).join(' · ');
      html +=
        `<li class="kal-ev${e.aflyst ? ' aflyst' : ''}" style="--c:${esc(i.farve)}">` +
        `<span class="kal-tid">${klokken}</span>` +
        `<span class="kal-txt"><strong>${esc(e.titel)}</strong>${e.aflyst ? ' <span class="kal-aflyst">Aflyst</span>' : ''}` +
        (meta ? `<span class="kal-meta">${meta}</span>` : '') +
        `</span></li>`;
    }
    html += '</ul></li>';
  }
  return html + '</ol>';
}
