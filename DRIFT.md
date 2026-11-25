# Driftshåndbog – katolsk-vestsj.dk

Denne håndbog er til den, der overtager ansvaret for hjemmesiden. Første del kræver ingen teknisk viden. Sidste del ("For en udvikler") er til en, der skal ændre i selve hjemmesiden.

Felter markeret **[udfyldes]** skal udfyldes af sognet.

---

## 1. Sådan hænger det sammen

- **Hjemmesiden er en samling filer** (tekster, billeder, PDF'er) i et arkiv hos **GitHub**.
- Hver gang noget gemmes, bygger **Cloudflare** hjemmesiden på ny og lægger den ud. Det tager ca. 2 minutter.
- Redaktørerne retter indholdet i redigeringsværktøjet på **https://katolsk-vestsj.dk/admin** (Sveltia CMS). Hver gang de gemmer, opdateres hjemmesiden.
  Indtil domænet er flyttet til den nye hjemmeside, er adressen **https://katolsk-vestsj.master-3ce.workers.dev/admin**.
- **Kalenderen** hentes fra Google Kalender. Ændringer i Google ses på hjemmesiden efter **ca. et kvarter**, og en begivenhed forsvinder automatisk **1 time efter, at den er slut**.
- **Der er intet, der skal opdateres eller vedligeholdes, for at hjemmesiden bliver ved med at virke.** Der er ingen server og ingen database. Rører ingen ved den i et par år, kører den stadig.
- GitHub og Cloudflare bruges på deres gratis planer. Kun domænet koster penge.

## 2. Konti og adgang

| Hvad | Hvor | Ejer / administratorer | Bemærkning |
|---|---|---|---|
| **Arkivet med hjemmesiden** | GitHub-organisationen **katolsk-vestsj**, arkivet `katolsk-vestsj` (privat) | [udfyldes] – mindst **2 ejere** (Owner) | Redaktører er medlemmer med skriveadgang |
| **Login-app til redigeringsværktøjet** | GitHub-app `sveltia-cms-auth-for-katolsk`, ejet af organisationen | følger organisationen | Skal være installeret på arkivet med *Contents: Read and write* |
| **Hosting** | Cloudflare-konto (delt) med to "Workers": `katolsk-vestsj` (hjemmesiden) og `sveltia-cms-auth` (login) | [udfyldes] | Kontoen er allerede delt med flere administratorer |
| **Kalendre** | Google Kalender – én pr. kirke *eller* én fælles (se afsnit 3) | [udfyldes] | Kalendrene skal være **offentlige** |
| **Google-nøgle til kalenderen** | Google Cloud-projekt med "Google Calendar API" og en API-nøgle | [udfyldes] | Gratis. Nøglen ligger i Cloudflare som hemmeligheden `GOOGLE_API_KEY` |
| **Domæne** `katolsk-vestsj.dk` | one.com | [udfyldes] | Husk fornyelse/betaling |
| **Webmaster-e-mail** | master@katolsk-vestsj.dk | [udfyldes] | Vises i hjemmesidens bund |

## 3. Redigering – det vigtigste for redaktører

- **Log ind** på `/admin` med din GitHub-konto. Første gang skal du godkende login-appen.
- **Gem hver side, før du går videre til en anden.** Ændringer følger ikke med, når du skifter side.
- **Hver gang du gemmer, opdateres hjemmesiden** ca. 2 minutter senere. Vent til gemningen er bekræftet, før du lukker.
- **Billeder** gøres automatisk mindre ved upload. Brug helst billeder på mindst 1200 px på den lange led.
- **PDF'er** gøres *ikke* mindre automatisk. Hold dem helst under 5 MB. En skannet PDF kan let fylde 20 MB – gem den som "web" eller "skærm" fra skanneren eller fra Word.
- **Referater** forsvinder automatisk fra hjemmesiden, når de er mere end 4 år gamle (regnet fra mødedatoen). De kan derefter slettes fra listen.
- **Kalenderen** rettes i Google Kalender, ikke på hjemmesiden. Ændringer ses på hjemmesiden efter ca. et kvarter.
  Sognet kan vælge mellem to måder (*Indstillinger → Kalendervisning → Kalendermodel*):
  - **Tre kirkekalendre:** hver kirke har sin egen Google-kalender. En fælles begivenhed (fx en retrætedag for alle tre menigheder) lægges i hver deltagende kirkes kalender med samme titel og tidspunkt – forsiden viser den kun én gang.
  - **Én fælles kalender:** alle begivenheder i én kalender. Skriv kirkens navn i titlen eller som sted (Vor Frue/Slagelse, Skt. Elisabeth/Holbæk, Skt. Mariæ/Kalundborg). Står der intet kirkenavn, vises begivenheden for alle tre kirker.
  Skiftes model, skal den valgte kalender være lagt ind i Cloudflare (afsnit 5).

Hvad findes hvor i redigeringsværktøjet:

| Sektion | Indhold |
|---|---|
| Kirker | Messetider, adresse, menighedsråd, MobilePay/bank, kirkens historie |
| Aktiviteter / Kirkelige handlinger / Vores tro | De fælles sider |
| Forsiden | Meddelelsesboksen (vises kun, når der står tekst, og kontakten er slået til) |
| Billedgallerier | Billeder pr. kirke med år og begivenhed |
| Referater / Sogneblade | PDF'er pr. kirke, og "Andre filer" under sognebladene |
| Indstillinger | Sognepræstens kontaktoplysninger, kirkeskat-tekst m.m. |

## 4. Ny redaktør – eller en der stopper

**Ny redaktør:**
1. Personen opretter en gratis konto på github.com.
2. En ejer af organisationen inviterer personen: *github.com/katolsk-vestsj → People → Invite member*. Giv personen skriveadgang (**Write**) til arkivet `katolsk-vestsj` – nemmest via et team, fx "Redaktører", som har Write-adgang.
3. Personen accepterer invitationen (e-mail fra GitHub) og logger ind på `/admin`.

**En der stopper:** fjern personen under *People* i organisationen.

## 5. Når noget går galt

| Symptom | Sandsynlig årsag | Hvad gør man |
|---|---|---|
| **Hjemmesiden opdateres ikke** efter at have gemt | Cloudflares bygning fejlede eller kører ikke | Cloudflare → Workers → `katolsk-vestsj` → *Deployments/Builds* → se den nyeste bygnings log. Fejlede den, så prøv *Retry build*. Er arkivet ikke forbundet (*Settings → Build → Git repository*), så forbind det igen til `katolsk-vestsj/katolsk-vestsj`. |
| **Kalenderen er tom** ("Ingen begivenheder") | Google svarede ikke, eller kalendrene er ikke offentlige | Tjek at kalendrene er offentlige. *Retry build* i Cloudflare – i loggen viser linjen `[kalender] …` model, kalendre og antal begivenheder. |
| **Kalenderen opdateres ikke af sig selv** (kun når nogen gemmer) | Google-nøglen mangler eller virker ikke | Cloudflare → `katolsk-vestsj` → *Settings → Variables and Secrets*: hemmeligheden `GOOGLE_API_KEY` skal findes. Åbn `/api/kalender` i browseren: et svar med `"GOOGLE_API_KEY mangler"` eller en fejl fra Google viser årsagen. |
| **"Kalenderen er ikke sat op endnu"** | Byggevariablerne `KALENDER_…` mangler for den valgte kalendermodel | Cloudflare → `katolsk-vestsj` → *Settings → Build → Variables and secrets*. Tre kirkekalendre: `KALENDER_SLAGELSE`, `KALENDER_HOLBAEK`, `KALENDER_KALUNDBORG`. Én fælles kalender: `KALENDER_FAELLES`. Værdien er kalenderens adresse (embed-adresse, iCal-adresse eller kalender-ID). |
| **"Du har ikke adgang til repositoriet"** i redigeringsværktøjet | Personen er ikke medlem med skriveadgang, eller login-appen er ikke installeret på arkivet | Tjek personens medlemskab (afsnit 4) og at appen er installeret: *github.com/organizations/katolsk-vestsj/settings/installations*. Log ud og ind igen i redigeringsværktøjet. |
| **Login fejler** ("incorrect client credentials" el.lign.) | Login-appens hemmelige nøgle passer ikke med Cloudflare-workeren | Lav en ny *Client secret* i login-appen (GitHub) og læg den i workeren `sveltia-cms-auth` som `GITHUB_CLIENT_SECRET` (type *Secret*). |
| **Redigeringsværktøjet starter ikke** | Sjældent. Værktøjet ligger på hjemmesiden selv | Prøv en anden browser. Virker hjemmesiden i øvrigt, så se bygningsloggen. |

Redigeringsværktøjet ligger på hjemmesiden selv og afhænger ikke af andre tjenester. Enkelte bekvemmeligheder hentes dog udefra (unpkg.com/jsdelivr.net): billedformat-konvertering ved upload, dansk datovælger, PDF-forhåndsvisning og skrifttyper. Er de nede, virker værktøjet stadig – man kan logge ind, rette og gemme. Det kan så ske, at et billede ikke bliver gjort mindre ved upload; `npm run billeder -- --ret` kan rette det bagefter (se afsnit 8).

## 6. Det må man ikke

- **Slette organisationen eller arkivet** på GitHub. Alt indhold og al historik ligger der.
- **Afbryde Cloudflares forbindelse** til arkivet uden først at notere byggeindstillingerne: build command `npm run build`, deploy command `npx wrangler deploy`, og byggevariablerne `KALENDER_SLAGELSE`, `KALENDER_HOLBAEK`, `KALENDER_KALUNDBORG` (og evt. `KALENDER_FAELLES`). Hemmeligheden `GOOGLE_API_KEY` ligger under *Variables and Secrets* og er ikke en byggevariabel.
- **Lave en ny hemmelig nøgle** i login-appen uden at lægge den ind i workeren `sveltia-cms-auth` – ellers kan ingen logge ind.
- **Gøre Google-kalendrene private** – så bliver kalenderen på hjemmesiden tom.
- **Slette Google Cloud-projektet eller API-nøglen** – så holder kalenderen op med at opdatere sig selv (den viser stadig det, der var med ved sidste bygning).

## 7. Tjekliste – så sognet ikke afhænger af én person

- [x] Cloudflare-kontoen er delt med flere administratorer.
- [ ] Mindst **2 ejere** af GitHub-organisationen. Når de tre redaktører tilføjes, så gør mindst én af dem til **Owner**.
- [ ] Sognet ejer **Google-kalendrene** (og mindst to personer kan redigere dem).
- [ ] Sognet ejer **domænet** hos one.com, og betalingen er ikke knyttet til én privatperson.
- [ ] Felterne **[udfyldes]** i denne håndbog er udfyldt.

---

## 8. For en udvikler

- **Teknik:** Astro (statisk) + Sveltia CMS. Indhold i `src/content/` (Markdown/YAML), filer i `public/`. Projektets detaljer og beslutninger står i `CLAUDE.md`.
- **Kom i gang:**
  ```bash
  npm ci
  cp .env.example .env        # udfyld kalendrenes adresser
  npm run dev                 # udviklingsserver
  npm run forhaandsvisning    # byg + vis som på den rigtige side (inkl. byggetrin)
  ```
- **Kalender:** bygningen læser kalendrene som iCal (`src/lib/kalender.ts`); live-opdateringen sker i `worker/index.ts` (`/api/kalender`) via Google Calendar API (`src/lib/kalender-api.ts`). Model, 1-timesreglen og fordelingen på kirker ligger ét sted: `src/lib/kalender-vis.ts`.
- **Byggetrin** (i `astro.config.mjs`): kopierer Sveltia CMS til `/admin/sveltia/`, laver manglende miniaturebilleder, fjerner referater ældre end 4 år, og får fil-links til at åbne i ny fane.
- **Billeder:** `npm run billeder` giver en fuld rapport over opløsning og laver miniaturer. `-- --ret` gør for store billeder mindre.
- **Opdatere redigeringsværktøjet:** `npm install -E @sveltia/cms@<version>`, byg og test login, commit.
- **Opdatere Astro:** `npm install -E astro@<version>` (kræver en tilstrækkelig ny Node – se `CLAUDE.md`).
- **Deploy:** sker automatisk ved hvert push til `main` (Cloudflare Workers Builds, konfiguration i `wrangler.jsonc`).
