# Chen Media Kundepriser (beta)

Digitale kundeprislister for eventfoto. Chen Media setter opp én fast lenke per kunde med
forhåndsavtalte pakker, tillegg og vilkår. Kunden ser prisene og sender en strukturert forespørsel
fra samme side. Erstatter PDF-en og den løse e-postprosessen.

Status: **beta / første fungerende utkast. Ikke produksjonsklar** (se «Før drift»).

## Teknologi og versjoner

Next.js 15.5 (App Router) · React 19 · TypeScript 5.9 · Tailwind CSS 4 · Prisma 6.19 + Postgres (Supabase) ·
Zod 3 · Vitest 3 · Playwright 1.63 · Node 22. Versjonene er låst (`package.json` + `package-lock.json`).

Design følger *Chen Media Brandguideline V1*: Chen Svart `#111111`, Chen Krem `#FBF8D0`, hvit, én
aksent (terrakotta `#C25A2E`, bare på knapper, understreker og statusprikker). Helvetica (versaler)
til titler, Open Sans til brødtekst, Merriweather til ingress, Space Mono til etiketter. Fontene
(unntatt Helvetica, som er systemfont) hentes lokalt via `@fontsource`, ingen Google-kall.
Logo og krusedull (`public/brand/`) er klippet ut av brandguiden som PNG. **Bytt gjerne med
originale vektorfiler.**

## Kom i gang (lokalt)

Trenger en Postgres-database. Har du Docker: `docker run -d -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16`
og `createdb -h localhost -p 5433 -U postgres kundepriser_dev` (og tilsvarende `kundepriser_test`, `kundepriser_e2e`
for testene). Annen Postgres går også: sett `DATABASE_URL` / `DIRECT_URL` i `.env`.

```bash
npm install
cp .env.example .env        # sett ADMIN_PASSWORD (min. 12 tegn) og gjerne APP_SECRET
npm run db:setup            # kjører migrasjoner og seeder OBOS (+ administrator)
npm run dev                 # http://localhost:3000
```

- **Administrasjon:** http://localhost:3000/admin (logg inn med `ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- **Kundeside (OBOS):** åpne OBOS i administrasjonen og bruk **Kopier lenke**. Lenken er
  `/k/<hemmelig token>`. Tokenet skrives aldri til terminal eller logg.
- **Opprette/oppdatere administrator senere:** `npm run admin:create` (spør etter e-post/passord).
- **Seed** kan kjøres flere ganger uten duplikater. OBOS-innholdet er de eksakte tallene fra
  spesifikasjonen (Lite 6 000 kr, Medium 10 000 kr, Stort fra 16 000 kr, tillegg og praktisk info).
  To tydelig merkede eksempelforespørsler (`example.com`) legges inn når `SEED_DEMO_INQUIRIES=1`.
- **Bilder på kundesiden:** ett eventbilde øverst, et galleri (inntil 6 bilder, oppsettet følger antall) mellom pakker og tillegg, og valgfritt ett bilde per pakke. Alt settes i administrasjonen under «Bilder» og «Pakker». Bildene beskjæres for å fylle rutene; hvert bilde kan få et fokuspunkt (klikk på det viktigste i bildet) som holdes synlig, og uten fokuspunkt beskjæres det fra litt over midten. Innholdet er JSON, så ingen databasemigrering trengs.
- **Pakker på kundesiden:** faste pakker står side om side (opptil fire på én rad) og deler rader, slik at pris, beskrivelse, innhold og knapp står på linje. Pakker merket som skreddersydd vises som en bred flate under.
- **Utskrift / PDF:** kundesiden har en egen A4-stil (`@media print` i `globals.css`) som følger nettsiden: kremfarget side, hvite avrundede kort, pakkene side om side, svart «Praktisk»-flate og svart bunnfelt. Knapper, dialog, galleri og pakkebilder skjules (heltebildet beholdes), og standardinnholdet holder seg til én side. Bakgrunnsfarger skrives ut selv om «Bakgrunnsgrafikk» er av. Utskrift fra admin-forhåndsvisning og arkiv skjuler admin-skallet. Filnavnet blir «Chen Media - Prisliste <kunde> - <avtale>.pdf» (sidetittelen byttes bare mens utskriftsdialogen er åpen). Tips: slå av «Topptekster og bunntekster» i utskriftsdialogen, ellers skriver nettleseren lenken (med token) i bunnen av PDF-en.
- **Bilder lokalt** lagres på disk i `STORAGE_DIR`. Med `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`
  satt brukes Supabase Storage i stedet (samme kode som i drift).

