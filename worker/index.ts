/**
 * Cloudflare Worker for katolsk-vestsj.dk.
 * Only /api/* reaches this code (run_worker_first in wrangler.jsonc); everything else is
 * served straight from the static files in dist/ and does not count as a Worker request.
 *
 * GET /api/kalender → current calendar events via Google's Calendar API, cached 15 minutes.
 * Needs the secret GOOGLE_API_KEY (Cloudflare → Worker → Settings → Variables and Secrets).
 * Which calendars to read (model + calendar IDs) comes from /kalender-kilder.json, written by the build.
 */
import { hentViaApi } from '../src/lib/kalender-api';
import type { KalenderModel, KalKilde } from '../src/lib/kalender-vis';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GOOGLE_API_KEY?: string;
}
interface Ctx { waitUntil(p: Promise<unknown>): void }

const CACHE_SEKUNDER = 900; // 15 minutes

const svar = (data: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache },
  });

async function kalender(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  if (!env.GOOGLE_API_KEY) return svar({ fejl: ['GOOGLE_API_KEY mangler'] }, 503, 'no-store');

  // Edge cache (works on the custom domain; on *.workers.dev it is a no-op).
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  const noegle = new Request(new URL('/api/kalender', request.url).toString());
  const gemt = await cache?.match(noegle);
  if (gemt) return gemt;

  const kfg = await env.ASSETS.fetch(new Request(new URL('/kalender-kilder.json', request.url)));
  if (!kfg.ok) return svar({ fejl: ['kalender-kilder.json mangler'] }, 500, 'no-store');
  const { model, kalendre } = (await kfg.json()) as { model: KalenderModel; kalendre: Partial<Record<KalKilde, string>> };

  const data = await hentViaApi({ ider: kalendre, apiKey: env.GOOGLE_API_KEY });
  const altFejlede = data.konfigureret.length === 0 || data.fejl.length === data.konfigureret.length;
  if (data.fejl.length) console.error('kalender:', data.fejl.join(' | '));

  const res = svar(
    { ...data, model },
    altFejlede ? 502 : 200,
    altFejlede ? 'no-store' : `public, max-age=300, s-maxage=${CACHE_SEKUNDER}`,
  );
  if (!altFejlede && cache) ctx.waitUntil(cache.put(noegle, res.clone()));
  return res;
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/kalender') return kalender(request, env, ctx);
    if (pathname.startsWith('/api/')) return svar({ fejl: ['ukendt adresse'] }, 404, 'no-store');
    return env.ASSETS.fetch(request);
  },
};
