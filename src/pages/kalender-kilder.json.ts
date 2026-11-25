/**
 * Written at build: which calendar model the site uses and the calendars' IDs, for the live
 * function in worker/index.ts. Contains calendar IDs only (the calendars are public anyway),
 * never the private part of an iCal address.
 */
import type { APIRoute } from 'astro';
import { kalenderIder } from '../lib/kalender';
import { getSettings } from '../lib/site';

export const GET: APIRoute = async () => {
  const env = { ...process.env, ...import.meta.env };
  const model = (await getSettings()).kalender.model;
  return new Response(JSON.stringify({ model, kalendre: kalenderIder(env, model) }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
