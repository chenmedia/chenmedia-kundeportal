import { NextResponse } from "next/server";
import { currentAdmin } from "@/server/admin-auth";
import { failedEmailCount, newHelpRequestCount, newInquirySnapshot } from "@/server/queries";

export const dynamic = "force-dynamic";

/** Midlertidig varsling i nettsiden: antall nye forespørsler og de nyeste, og nye henvendelser fra hjelpeskjemaet. */
export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const [snapshot, failedEmails, newHelp] = await Promise.all([newInquirySnapshot(), failedEmailCount(), newHelpRequestCount()]);
  return NextResponse.json({ ok: true, failedEmails, newHelp, ...snapshot });
}