## Administrasjon (utvalg)

- **Forespørsler:** søk (arrangement, kontaktperson, e-post, referanse, kunde), filter på status/kunde/feilet e-post, «Vis flere» (100 om gangen) og CSV-eksport av alle treff (`/admin/foresporsler/eksport`, semikolon + UTF-8 for norsk Excel, celler som starter med `= + - @` får apostrof mot formelinjeksjon). Statuser: Ny, Under oppfølging, Avklart, Booket, Tapt, Avsluttet.
- **Utkast:** lagring avvises hvis noen andre har lagret i mellomtiden (annen fane eller administrator). Du kan da laste siden på nytt eller velge «Lagre og overskriv».
- **Versjoner:** «Gjenopprett som utkast» kopierer en gammel versjon inn i utkastet. Publiserte versjoner endres aldri.

## Miljøvariabler

| Variabel | Formål |
|---|---|
| `DATABASE_URL` | Postgres. I drift: Supabase **pooler**-adressen (port 6543) med `?pgbouncer=true&connection_limit=1`. |
| `DIRECT_URL` | Direkte Postgres-adresse (port 5432). Brukes til migrasjoner. |
| `APP_SECRET` | Krypterer kundelenker som lagres for «Kopier lenke». **Påkrevd i produksjon** (min. 16 tegn). Byttes den, kan gamle lenker ikke vises (generer ny lenke). |
| `APP_URL` | Offentlig adresse, brukes til å bygge kundelenker. Mangler den på Vercel i produksjon, brukes prosjektets produksjonsadresse (`VERCEL_PROJECT_PRODUCTION_URL`). |
| `CRON_SECRET` | Minst 16 tegn. Vercel sender den som `Authorization: Bearer …` til `/api/cron/*`. Uten den avvises alle cron-kall, og feilede e-poster prøves ikke på nytt automatisk. Marker som *Sensitive*. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Bildelagring i Supabase Storage (privat bucket, standard `kundeportal-media`). Service-nøkkelen brukes bare på serveren og må aldri eksponeres i nettleseren. |
| `SUPABASE_PUBLISHABLE_KEY` (eller `SUPABASE_ANON_KEY`) | Offentlig nøkkel som trengs for administratorinnlogging via Supabase Auth. Mangler den, faller innloggingen tilbake til lokal passord-hash. |
| `INQUIRY_RETENTION_MONTHS`, `EMAIL_BODY_RETENTION_DAYS` | Oppbevaringsfrister, se «Personvern og oppbevaring». Tomt = ingen automatisk sletting. |
| `STORAGE_DIR` | Kun lokal utvikling uten Supabase. Virker ikke på Vercel. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Brukes av seed / `admin:create`. Ingen hardkodet passord finnes. |
| `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM` | Aktiverer ekte e-post via Resend. Tomt = lokal utboks. |
| `HUBSPOT_*` | Overføring av forespørsler til HubSpot, se «HubSpot». Tomt = av. |
| `EMAIL_REPLY_TO` | Adressen kunden svarer til: Reply-To på kvitteringen og adressen i teksten. Trengs når `EMAIL_FROM` ikke har innboks (f.eks. `noreply@booking.chenmedia.no`). Tomt = varseladressen. |
| `NOTIFY_EMAIL` | Mottaker av varsel om nye forespørsler (faller ellers tilbake til kontakt-e-posten på kundesiden). |
| `SEED_DEMO_INQUIRIES` | `1` legger inn to eksempelforespørsler ved seed. |

## Vercel + Supabase

Vercel har ingen varig disk, derfor brukes Supabase for data (Postgres) og bilder (Storage). Appen
er klargjort (`vercel.json`, region `cdg1` (Paris) nær Supabase-prosjektet i eu-west-3), men **ikke deployet**.

