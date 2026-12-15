-- Kort kundelenke (/<slug>) med felles tilgangskode. Alle kolonnene er valgfrie: kunder uten kort lenke bruker den
-- hemmelige lenken som før. Koden lagres som HMAC og som kryptert kopi (for visning i admin), aldri i klartekst.
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "accessCodeHash" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "accessCodeEnc" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Customer_slug_key" ON "Customer"("slug");
