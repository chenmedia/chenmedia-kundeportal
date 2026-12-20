-- Hjelpeskjema på forsiden og 404-siden: kunder som ikke finner kundesiden sin kan be om ny lenke.
-- Henvendelsene lagres her og varsles på e-post via de samme e-postjobbene som forespørsler.
CREATE TABLE IF NOT EXISTS "HelpRequest" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "company" TEXT,
    "message" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'new',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HelpRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "HelpRequest_status_createdAt_idx" ON "HelpRequest"("status", "createdAt");

-- En e-postjobb hører nå til enten en forespørsel eller en henvendelse.
ALTER TABLE "EmailJob" ALTER COLUMN "inquiryId" DROP NOT NULL;
ALTER TABLE "EmailJob" ADD COLUMN IF NOT EXISTS "helpRequestId" TEXT;
CREATE INDEX IF NOT EXISTS "EmailJob_helpRequestId_idx" ON "EmailJob"("helpRequestId");
DO $$ BEGIN
  ALTER TABLE "EmailJob" ADD CONSTRAINT "EmailJob_helpRequestId_fkey"
    FOREIGN KEY ("helpRequestId") REFERENCES "HelpRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