1. **Supabase:** bruk et aktivt prosjekt. Kjør migrasjonene mot **DIRECT_URL**:
   `DATABASE_URL=<direct> DIRECT_URL=<direct> npm run db:migrate`. Kjør deretter
   `supabase/setup-storage.sql` i SQL Editor (oppretter den private bucketen).
   Migrasjonen slår på Row Level Security uten policies på alle tabeller, slik at Supabase' åpne
   Data API ikke kan lese kundedata, tokens eller passordhasher med anon-nøkkelen.
   *Tips:* deler prosjektet database med andre apper, bruk et eget skjema (`?schema=kundepriser`).
2. **Vercel → Environment Variables (Production):** Med Supabase-integrasjonen koblet til prosjektet
   dekkes databasen og bildelagringen automatisk: appen bruker `POSTGRES_PRISMA_URL`/`POSTGRES_URL`
   hvis `DATABASE_URL` mangler, og `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` leveres av integrasjonen.
   Det du selv må sette er `APP_SECRET` (Sensitive) og `APP_URL`. For migrasjoner lokalt bruker du
   `POSTGRES_URL_NON_POOLING` som `DIRECT_URL`. Full liste: `DATABASE_URL` (pooler), `DIRECT_URL`, `APP_SECRET`,
   `APP_URL` (den offentlige adressen), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SUPABASE_STORAGE_BUCKET`, `NOTIFY_EMAIL`. Marker nøkler og passord som *Sensitive*.
3. **Vercel → Settings → Deployment Protection:** slå av *Vercel Authentication* for produksjon.
   Ellers møter kundene en Vercel-innlogging i stedet for prislisten. Kundelenken (16 byte tilfeldig
   token) er tilgangsbeskyttelsen. Innhold beskyttes av `noindex` og `no-store`.
4. **Administratorer og innlogging:** I drift (når `SUPABASE_URL` og en publisert/anon-nøkkel finnes) sjekkes
   passordet hos **Supabase Auth**. Hvem som er administrator bestemmes av tabellen `AdminUser`
   (godkjenningsliste): en Supabase-bruker uten rad der får ingen tilgang. Legg til en administrator ved å
   opprette brukeren i Supabase (Authentication → Users) og kjøre
   `DATABASE_URL=<direct> DIRECT_URL=<direct> ADMIN_EMAIL=... npm run admin:create` (eller sette inn raden i
   `AdminUser`). **Slå av offentlig registrering** i Supabase (Authentication → Sign In / Providers → «Allow new
   users to sign up»). Passordendring og tilbakestilling gjøres i Supabase-dashbordet. Appen har ingen egen
   glemt-passord-side, og Supabase' innebygde e-post er begrenset til testing.
   Uten Supabase-oppsett (lokal utvikling) brukes passordhash i `AdminUser` som før.
   Seed (`npm run db:seed`) legger inn OBOS. Kjør den bare hvis du vil ha demo-kunden i produksjon.
5. Koble GitHub-repoet til Vercel-prosjektet og deploy.

Bilder lastes opp direkte fra nettleseren til Supabase Storage med en kortlevd signert URL (Vercel
tillater bare ca. 4,5 MB gjennom en funksjon). Serveren validerer filformatet etterpå og sletter ugyldige
filer. Kunder får bildet via en tilgangskontrollert rute som videresender til en signert URL på 60 sekunder.

## Slik fungerer det

- **Utkast og publisering:** redigering skjer i et utkast som aldri vises på kundelenken. «Publiser»
  lager en uforanderlig versjon og gjør den aktiv i én transaksjon. Samme lenke, ny versjon, historikk
  bevares (`/admin/kunder/[id]/versjoner`).
- **Forespørsler** lagrer et øyeblikksbilde av kundenavn, pakke, pris og vilkår slik kunden så dem,
  og hvilken versjon siden var. Priser og kunde hentes alltid fra publisert innhold på serveren.
- **Foreldet side:** hvis en ny versjon publiseres mens kunden fyller ut skjemaet, avvises innsendingen
  (409), siden hentes på nytt, teksten beholdes i minnet, og kunden må bekrefte gjennomgang.
- **Doble innsendinger:** hver innsending har en engangsnøkkel (unik i databasen). Forespørsel og
  begge e-postjobber lagres i én atomisk skriving.
- **Varsling i nettsiden (midlertidig):** så lenge e-postleverandør ikke er koblet på, får innlogget
  administrator en teller i menyen («Forespørsler 2»), en melding nederst til høyre når en ny forespørsel
  kommer inn (kontrolleres hvert 15. sekund og ved fokus), og antallet i fanetittelen. Dette fungerer bare
  mens administrasjonen er åpen i en nettleser. Nye forespørsler vises også øverst på kundeoversikten.
- **E-post:** utskiftbar leverandøradapter (`src/server/email.ts`, Resend støttes). Uten leverandør
  havner e-postene i **E-postutboksen** (`/admin/utboks`, kun innlogget), merket
  «Lokal forhåndsvisning – ikke sendt». Feilede utsendinger kan prøves på nytt fra forespørselen, og en
  daglig cron (`/api/cron/email-retry`, se `vercel.json`) prøver feilede jobber på nytt (opptil fem forsøk
  i tre døgn). Hver utsending har tidsavbrudd (8 s) og idempotensnøkkel mot Resend, og en jobb tas atomisk
  slik at samme e-post ikke sendes to ganger. Antall feilede e-poster vises som rødt merke i menyen.
  Kundens adresse er *Reply-To*, aldri avsender. Kvittering til kunden sendes maks tre ganger i døgnet per
  adresse (teamet varsles uansett), slik at skjemaet ikke kan brukes til å sende tekst til vilkårlige adresser.
- **Tilgang:** tokens er 16 tilfeldige byte (128 bit, 22 tegn), lagres som SHA-256-hash (pluss kryptert kopi til
  «Kopier lenke»). Ugyldig, deaktivert og upublisert lenke gir samme nøytrale 404-side. Bilder serveres
  bare via tilgangskontrollerte ruter, og en kundelenke får bare bilder fra egen publiserte versjon.
  Admin bruker HttpOnly-sesjonscookie (SameSite=Lax, Secure i produksjon), scrypt-hashet passord,
  begrensning av innloggingsforsøk og skjemainnsending, honeypot-felt, `Referrer-Policy: no-referrer`,
  `Cache-Control: private, no-store` og `noindex`. Ingen analyse eller sporing.
- **Kort lenke med tilgangskode (valgfritt per kunde):** under «Kort lenke med kode» i admin kan kunden få en adresse
  som er lett å huske (`/kundenavn`) og en kode på åtte tegn. Lenken alene viser bare kodefeltet, uten kundenavn,
  pakker eller priser, så den er trygg å videresende. Koden tastes én gang og huskes i nettleseren i 90 dager
  (HttpOnly-informasjonskapsel, signert og bundet til kunden og gjeldende kode). «Lag ny tilfeldig kode» stenger alle som brukte
  den gamle. Du kan også velge en egen kode (6–24 bokstaver og tall, for eksempel `SOMMERFEST-2027`); den er lettere
  å huske, men bare så sterk som ordet du velger. Når kort lenke er på, sender den lange lenken videre dit, og bilder og skjema krever også koden.
  Gjetting stoppes av 8 forsøk per IP per 15 minutter og 200 per kunde per time. Koden er felles for kunden: vi vet
  ikke hvem som ser siden, og en som får både lenke og kode, kommer inn.
- **Vern mot spam og masseutsending:** en forespørsel utløser e-post og en deal i HubSpot, så innsending har flere tak:
  10 forsøk per IP og lenke per 10 minutter, 20 nye forespørsler per kundelenke i døgnet (uavhengig av IP), 3 kvitteringer
  per mottakeradresse og 100 kvitteringer totalt i døgnet. Samme henvendelse kan ikke sendes to ganger: er alt likt en
  forespørsel kunden allerede har sendt, avvises den, og skjemaet ber om en endring. Når et tak slår inn, logges `inquiry.limit` (uten personopplysninger).

## Tester og kontroller

```bash
npm run typecheck   # tsc
npm run lint        # eslint
npm test            # Vitest (Postgres *_test-database): tilgangskontroll, versjoner, prisøyeblikk,
                    # doble innsendinger, e-post, bildevalidering og lagringsadapter
