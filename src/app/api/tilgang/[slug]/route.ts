import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAccessCode } from "@/server/customer-access";
import { clientIp } from "@/server/rate-limit";
import { sameOrigin } from "@/server/admin-auth";
import { logError } from "@/server/log";

export const dynamic = "force-dynamic";

const body = z.object({ code: z.string().max(40) });

/** Tar imot tilgangskoden for en kort kundelenke og setter informasjonskapselen som husker den. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!sameOrigin(req.headers)) return NextResponse.json({ ok: false, error: "origin" }, { status: 403 });
  const raw = await req.text();
  if (raw.length > 1000) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  let parsed;
  try { parsed = body.safeParse(JSON.parse(raw)); } catch { return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  if (!parsed.success) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  try {
    const r = await verifyAccessCode(slug, parsed.data.code, clientIp(req.headers));
    if (!r.ok) {
      const status = r.error === "unavailable" ? 404 : r.error === "rate" ? 429 : 401;
      return NextResponse.json({ ok: false, error: r.error }, { status });
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(r.cookie.name, r.cookie.value, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: r.cookie.maxAge,
    });
    return res;
  } catch (e) {
    logError("access.verify", e);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
