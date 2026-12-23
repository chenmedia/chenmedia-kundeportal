# Chen Media Kundepriser

Digitale kundeprislister for eventfoto. Kunden får en hemmelig lenke (`/k/<token>`), ser pakker og priser, og sender en forespørsel. Administrator (Chen Media) styrer alt under `/admin`. Se `README.md` for oppsett, miljøvariabler og drift.

## Struktur og regler

- `src/app/` sider, ruter og server actions. Skal være tynne. **Ikke importer `@/server/db` eller `@prisma/client` her**, det stoppes av lint.
- `src/components/` React-komponenter. Kundesiden (`CustomerPage`) brukes også i admin-forhåndsvisning og versjonsvisning.
- `src/server/` all forretningslogikk og all databasetilgang:
  - `queries.ts` lesemodeller for admin (sider henter data herfra)
  - `customers.ts`, `inquiries.ts` skriving og regler (publisering, innsending, tilgang)
  - `help-requests.ts` hjelpeskjemaet på forsiden og 404-siden (henvendelser, varsel til teamet, aldri e-post til avsender)
  - `customer-access.ts` kort kundelenke med tilgangskode (kode, informasjonskapsel, forsøksgrenser)
  - `email.ts`, `storage.ts`, `media.ts`, `supabase-auth.ts` adaptere mot eksterne tjenester
  - `log.ts` feillogging uten personopplysninger. Bruk `logError` i alle serverfeil-stier
- `src/lib/` ren logikk uten databasetilgang: `content.ts` (innholdsmodell og publiseringskrav), `format.ts` (priser og datoer), `inquiry.ts` (skjema og statuser).
- `prisma/migrations/` skjemaendringer. Endringer må kjøres mot Supabase (dev først, så produksjon) før koden som trenger dem slås sammen.

## Domeneregler som ikke skal brytes

- Priser lagres i øre. Datoer i UTC, vist i Europe/Oslo.
- Publiserte versjoner er uforanderlige. Forespørsler lagrer et øyeblikksbilde av pris og innhold.
- Pris og kunde hentes alltid fra publisert innhold på serveren, aldri fra skjemaet.
- Kundelenken lagres som SHA-256-hash (pluss kryptert kopi for «Kopier lenke»). Logg aldri tokens, komplette lenker, passord eller skjemadata.
- Ugyldig, deaktivert og upublisert lenke skal gi identisk nøytral 404.
- Kunder logger aldri inn. Bare administratorer (Supabase Auth i drift, godkjenningsliste i `AdminUser`).
- En kunde kan i tillegg ha kort lenke (`/<slug>`) med felles tilgangskode (`src/server/customer-access.ts`). Da krever
  både den korte og den lange lenken koden, og ingenting om kunden (navn, pakker, priser) skal ut før koden er tastet.
  Koden lagres som HMAC (pluss kryptert kopi for admin). Logg den aldri. Ukjent, deaktivert og upublisert adresse gir
  samme nøytrale 404 som ellers.

## Kommandoer

```bash
npm run typecheck && npm run lint && npm test   # tester krever Postgres (se README)
CHROMIUM_PATH=... npx playwright test           # E2E
npm run build
```

Tester nullstiller databasene `*_test` og `*_e2e` og nekter å røre andre.

## Arbeidsflyt

`main` er produksjon (`booking.chenmedia.no`), `dev` er testmiljøet (`dev.booking.chenmedia.no`, egen Supabase-database).
Jobb på egen branch og åpne PR mot `dev`, ikke `main`. La CI gå grønt, slå sammen til `dev` og sjekk endringen på
dev-adressen. Deretter åpnes PR fra `dev` til `main`. Migrasjoner kjøres mot dev-databasen før sammenslåing til `dev`,
og mot produksjon før sammenslåing til `main`. Se «Arbeidsflyt» i `README.md`. UI-tekst og kommentarer er på norsk
bokmål, kode og identifikatorer på engelsk (unntatt domenebegreper og rutenavn).