npm run build       # produksjonsbygg
# E2E (Playwright). Bruker databasen *_e2e og port 3100:
CHROMIUM_PATH=/sti/til/chromium npx playwright test   # utelat CHROMIUM_PATH hvis `npx playwright install chromium` er kjørt
```

## HubSpot

Skjemaet på kundesiden er portalens eget (ikke et HubSpot-skjema), fordi portalen kjenner kunden, låser prisen kunden
så og beskytter mot utdaterte versjoner. Etter innsending overføres forespørselen server-til-server til HubSpot:

1. Kontakten finnes på e-post, ellers opprettes den. Eksisterende kontakter endres aldri.
2. Selskapet finnes på kundenavn (oldest first), ellers opprettes det. ID-en bufres på kunden.
3. Det opprettes en deal i «Sales Pipeline» på steget «PRESENTATION - OPPORTUNITY IDENTIFIED», koblet til kontakten (på
   e-post) og selskapet, med:
   - navn `SELSKAP // ARRANGEMENT - EVENTPHOTO - DD/MM/ÅÅÅÅ` (EVENTFILM hvis pakken nevner film/video, «dato ikke avklart» uten dato)
   - closedate = siste dag i inneværende måned (norsk tid)
   - beløp = pakkeprisen. Ved «fra»-pris er det minstebeløpet, og det merkes i egenskapen «Kundeportal: pristype»
     («Fra-pris (minstebeløp, ikke endelig)») og i beskrivelsen. «Usikker / annet behov» gir ingen verdi.
   - deal type «Existing Business» hvis selskapet har minst én vunnet deal i HubSpot fra før, ellers «New Business»
   - prioritet beregnes automatisk (`src/lib/crm.ts`, terskler øverst i filen) og begrunnes i beskrivelsen. Poeng for
     budsjett (≥ 30 000 kr: +2, ≥ 10 000 kr: +1, lavere: −1, ukjent: 0) og for kunden (≥ 3 vunne deals eller LTV ≥ 100 000 kr: +2,
     minst én vunnet deal: +1). Sum ≥ 3 = høy, ≤ −1 = lav, ellers middels. LTV er samlet beløp på selskapets vunne deals
     (leser inntil 100) og regnes ut fra HubSpot ved hver forespørsel, så det følger med når du markerer deals som vunnet
   - pakke, avtaleversjon, dato, sted og lenke tilbake til admin
