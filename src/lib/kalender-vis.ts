/**
 * Rendering of the event list. No dependencies, so the same code runs at build
 * time and in the browser (it's bundled into the page script).
 */
export type KalKilde = 'faelles' | 'slagelse' | 'holbaek' | 'kalundborg';

export interface KalEvent {
  id: string;
  kilde: KalKilde;
  titel: string;
  /** ISO timestamp, or YYYY-MM-DD for all-day events */
  start: string;
  slut: string;
  heldag: boolean;
  sted?: string;
  aflyst?: boolean;
  /** set when the same event is in several church calendars (front page) */
  kirker?: KalKilde[];
}

export interface KalSvar {
  genereret: string;
  konfigureret: KalKilde[];
  events: KalEvent[];
  fejl: string[];
}

export interface KildeInfo { navn: string; farve: string }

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

export function filtrer(events: KalEvent[], kilder: KalKilde[], dage: number, nu = Date.now()) {
  const graense = nu + dage * 86_400_000;
  return events.filter((e) => {
    if (!kilder.includes(e.kilde)) return false;
    const start = Date.parse(e.start);
    const slut = Date.parse(e.slut);
    return slut > nu && start < graense;
  });
}

/**
 * @param visKirke show the church name on each event (front page = all calendars)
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
      const navn = e.kirker ? e.kirker.map((k) => info[k]?.navn ?? k).join(', ') : i.navn;
      const meta = [visKirke ? navn : '', e.sted ?? ''].filter(Boolean).map(esc).join(' · ');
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

const KIRKE_ORDEN: KalKilde[] = ['slagelse', 'holbaek', 'kalundborg'];
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9æøå]+/g, ' ').trim();

/**
 * Front page: the three church calendars merged. An event that is in several church
 * calendars with the same start time and title (e.g. a shared retreat day) is shown once,
 * as "faelles" (shared colour) with the churches' names.
 */
export function flet(events: KalEvent[]): KalEvent[] {
  const grupper = new Map<string, KalEvent[]>();
  for (const e of events) {
    if (!KIRKE_ORDEN.includes(e.kilde)) continue;
    const k = `${e.start}|${norm(e.titel)}`;
    grupper.set(k, [...(grupper.get(k) ?? []), e]);
  }
  return [...grupper.values()].map((g) => {
    if (g.length === 1) return g[0];
    const kirker = KIRKE_ORDEN.filter((k) => g.some((e) => e.kilde === k));
    return { ...g[0], id: `faelles:${g[0].id}`, kilde: 'faelles' as KalKilde, kirker, aflyst: g.every((e) => e.aflyst) || undefined, sted: undefined };
  });
}
