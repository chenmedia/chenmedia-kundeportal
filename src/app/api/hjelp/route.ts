import { NextResponse } from "next/server";
import { z } from "zod";
import { helpRequestSchema } from "@/lib/help-request";
import { submitHelpRequest } from "@/server/help-requests";
import { clientIp } from "@/server/rate-limit";
import { sameOrigin } from "@/server/admin-auth";
import { logError } from "@/server/log";

export const dynamic = "force-dynamic";

const envelope = z.object({ website: z.string().max(500).default("") });

/** Hjelpeskjemaet på forsiden og 404-siden. Tar aldri imot adressen kunden prøvde å åpne (den kan inneholde lenken). */
export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  const raw = await req.text();
  if (raw.length > 10_000) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }

  const env = envelope.safeParse(body);
  if (!env.success) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  // Honeypot: late som om det gikk bra, men lagre ingenting.
  if (env.data.website.trim() !== "") return NextResponse.json({ ok: true });

  const parsed = helpRequestSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) {
      const k = String(i.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = i.message;
    }
    return NextResponse.json({ ok: false, error: "validation", fieldErrors }, { status: 422 });
  }

  try {
    const r = await submitHelpRequest(parsed.data, clientIp(req.headers));
    if (!r.ok) return NextResponse.json({ ok: false, error: r.code.toLowerCase() }, { status: 429 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logError("help.submit", e);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