4. Er `HUBSPOT_OWNER_ID` satt, eier den personen dealen og får en oppgave. HubSpot varsler da etter egne
   varslingsinnstillinger (sjekk *Innstillinger → Varsler* for deal- og oppgavetildeling). Teamvarselet på e-post
   sendes da ikke fra portalen; kvitteringen til kunden sendes som før.

Status flyttes manuelt i HubSpot. Feil lagres per forespørsel (`CrmSync`), vises i admin (merke, banner,
«Synk på nytt») og prøves på nytt av `/api/cron/crm-sync` (daglig, maks fem forsøk i sju døgn). Kunden merker aldri feil.

**Oppsett**

1. Opprett en app med **statisk autentisering** på HubSpots utviklerplattform (private apper/«legacy apps» er utdatert og
   kan ikke lenger opprettes). Med HubSpot CLI: `hs project create` og velg app, sett `auth.type` til `static` og
   `auth.distribution` til `private` i `app-hsmeta.json` (fjern `redirectUrls`), legg inn scopes under, kjør
   `hs project upload` og installer appen på kontoen. Tilgangstokenet står i appens innstillinger i HubSpot
   (`hs project open`, velg appen, fanen *Auth*). Se
   [HubSpots veiledning](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/overview).
   Scopes (statisk autentisering støtter bare påkrevde scopes): `crm.objects.contacts.read/write`,
   `crm.objects.companies.read/write`, `crm.objects.deals.read/write`, `crm.objects.owners.read` og
   `crm.schemas.deals.read/write` (egenskaper). Oppgaver opprettes med kontakt-/dealscopene. Gir oppgaveopprettelse 403
   («failed» med feilkode `http_403` i admin), legg til scope for oppgaver/engasjementer. Rettighetene er ikke testet mot den faktiske kontoen.
