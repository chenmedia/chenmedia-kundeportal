import { afterEach, describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { POST as helpRoute } from "@/app/api/hjelp/route";
import { deleteHelpRequestsByEmail, submitHelpRequest } from "@/server/help-requests";
import { runRetention } from "@/server/retention";
import { helpRequestSchema } from "@/lib/help-request";

afterEach(() => { vi.unstubAllEnvs(); });

let n = 0;
const ip = () => `198.51.100.${++n % 250}`;

function post(body: unknown, opts: { origin?: string; ip?: string } = {}) {
  return helpRoute(new Request("http://localhost:3000/api/hjelp", {
    method: "POST",
    headers: {
      origin: opts.origin ?? "http://localhost:3000", host: "localhost:3000",
      "content-type": "application/json", "x-forwarded-for": opts.ip ?? ip(),
    },
    body: JSON.stringify(body),
  }));
}
const valid = (over: Record<string, string> = {}) => ({ name: "Kari Nordmann", email: `kari${++n}@example.com`, company: "OBOS", message: "Finner ikke lenken.", ...over });

describe("hjelpeskjema", () => {
  it("lagrer henvendelsen og varsler teamet med Reply-To til avsenderen, uten e-post til avsenderen", async () => {
    const input = valid();
    const res = await post(input);
    expect(res.status).toBe(200);
    const h = await db.helpRequest.findFirstOrThrow({ where: { email: input.email }, include: { emailJobs: true } });
    expect(h).toMatchObject({ name: "Kari Nordmann", company: "OBOS", status: "new" });
    expect(h.emailJobs).toHaveLength(1);
    expect(h.emailJobs[0]).toMatchObject({ type: "help_notification", recipient: "team@example.com", replyTo: input.email, status: "local_preview" });
    expect(await db.emailJob.count({ where: { recipient: input.email } })).toBe(0);
  });

  it("avviser feil opprinnelse, og ugyldige felt med feltfeil", async () => {
    expect((await post(valid(), { origin: "https://evil.example" })).status).toBe(403);
    const res = await post(valid({ name: "", email: "ikke-epost" }));
    expect(res.status).toBe(422);
    const d = await res.json();
    expect(Object.keys(d.fieldErrors)).toEqual(expect.arrayContaining(["name", "email"]));
  });

  it("honeypot later som det gikk bra, men lagrer ingenting", async () => {
    const input = valid();
    const res = await post({ ...input, website: "http://spam.example" });
    expect(res.status).toBe(200);
    expect(await db.helpRequest.count({ where: { email: input.email } })).toBe(0);
  });

  it("begrenser antall henvendelser per IP", async () => {
    const addr = "192.0.2.77";
    for (let i = 0; i < 5; i++) expect((await post(valid(), { ip: addr })).status).toBe(200);
    expect((await post(valid(), { ip: addr })).status).toBe(429);
  });

  it("har et totalt døgntak uavhengig av IP", async () => {
    for (let i = 0; i < 50; i++) expect((await submitHelpRequest(helpRequestSchema.parse(valid()), `10.0.${i}.1`)).ok).toBe(true);
    expect(await submitHelpRequest(helpRequestSchema.parse(valid()), "10.1.0.1")).toEqual({ ok: false, code: "LIMIT" });
  });

  it("emnefeltet kan ikke brytes opp av innsendt tekst", async () => {
    const r = await submitHelpRequest(helpRequestSchema.parse(valid({ name: "Ola\r\nBcc: x@evil.example" })), ip());
    if (!r.ok) throw new Error("feilet");
    const job = await db.emailJob.findFirstOrThrow({ where: { helpRequestId: r.id } });
    expect(job.subject).not.toMatch(/[\r\n]/);
  });

  it("slettes ved sletting på e-postadresse og etter oppbevaringsfristen når håndtert", async () => {
    const a = valid();
    await submitHelpRequest(helpRequestSchema.parse(a), ip());
    expect(await deleteHelpRequestsByEmail(a.email.toUpperCase())).toBe(1);
    expect(await db.emailJob.count({ where: { replyTo: a.email } })).toBe(0);

    vi.stubEnv("INQUIRY_RETENTION_MONTHS", "12");
    const old = await submitHelpRequest(helpRequestSchema.parse(valid()), ip());
    const oldNew = await submitHelpRequest(helpRequestSchema.parse(valid()), ip());
    if (!old.ok || !oldNew.ok) throw new Error("feilet");
    const longAgo = new Date(Date.now() - 400 * 86_400_000);
    await db.helpRequest.update({ where: { id: old.id }, data: { status: "handled", updatedAt: longAgo } });
    await db.helpRequest.update({ where: { id: oldNew.id }, data: { updatedAt: longAgo } });
    const r = await runRetention();
    expect(r.helpRequestsDeleted).toBeGreaterThanOrEqual(1);
    expect(await db.helpRequest.count({ where: { id: old.id } })).toBe(0);
    expect(await db.helpRequest.count({ where: { id: oldNew.id } })).toBe(1);
  });
});
