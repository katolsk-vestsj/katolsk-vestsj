import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

export const DAGE = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'] as const;
export const KIRKER = ['slagelse', 'holbaek', 'kalundborg'] as const;

const tid = z.string().regex(/^\d{2}:\d{2}$/, 'Skriv tiden som TT:MM, fx 10:00');

/** Keep in sync with public/admin/config.yml */
const kirker = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/kirker' }),
  schema: z.object({
    navn: z.string(), // "Vor Frue Kirke"
    kortnavn: z.string(), // "Vor Frue"
    by: z.string(), // hidden from editors
    farve: z.string(), // hidden from editors
    orden: z.number(), // hidden from editors
    betegnelse: z.string().default('Kirke'), // "Sognekirke"
    adresse: z.string(),
    postnrBy: z.string(),
    beliggenhed: z.string().optional(),
    foto: z.string().optional(),
    messer: z.array(z.object({ dag: z.enum(DAGE), tid, tekst: z.string() })),
    maanedlige: z
      .array(z.object({ hvornaar: z.string(), tid, tekst: z.string(), kort: z.string().optional() }))
      .default([]),
    messeNoter: z.array(z.string()).default([]),
    findVej: z.string().optional(),
    parkering: z.string().optional(),
    menigheden: z.string(),
    mobilepay: z.string().optional(),
    bank: z.object({ navn: z.string(), konto: z.string() }).optional(),
    raadIntro: z.string().optional(),
    raad: z
      .array(
        z.object({
          rolle: z.string(),
          navn: z.string(),
          telefon: z.string().optional(),
          email: z.string().optional(),
        }),
      )
      .default([]),
    facebook: z.string().optional(),
  }),
});

const aktiviteter = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/aktiviteter' }),
  schema: z.object({
    titel: z.string(),
    kirker: z.array(z.enum(KIRKER)).min(1),
    hvornaar: z.string(),
    tekst: z.string(),
    kontakt: z.string().optional(),
    orden: z.number().default(100),
  }),
});

const handlinger = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/handlinger' }),
  schema: z.object({
    titel: z.string(),
    menu: z.string(), // short label for jump links
    noegle: z.string(), // the gold one-liner
    ingress: z.string(),
    merTitel: z.string().optional(), // summary of the collapsible part (body)
    orden: z.number(),
  }),
});

const tro = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/tro' }),
  schema: z.object({
    titel: z.string(),
    kort: z.string(), // one line on the cards
    ingress: z.string(),
    orden: z.number(),
    // tekst = plain article · sektioner = each ## folds · trin = numbered steps (###) · links = lists of documents
    visning: z.enum(['tekst', 'sektioner', 'trin', 'links']).default('tekst'),
  }),
});

/** Photo galleries: one file per church (src/content/galleri/<kirke>.yml). Keep in sync with public/admin/config.yml */
const galleri = defineCollection({
  loader: glob({ pattern: '*.yml', base: './src/content/galleri' }),
  schema: z.object({
    billeder: z
      .array(
        z.object({
          billede: z.string(),
          aar: z.string().regex(/^(\d{4}|kirken)$/, 'Skriv et årstal (fx 2024) eller "kirken"'),
          album: z.string().optional(),
        }),
      )
      .default([]),
  }),
});

/** Minutes of the parish councils, one file per church. Older than 4 years = not shown and not published. */
const referater = defineCollection({
  loader: glob({ pattern: '*.yml', base: './src/content/referater' }),
  schema: z.object({
    referater: z.array(z.object({ titel: z.string(), dato: z.coerce.date(), fil: z.string() })).default([]),
  }),
});

/** Parish newsletters, one file per church. */
const sogneblade = defineCollection({
  loader: glob({ pattern: '*.yml', base: './src/content/sogneblade' }),
  schema: z.object({
    sogneblade: z
      .array(z.object({ titel: z.string(), aar: z.string().regex(/^\d{4}$/, 'Skriv årstallet, fx 2026'), fil: z.string() }))
      .default([]),
    // Optional other files for the church (folders, forms …). Not shown when empty.
    filer: z.array(z.object({ titel: z.string(), fil: z.string() })).default([]),
  }),
});

/** Front page announcement box (one file: meddelelse.md). Hidden when vis is off or the body is empty. */
const forside = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/forside' }),
  schema: z.object({
    vis: z.boolean().default(true),
  }),
});

const indstillinger = defineCollection({
  loader: file('./src/content/indstillinger.yml'),
  schema: z.object({
    praest: z.object({
      navn: z.string(),
      titel: z.string(),
      telefon: z.string(),
      email: z.string(),
      sikkerEmail: z.string().optional(),
      adresse: z.string(),
      traeffes: z.string(),
      foto: z.string().optional(),
    }),
    kalender: z
      .object({
        model: z.enum(['kirker', 'faelles']).default('kirker'),
        forside: z.enum(['egen', 'iframe']).default('egen'),
        slagelse: z.enum(['egen', 'iframe']).default('egen'),
        holbaek: z.enum(['egen', 'iframe']).default('egen'),
        kalundborg: z.enum(['egen', 'iframe']).default('egen'),
      })
      .default({ model: 'kirker', forside: 'egen', slagelse: 'egen', holbaek: 'egen', kalundborg: 'egen' }),
    kirkeskat: z.object({ tekst: z.string(), tilmeldUrl: z.string() }),
    gaver: z.string(),
    webmaster: z.string(),
  }),
});

export const collections = { kirker, aktiviteter, handlinger, tro, forside, galleri, referater, sogneblade, indstillinger };
