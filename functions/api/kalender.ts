/**
 * Cloudflare Pages Function: GET /api/kalender
 * Fetches the four Google calendars server-side (visitors never contact Google),
 * caches the result at the edge for 15 minutes and returns JSON.
 *
 * Environment variables (Pages → Settings → Variables and Secrets, as *secrets*):
 *   KALENDER_FAELLES, KALENDER_SLAGELSE, KALENDER_HOLBAEK, KALENDER_KALUNDBORG
 * Each is the calendar's "Secret address in iCal format" from Google Calendar settings.
 */
import { hentKalender } from '../../src/lib/kalender';

const CACHE_SEKUNDER = 900;

interface Ctx {
  request: Request;
  env: Record<string, unknown>;
  waitUntil(p: Promise<unknown>): void;
}

export async function onRequestGet({ request, env, waitUntil }: Ctx): Promise<Response> {
  // caches.default exists on Cloudflare (no-op on *.pages.dev, active on the custom domain)
  const cache = (globalThis as any).caches?.default as Cache | undefined;
  const key = new Request(new URL('/api/kalender', request.url).toString());

  const hit = await cache?.match(key);
  if (hit) return hit;

  const svar = await hentKalender(env, { dage: 120 });
  const altFejlede = svar.konfigureret.length > 0 && svar.fejl.length === svar.konfigureret.length;
  if (svar.fejl.length) console.error('Kalender-fejl:', svar.fejl);

  const res = new Response(JSON.stringify({ ...svar, fejl: svar.fejl.length }), {
    status: altFejlede ? 502 : 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      // browsers: 5 min, Cloudflare edge: 15 min
      'cache-control': `public, max-age=300, s-maxage=${CACHE_SEKUNDER}`,
    },
  });
  if (!altFejlede && cache) waitUntil(cache.put(key, res.clone()));
  return res;
}