2. Kjør `HUBSPOT_ACCESS_TOKEN=... npm run hubspot:setup` (eller legg token i `.env`). Skriptet oppretter dealegenskapene
   (trygt å kjøre flere ganger) og sjekker at pipelinen og steget finnes.
3. Sett `HUBSPOT_ACCESS_TOKEN` (Sensitive), `HUBSPOT_OWNER_ID` og `HUBSPOT_PORTAL_ID` i Vercel og redeploy. Integrasjonen er
   på så snart tokenet er satt. Pipeline og steg er som standard `default` og `appointmentscheduled`; andre pipelines
   velges med `HUBSPOT_PIPELINE_ID` og `HUBSPOT_STAGE_NEW`.
4. Migrasjon `0005_crm_sync` må være kjørt mot Supabase først.

**Varsel ved feil.** Feiler overføringen, sender portalen teamvarselet på e-post i stedet (én gang per forespørsel,
til `NOTIFY_EMAIL` eller kontaktadressen på kundesiden), med feilkoden. Forespørselen blir da aldri liggende uvarslet.

**Personvern.** Personopplysninger sendes bare til kontakten i HubSpot; dealbeskrivelsen inneholder ikke kontaktdata.
Kontakter meldes ikke på markedsføring. Personvernteksten på kundesiden er tatt ut inntil videre (den nevnte HubSpot
og oppbevaringsfristen). Automatisk oppbevaringsfrist gjelder bare portalen: det som er overført til HubSpot følges opp og
slettes der. «Slett alt fra en e-postadresse» arkiverer dealene i HubSpot først (og avbryter hvis det feiler), og kan
valgfritt slette kontakten permanent (GDPR-sletting). Å slette én enkelt forespørsel i admin rører ikke HubSpot.

## Besøksstatistikk

Kundesidene teller besøk med [Vercel Web Analytics](https://vercel.com/docs/analytics) (uten informasjonskapsler, så
det trengs ikke samtykkebanner). Slå det på under *Analytics* i Vercel-prosjektet og redeploy. Lokalt sendes ingenting.

Hva som sendes: aldri kundelenken (tokenet er en tilgangsnøkkel). Adressen byttes med et sidenavn per kunde,
`/kunde/<kort adresse>` (eller en adresse laget av kundenavnet), og `/kunde/<kort adresse>/kode` for siden som ber om
tilgangskoden. Forsiden er `/`. Når en forespørsel sendes, registreres hendelsen `foresporsel-sendt` uten data
(egne hendelser krever Vercel Pro). Admin og forhåndsvisning spores ikke. Vaskingen skjer i `src/lib/analytics.ts`
(`redactEvent`), og alt som sendes går gjennom den.

## Personvern og oppbevaring

Forespørsler inneholder kontaktperson, e-post, telefon og fritekst, og e-postjobbene gjentar de samme opplysningene.
Appen sletter ingenting av seg selv før fristene er bestemt:

| Variabel | Virkning |
|---|---|
| `INQUIRY_RETENTION_MONTHS` | Avsluttede forespørsler (status «Avsluttet») slettes når de ikke er endret på så mange måneder (1 til 120). Tomt = beholdes. |
| `EMAIL_BODY_RETENTION_DAYS` | Innholdet i sendte e-poster tømmes (og kundens adresse fjernes fra kvitteringen) etter så mange dager. Tomt = beholdes. |
| `CRON_SECRET` | Kreves for at den daglige opprydningen (`/api/cron/retention`, kl. 03:30 UTC, se `vercel.json`) skal kjøre. |

Under **Forespørsler** i admin finnes «Slett alt fra en e-postadresse» (innsyn/sletting på forespørsel). Kontaktpersonen
du selv har lagt inn på en kunde (`Customer.contact*`) slettes ikke automatisk, og kunder kan ikke slettes, bare deaktiveres.

## Kjente begrensninger (beta)

- Én administratorrolle, ingen passordtilbakestilling (bruk `npm run admin:create`).
- Opplastede filer fjernes ikke fra lagringen når de ikke lenger brukes.
- **Supabase Storage-integrasjonen er testet mot mockede svar, ikke mot et levende prosjekt.**
  Prøv bildeopplasting i et forhåndsvisningsmiljø før kunder får lenker.
