# Katolsk Vestsjælland – nyt website (handoff)

Replacement for https://katolsk-vestsj.dk/ (currently One.com website builder).
Three Catholic churches, one shared parish priest. Site language: Danish.

## Decisions made so far
- **Stack:** Astro (static output) + **Sveltia CMS** (Git-based, `/admin`) for non-technical editors.
  WordPress was considered and rejected (plugin/security maintenance).
- **Hosting:** Cloudflare Pages (or Netlify) building from GitHub; the domain stays at one.com (DNS only).
  Plain static upload to one.com via SFTP is the fallback, but Sveltia's GitHub login works best with Cloudflare/Netlify.
- **Calendar:** start with the Google Calendar agenda iframe (`mode=AGENDA&hl=da&wkst=2&showTitle=0&showPrint=0&showTabs=0&showCalendars=0`),
  later replace with own list fetched from the Google Calendar feed, coloured per church.

## Information architecture
- Church switcher (3 tabs) visible at the top of every page — the core requirement: "easy to click a parish and find what you need".
- Pages:
  - `/` Forside: "Vælg din kirke" (3 cards) → meddelelsesboks (CMS: Forsiden → Meddelelse; hidden when empty or switched off) → præst/kontakt + "Jeg vil gerne …" shortcuts → kalender → kirkeskat → vores tro. Keep it short; no intro filler text (user feedback).
  - `/kirker/[slug]` one template for all three churches: hero, jump links, messetider, find vej (+ **parkering**, shown only if filled), menigheden, menighedsråd, aktiviteter, støt (MobilePay/bank), historie (collapsible), kalender + billeder.
  - `/kirkelige-handlinger` shared (dåb, kommunion, firmelse, skriftemål, konversion, vielse, syges salvelse, begravelse, messe for afdøde, attester).
  - `/aktiviteter` shared, filterable by church.
  - `/sogneblade-og-referater`: newsletters (all) and council minutes (last 4 years) per church.
  - `/vores-tro/links-og-apps` (tro entry, visning: links). No Downloads page (decided 2026-11-24): optional per-church
    `filer` in `src/content/sogneblade/<kirke>.yml` are listed under that church's newsletters, hidden when empty.
  - Still to make: Kirkeskat page (menu still jumps to the front page).

## Design tokens (from the approved mockups in `design/`)
- Fonts: Source Serif 4 (headings), Inter (body).
- Ground `#FBF8F2`, cards `#FFFFFF`, borders `#E6DFD3`, ink `#1E2733`, navy `#1B2B44`, muted `#5B6472`, gold accent text `#8A6420`.
- Church colours: Vor Frue/Slagelse `#2C5A8C`, Skt. Elisabeth/Holbæk `#8E3A4C`, Skt. Mariæ/Kalundborg `#2F6B57`.
- Touch targets ≥ 44px. Mobile: segmented 3-church bar under header, hamburger menu, collapsible sections on church pages, quick actions (Messer / Find vej / Ring).
- `design/*.dc.html` are mockups from a design canvas (they reference a canvas runtime `support.js`, so open them as reference markup, not as working pages).

## Content
- `content-source/` = the user's Obsidian export of the old site (source of truth for text).
- Plan: `src/content/kirker/{slagelse,holbaek,kalundborg}.md` with frontmatter
  (navn, by, adresse, farve, messer[{dag,tid,tekst}], parkering?, mobilepay?, bank?, raad[{rolle,navn,telefon?,email?}]) and the history as body.
  Shared settings (priest contact etc.) in `src/content/indstillinger.yml` (Sveltia file collection).
- Mirror the schema in `src/content.config.ts` (Zod) and `public/admin/config.yml` (Sveltia). Hide `farve`/`by` from editors. `create: false` for churches.

## Open questions / content issues to confirm with the parish
- Which church wants parking info, and the text for it.
- Kalundborg formand spelled both "Hakizimana" and "Hakizamana".
- Kalundborg election date "3. april 202" (year missing).
- No MobilePay number for Skt. Mariæ.
- Kirkeskat text says "for 2014"; gift amounts (200 kr. dåb / 1.000 kr. bryllup / 1.000–1.500 kr. begravelse / 100 kr. messestipendium) may be outdated.
- Undervisning plan labelled 2022/23 but contains 2024 dates.
- Typo "vedtsjællandske" → "vestsjællandske".
- Photos: reuse images from the current site (URLs are in the Obsidian notes).

