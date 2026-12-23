import { db } from "./db";
import { allow } from "./rate-limit";
import { notifyAddress, processJob, replyAddress } from "./email";
import { logError } from "./log";
import type { HelpRequestInput } from "@/lib/help-request";

/**
 * Henvendelser fra hjelpeskjemaet (forsiden og 404-siden). Skjemaet er åpent for alle, så det har tak både per IP og
 * totalt. Det sendes aldri e-post til adressen som er tastet inn (ellers kunne skjemaet brukes til å sende e-post til
 * hvem som helst), bare et varsel til Chen Media med Reply-To satt til avsenderen.
 */
const IP_HOURLY_LIMIT = 5;
const GLOBAL_DAILY_LIMIT = 50;

export type HelpSubmitResult = { ok: true; id: string } | { ok: false; code: "RATE" | "LIMIT" };

/** Emnefelt på én linje uten kontrolltegn (innsendt tekst skal aldri kunne bryte opp e-posthodet). */
function oneLine(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim();
}

export function helpNotification(r: { name: string; email: string; company: string | null; message: string }, recipient: string) {
  const who = r.company ? `${r.name} (${r.company})` : r.name;
  return {
    type: "help_notification",
    recipient,
    replyTo: r.email,
    subject: oneLine(`Finner ikke kundesiden: ${who}`),
    body: [
      `${who} finner ikke kundesiden sin og ber om hjelp. Svar på denne e-posten for å svare direkte, og send gjerne ny lenke.`,
      "",
      `Navn: ${r.name}`,
      `E-post: ${r.email}`,
      r.company ? `Bedrift eller arrangement: ${r.company}` : null,
      "",
      "Melding:",
      r.message || "(ingen melding)",
    ].filter((l): l is string => l !== null).join("\n"),
  };
}

export async function submitHelpRequest(input: HelpRequestInput, ip: string): Promise<HelpSubmitResult> {
  if (!(await allow(`help:${ip}`, IP_HOURLY_LIMIT, 3600))) return { ok: false, code: "RATE" };
  if (!(await allow("help:global", GLOBAL_DAILY_LIMIT, 24 * 3600))) {
    logError("help.limit", new Error("global_daily_limit"));
    return { ok: false, code: "LIMIT" };
  }
  const data = { name: input.name, email: input.email, company: input.company || null, message: input.message };
  const recipient = notifyAddress(replyAddress(""));
  const req = await db.helpRequest.create({
    data: {
      ...data,
      ...(recipient ? { emailJobs: { create: [helpNotification(data, recipient)] } } : {}),
    },
    include: { emailJobs: { select: { id: true } } },
  });
  // Henvendelsen er lagret og vises i admin uansett. Feiler e-posten, tar daglig sveip den.
  for (const j of req.emailJobs) await processJob(j.id).catch((e) => logError("help.email", e, { jobId: j.id }));
  return { ok: true, id: req.id };
}

export async function setHelpRequestStatus(id: string, status: string) {
  await db.helpRequest.update({ where: { id }, data: { status } });
}

/** E-postjobbene slettes med (cascade). */
export async function deleteHelpRequest(id: string) {
  await db.helpRequest.delete({ where: { id } });
}

/** Innsynskrav/sletting: alle henvendelser fra en adresse. */
export async function deleteHelpRequestsByEmail(email: string): Promise<number> {
  return (await db.helpRequest.deleteMany({ where: { email: { equals: email.trim(), mode: "insensitive" } } })).count;
}