- Testene nullstiller databasene `*_test` og `*_e2e` og nekter å røre andre databaser.
- Rate limiting bruker `x-forwarded-for`, som bare er pålitelig bak en proxy du kontrollerer.
- E-post er bare testet mot mockede svar. **Ekte levering via Resend er ikke verifisert.**
- Gjenoppretting av en gammel versjon legger den inn som utkast («Gjenopprett som utkast» i versjonshistorikken), den setter ikke versjonen aktiv. Det finnes ingen revisjonslogg over hvem som publiserte eller endret hva.
- Logoen er raster (PNG) hentet fra brandguiden. Helvetica faller tilbake til Arial/Liberation Sans
  på maskiner uten Helvetica.

## Før drift

Dette må avklares og verifiseres før kunder får lenker:

1. **Faktisk e-postlevering** (avsenderdomene med SPF/DKIM, `RESEND_API_KEY`, test mot ekte innboks).
   Inntil videre gir appen varsling i nettsiden (teller, melding og fanetittel) for administrator.
2. **Supabase og Vercel satt opp** som beskrevet over, inkludert avskrudd Vercel Authentication og
   verifisert bildeopplasting mot ekte Storage.
3. **Sikkerhetskopi:** sjekk Supabase-planens backup/PITR for databasen. Storage-filer sikkerhetskopieres ikke automatisk.
4. Ønsket tilgangsnivå: kundelenken er en delbar nøkkel. Alle med lenken ser prisene.
5. **Slettefrist:** bestem hvor lenge forespørsler skal lagres, og sett `INQUIRY_RETENTION_MONTHS` (og gjerne
   `EMAIL_BODY_RETENTION_DAYS`) samt `CRON_SECRET`. Uten dem slettes ingenting automatisk (se «Personvern og oppbevaring»).
   Gå også gjennom personverntekstens ordlyd.

## Arbeidsflyt

Endringer går via dev før de når kundene:

```
egen branch  →  PR mot dev  →  dev.booking.chenmedia.no (sjekk)  →  PR dev → main  →  booking.chenmedia.no
```

- `main` er produksjon (`booking.chenmedia.no`). Vercel publiserer bare herfra.
- `dev` er testmiljøet. Alt som slås sammen til `dev` rulles ut automatisk på `dev.booking.chenmedia.no`.
  Nye endringer lages på en egen branch og slås sammen til `dev` via pull request. Når det er sjekket på
  dev, åpnes en PR fra `dev` til `main`.
- Andre branches får bare en forhåndsvisnings-URL uten database (sjekker at bygget går, ikke at siden virker).
- Databaseendringer (nye filer i `prisma/migrations/`) kjøres mot dev-databasen før de slås sammen til `dev`, og
  mot produksjon før `dev` slås sammen til `main`.

### Dev-miljøet

- **Database og bilder:** eget Supabase-prosjekt, `supabase-chenmedia-kundeportal-dev` (samme region som drift).
  Det deler ingen data med produksjon, og starter tomt: lag testkunder i admin.
  Appen kobler til med en egen databaserolle (`kundeportal_app`), ikke `postgres`.
- **Innstillinger:** satt i Vercel som *Preview*-variabler knyttet til branchen `dev` (`DATABASE_URL`, `DIRECT_URL`,
  `APP_SECRET`, `APP_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). Egen `APP_SECRET`
  gjør at lenker og tilgangskoder fra dev ikke virker i produksjon, og omvendt.
- **Ingen utsending:** HubSpot og e-post er ikke satt opp i dev. Forespørsler lagres, og e-postene vises bare i admin
  (lokal utboks). Ingenting sendes til kunder eller havner i HubSpot.
- **Innlogging:** som i drift, via Supabase Auth i dev-prosjektet, og e-posten må stå i `AdminUser` i dev-databasen.
- **Pause:** på gratisplanen settes et Supabase-prosjekt på pause etter en uke uten bruk. Start det igjen i
  Supabase-dashbordet hvis dev-siden ikke svarer.
- **Cron-jobber** kjører bare i produksjon.
