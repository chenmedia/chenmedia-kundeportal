import { NextResponse, after } from "next/server";
import { z } from "zod";
import { inquiryInputSchema } from "@/lib/inquiry";
import { submitInquiry } from "@/server/inquiries";
import { allow, clientIp } from "@/server/rate-limit";
import { sameOrigin } from "@/server/admin-auth";
import { sha256 } from "@/server/crypto";
import { resolvePublished } from "@/server/customers";
import { codeGateOpen } from "@/server/customer-access";
import { logError } from "@/server/log";
import { processCrmSync } from "@/server/hubspot";

export const dynamic = "force-dynamic";

const envelope = z.object({
  idempotencyKey: z.string().min(16).max(100),
  versionId: z.string().min(1).max(100),
  website: z.string().max(500).default(""),
});

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!sameOrigin(req.headers)) return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });

  const raw = await req.text();
  if (raw.length > 30_000) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }

  // Ukjent, deaktivert eller upublisert lenke gir samme 404 som siden, og skriver ingenting i rate-limit-tabellen
  // (ellers kunne tilfeldige tokens fylle den).
  // Det samme gjelder en kunde med tilgangskode når koden ikke er tastet i denne nettleseren.
  const pub = await resolvePublished(token);
  if (!pub || !codeGateOpen(pub, req.headers.get("cookie"))) return NextResponse.json({ ok: false, error: "unavailable" }, { status: 404 });

  const ip = clientIp(req.headers);
  if (!(await allow(`inq:${ip}:${sha256(token).slice(0, 16)}`, 10, 10 * 60))) {
    return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });
  }

  const env = envelope.safeParse(body);
  if (!env.success) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });

  // Honeypot: late som om det gikk bra, men lagre ingenting.
  if (env.data.website.trim() !== "") {
    return NextResponse.json({ ok: true, receipt: { reference: "CM-000000", packageName: "", eventName: "", eventDate: null } });
  }

  const parsed = inquiryInputSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) {
      const k = String(i.path[0] ?? "form");
      if (!fieldErrors[k]) fieldErrors[k] = i.message;
    }
    return NextResponse.json({ ok: false, error: "validation", fieldErrors }, { status: 422 });
  }

  try {
    const r = await submitInquiry({ token, versionId: env.data.versionId, idempotencyKey: env.data.idempotencyKey, input: parsed.data });
    if (r.ok) {
      // Overføringen til HubSpot skjer etter at svaret er sendt, så kunden aldri venter på (eller merker feil i) HubSpot.
      // Feiler den, tar daglig sveip og «Synk på nytt» i admin den.
      if (!r.duplicate) after(() => processCrmSync(r.inquiryId).catch((e) => logError("crm.after", e)));
      const { reference, packageName, eventName, eventDate } = r;
      return NextResponse.json({ ok: true, receipt: { reference, packageName, eventName, eventDate } });
    }
    if (r.code === "DUPLICATE") return NextResponse.json({ ok: false, error: "duplicate", reference: r.reference }, { status: 409 });
    if (r.code === "LIMIT") return NextResponse.json({ ok: false, error: "limit" }, { status: 429 });
    if (r.code === "UNAVAILABLE") return NextResponse.json({ ok: false, error: "unavailable" }, { status: 404 });
    return NextResponse.json({ ok: false, error: r.code.toLowerCase() }, { status: 409 });
  } catch (e) {
    logError("inquiry.submit", e);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