## Status (2026-11-23)
Built: Astro project with `/`, `/kirker/[slug]`, `/kirkelige-handlinger`, `/aktiviteter` (filter via `?kirke=holbaek`), Sveltia admin at `/admin`.
- Content: `src/content/{kirker,aktiviteter,handlinger}/*.md` + `src/content/indstillinger.yml` (top-level key `site`). Schema in `src/content.config.ts` mirrors `public/admin/config.yml`.
- Church history = markdown body; each `## ` becomes a `<details>` (`historieHtml()` in `src/lib/site.ts`; Astro 7's default Markdown processor has no rehype plugins).
- Sections with `data-mobile-closed` are open on desktop and collapsed on phones (inline script in `Base.astro`; re-synced when the width crosses 760px, e.g. phone rotated). The church page's "Kalender og billeder" is never collapsed.
- Photos downloaded from the old site into `public/billeder/` (drawings cropped of their wooden frame); all WebP since 2026-11-24.
- Fonts self-hosted via @fontsource (no Google Fonts requests).
- Astro pinned to 7.4.1 because local Node is 22.23.1 (7.4.2+ needs >=22.23.4). Upgrade Node, then `npm i -E astro@latest`.
- Open-question TODOs are YAML comments in the content files (`grep -rn TODO src`).

- Calendar (finished 2026-11-25): model chosen in the CMS (`indstillinger.yml → kalender.model`): `kirker` = one Google calendar per
  church (front page merges, shared events once), or `faelles` = one shared calendar, church found from title then location
  (REGLER in kalender-vis.ts; no church = all three). Everything goes through `normaliser()` → events with `kirker[]`; `tilSide()` per page.
  Events disappear 1 hour after they end (`UDLOEB_MS`). Build: .ics parsing (kalender.ts) → HTML + the data embedded per box (+21 days);
  browser re-renders from that data at load and every 5 min (expiry without rebuild). Live: `worker/index.ts` handles only `/api/*`
  (`run_worker_first`), `/api/kalender` = Google Calendar API (kalender-api.ts, needs runtime secret GOOGLE_API_KEY), edge-cached 15 min;
  calendar IDs + model come from `/kalender-kilder.json` written at build (IDs only). iCal parsing in the Worker is impossible on the
  free plan (real feeds: 0.4–1 s CPU vs 10 ms). Without the key the site still works (build data + expiry).
- (older notes) Calendar: 3 Google calendars, one per church. Front page shows all three merged (14 days, colour per church); church page shows its own (30 days).
  Private iCal URLs are secrets in env vars `KALENDER_FAELLES|SLAGELSE|HOLBAEK|KALUNDBORG` (see `.env.example`), needed both at build and by the function.
  `src/lib/kalender.ts` (ical.js parsing, RRULE/EXDATE/RECURRENCE-ID/CANCELLED) is used at build time for a static snapshot and by `functions/api/kalender.ts`
  (Cloudflare Pages Function, edge-cached 15 min). The page script (`Kalender.astro`) refreshes from `/api/kalender`; on failure the snapshot stays.
  `src/lib/kalender-vis.ts` renders the list and has no deps (shared by build + browser).

- Vores tro: `/vores-tro` + `/vores-tro/[slug]` from `src/content/tro/*.md`; frontmatter `visning` = tekst | sektioner (## folds) | trin (### numbered) | links (document lists).
- All 98 files linked from the old site (PDFs, one .docx) are copied to `public/boenner/` and `public/dokumenter/` (big ones recompressed with Ghostscript);
  `content-source/link-mapping.json` maps old URL → new path. Use it when building the remaining pages; never link to katolsk-vestsj.dk/webside|onewebmedia (dies at DNS switch).
- Site is deployed as a Cloudflare *Worker* (katolsk-vestsj.master-3ce.workers.dev), not Pages: `functions/` is ignored there, so /api/kalender needs a wrangler.jsonc + worker entry.

- Branch `kalender`: display per place in `indstillinger.yml → kalender` (forside/slagelse/holbaek/kalundborg = egen | iframe), editable in the CMS.
  iframe = Google agenda embed with church + fælles calendars (ID parsed from the iCal URL by `kalenderId()`, private key never output; calendars must be public).
  egen = build-time list (`hentKalenderEnGang()`, one fetch per build).
  Front page = the three church calendars merged by `flet()` (kalender-vis.ts): an event in several church calendars with the same
  start + title is shown once in the shared gold colour with the churches' names. The old fælles calendar is no longer read
  (KALENDER_FAELLES unused since 2026-11-24). Church page = own calendar only.
  Env values may be iCal address, embed address or bare ID (`icsUrl()`/`kalenderId()`); embed/ID use the public feed. Local preview with live data: put the 4 URLs in `.env`, run `npm run forhaandsvisning`.

- Branch `meddelelser` (from `kalender`): the front page's "Messer i ugen" table is replaced by a CMS announcement box
  (`src/content/forside/meddelelse.md`: `vis` switch + markdown body with pictures). The old section is saved unchanged as
  `src/components/MesserIUgen.astro` (re-enable with `<MesserIUgen />` in index.astro; `ugeTabel()` kept for it).

- Photo galleries (branch `galleri`): all 243 photos from the old site's albums (Vor Frue 222 incl. 2015–2023, Skt. Elisabeth 10, Skt. Mariæ 11)
  in `public/galleri/<kirke>/<år|kirken>/` (WebP, max 1600px, made from the old site's originals) with thumbnails in `…/lille/*.webp`. Lists in `src/content/galleri/<kirke>.yml`
  (billede, aar = year or "kirken", album = event); CMS: Billedgallerier. Church page shows 6 newest + button to `/kirker/<kirke>/galleri`
  (Kirken first, then years newest first, grouped by event; lightbox `Lysboks.astro`).
  Resolution: CMS uploads are scaled to max 1600px WebP in the browser (`media_libraries.default.config.transformations` in admin config).
  The build (integration in astro.config.mjs) only makes *missing* thumbnails (existence check only – CI checkouts have equal mtimes) and warns about low-res new photos (scripts/billeder-lib.mjs).
  `npm run billeder` (scripts/billeder.mjs) is the MANUAL full check: report (LAV <800px / STOR >1600px or >900 KB), thumbnails, `--ret` downsizes.
  The old per-church `billeder` frontmatter is removed.

- Sogneblade og referater: lists in `src/content/{sogneblade,referater}/<kirke>.yml` (CMS: Sogneblade / Referater), PDFs in
  `public/dokumenter/{sogneblade,referater}/<kirke>/`. Migrated from the old site: all 33 newsletters, and only the 46 minutes from the
  last 4 years (60 older ones deliberately not copied). The 4-year rule is in `scripts/referater-lib.mjs` (REFERAT_AAR), used by the page
  and by the build step in astro.config.mjs, which deletes expired/unlisted minutes PDFs from dist (they are not published at all).
  Expiry happens at build time, so a minute disappears at the first build after it turns 4 years old. Dateless Holbæk resumés are dated
  like the meeting listed after them on the old site.

- All PDFs in public/ were resampled once (2026-11-24) to 150 ppi colour/grey, 300 ppi mono (Ghostscript; 47.7 -> 34.9 MB). No script in the repo.
- Main menu label for /sogneblade-og-referater is just "Sogneblade" so the menu fits on one line at 1024px.

- File links (pdf/doc/xls/ppt/odt) get `target="_blank" rel="noopener"` in a build:done step in astro.config.mjs (all pages, incl. CMS markdown; not in `npm run dev`).

- Repo moved to the GitHub organisation `katolsk-vestsj` (2026-11-25): `katolsk-vestsj/katolsk-vestsj` (private, GitHub Free).
  CMS `repo:` points there; Cloudflare's GitHub app is installed on the org.
- CMS login = **Sveltia CMS Additions** (since 2026-12-01; replaced sveltia-cms-auth + its GitHub App): separate Worker
  `sveltia-cms-additions` (repo `katolsk-vestsj/sveltia-cms-additions`, Deploy-button template, Dependabot updates, SQLite Durable Object
  holds the accounts). config.yml: `auth_type: additions` + `base_url`. Editors have password accounts (Administration → Users), no GitHub
  needed; commits go through the GitHub App the setup wizard registered. Needs Sveltia CMS ≥ 0.271 (pinned 5.1.0).

- Sveltia CMS is self-hosted: pinned npm dependency `@sveltia/cms` (exact version), copied by the `sveltia-lokalt` build step to
  `public/admin/sveltia/` (git-ignored, no .map files); `public/admin/index.html` loads `/admin/sveltia/sveltia-cms.js`. Verified to start with
  unpkg/jsdelivr blocked. Sveltia still fetches optional helpers from unpkg (WebP encode, dayjs locale, pdfjs, heic …) and UI fonts from jsdelivr;
  not patched on purpose (would break on every update). Update: `npm install -E @sveltia/cms@<version>`.
- `DRIFT.md` (Danish) = operations manual for whoever takes over: accounts, editing, adding editors, troubleshooting, checklist. Keep it current.

- Domain live on the new site (2026-11-29): registered at one.com, DNS at Cloudflare (dale/emely.ns.cloudflare.com, DNSSEC on, DS matches),
  email MX at Google. Worker custom domain `katolsk-vestsj.dk` + route `*.katolsk-vestsj.dk/*`; `www` = proxied CNAME; workers.dev disabled.
- `public/_redirects` (Workers static assets): old One.com addresses → new pages/files. Generated once from the Wayback Machine list of the
  old site (2014–2024) + content-source/link-mapping.json: 219 fixed + 20 splat rules. Splat rules must NOT overlap (production Cloudflare
  picked `/slagelse/*` over `/slagelse/billedalbum/*` regardless of order); fixed rules win over splats. Covers 190/194 old
  pages and 296/297 old documents; every target verified 200 with `wrangler dev`. Paths are percent-encoded as browsers send them,
  incl. NFD variants (one.com used decomposed å) and the old menu's double-encoded `/aktiviteter%2520%2526%2520undervisning/`.

- 404: `src/pages/404.astro` → dist/404.html, served by Cloudflare via `not_found_handling: "404-page"` (wrangler.jsonc); `noindex` prop on Base (no canonical), not in the sitemap.
- Sitemap via `@astrojs/sitemap` (pages only, no PDFs) + `public/robots.txt` (blocks /admin/). Google Search Console verified with
  `public/google42638153c0de4df9.html` (keep it).

Next: CMS repo access for the GitHub App, remaining pages (Kirkeskat, Links og apps, Downloads, Nyheder, Referater).
