import { describe, expect, it, vi } from "vitest";
import { db } from "@/server/db";
import { publish, resolvePublished, setActive } from "@/server/customers";
import {
  accessCookieValid, clearSlugAccess, codeGateOpen, getAdminAccess, issueAccessCookie, resolveSlug, rotateAccessCode,
  setCustomAccessCode, setSlugAccess, verifyAccessCode,
} from "@/server/customer-access";
import { customCodeProblem, displayCustomCode, normalizeCode, slugProblem, suggestSlug } from "@/lib/customer-access";
import { POST as accessRoute } from "@/app/api/tilgang/[slug]/route";
import { POST as inquiryRoute } from "@/app/api/k/[token]/inquiry/route";
import { GET as mediaRoute } from "@/app/k/[token]/media/[assetId]/route";
import TokenPage from "@/app/k/[token]/page";
import { makeCustomer, makePublished, validInput } from "./helpers";

// «after» (arbeid etter at svaret er sendt) finnes bare inne i en ekte Next-forespørsel. Her kjøres rutene direkte.
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: () => undefined }));

let n = 0;
const uniqueSlug = (base: string) => `${base}-${Date.now().toString(36)}${(n++).toString(36)}`;
const ip = () => `198.51.100.${1 + (n++ % 250)}`;

/** Publisert kunde med kort lenke slått på. */
async function makeWithCode(name: string) {
  const p = await makePublished(name);
  const slug = uniqueSlug("kunde");
  expect(await setSlugAccess(p.customer.id, slug)).toEqual({ ok: true });
  const code = (await getAdminAccess(p.customer.id))!.code!;
  return { ...p, slug, code };
}

describe("adresse og kode (ren logikk)", () => {
  it("godtar enkle adresser og avviser reserverte og ugyldige", () => {
    expect(slugProblem("startuplab")).toBeNull();
    expect(slugProblem("startuplab-oslo-2027")).toBeNull();
    for (const bad of ["ab", "Startuplab", "start uplab", "-start", "start-", "start--up", "admin", "api", "k", "ærlig", "a".repeat(41), "start/up", "start.up"]) {
      expect(slugProblem(bad), bad).not.toBeNull();
    }
  });

  it("foreslår adresse ut fra kundenavnet", () => {
    expect(suggestSlug("Startuplab Oslo")).toBe("startuplab-oslo");
    expect(suggestSlug("Blåbær & Øl AS")).toBe("blabaer-ol-as");
    expect(suggestSlug("Admin")).toBe("");
  });

  it("koden kan skrives med små bokstaver, mellomrom og bindestrek", () => {
    expect(normalizeCode(" k7m2-9xqp ")).toBe("K7M29XQP");
  });
});

describe("egen tilgangskode", () => {
  it("krever 6–24 bokstaver og tall, og avviser koder som er lette å gjette", () => {
    expect(customCodeProblem("Sommerfest 2027", "startuplab")).toBeNull();
    expect(displayCustomCode(" sommerfest  2027 ")).toBe("SOMMERFEST-2027");
    for (const bad of ["", "abc12", "a".repeat(25), "blåbær2027", "kode!2027", "123456", "aaaaaaaa", "ababab", "passord", "startuplab", "Start-Uplab"]) {
      expect(customCodeProblem(bad, "startuplab"), bad).not.toBeNull();
    }
  });

  it("erstatter koden, vises som skrevet, og stenger de som brukte den gamle", async () => {
    const c = await makeWithCode("Egenkode AS");
    const old = issueAccessCookie(c.customer.id, (await resolveSlug(c.slug))!.access);
    expect(await setCustomAccessCode(c.customer.id, "summer 26")).toEqual({ ok: true });
    expect((await getAdminAccess(c.customer.id))!.code).toBe("SUMMER-26");
    expect(accessCookieValid(old.value, c.customer.id, (await resolveSlug(c.slug))!.access)).toBe(false);
    expect(await verifyAccessCode(c.slug, c.code, ip())).toEqual({ ok: false, error: "invalid" });
    expect((await verifyAccessCode(c.slug, "Summer26", ip())).ok).toBe(true);
    const row = await db.customer.findUniqueOrThrow({ where: { id: c.customer.id } });
    expect(row.accessCodeHash).not.toContain("SUMMER");
    expect(row.accessCodeEnc).not.toContain("SUMMER");
    // Tilbake til tilfeldig kode
    await rotateAccessCode(c.customer.id);
    expect((await getAdminAccess(c.customer.id))!.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });

  it("avviser ugyldig kode uten å endre noe, og krever at kort lenke er på", async () => {
    const c = await makeWithCode("Ugyldig AS");
    expect((await setCustomAccessCode(c.customer.id, "123456")).ok).toBe(false);
    expect((await setCustomAccessCode(c.customer.id, c.slug)).ok).toBe(false);
    expect((await verifyAccessCode(c.slug, c.code, ip())).ok).toBe(true);
    expect(await setCustomAccessCode(c.customer.id, "fotofest 2027")).toEqual({ ok: true });
    expect((await setSlugAccess(c.customer.id, "fotofest-2027")).ok).toBe(false);
    const plain = await makePublished("Uten kort AS");
    expect((await setCustomAccessCode(plain.customer.id, "fotofest 2027")).ok).toBe(false);
  });
});

describe("kort lenke med tilgangskode", () => {
  it("lager en kode på åtte tegn første gang, og beholder den når adressen byttes", async () => {
    const c = await makeWithCode("Kode AS");
    expect(c.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    const next = uniqueSlug("nyadresse");
    expect(await setSlugAccess(c.customer.id, next)).toEqual({ ok: true });
    const a = (await getAdminAccess(c.customer.id))!;
    expect(a.slug).toBe(next);
    expect(a.code).toBe(c.code);
    expect(a.url).toBe(`http://localhost:3000/${next}`);
    expect(await resolveSlug(c.slug)).toBeNull();
  });

  it("koden lagres aldri i klartekst", async () => {
    const c = await makeWithCode("Hemmelig AS");
    const row = await db.customer.findUniqueOrThrow({ where: { id: c.customer.id } });
    const plain = normalizeCode(c.code);
    expect(row.accessCodeHash).not.toContain(plain);
    expect(row.accessCodeEnc).not.toContain(plain);
  });

  it("to kunder kan ikke ha samme adresse", async () => {
    const a = await makeWithCode("Første AS");
    const b = await makePublished("Andre AS");
    const r = await setSlugAccess(b.customer.id, a.slug);
    expect(r.ok).toBe(false);
    expect(await getAdminAccess(b.customer.id)).toBeNull();
  });

  it("ukjent, deaktivert og upublisert kunde gir samme nøytrale svar", async () => {
    expect(await resolveSlug("finnes-ikke-her")).toBeNull();
    expect(await verifyAccessCode("finnes-ikke-her", "AAAA-AAAA", ip())).toEqual({ ok: false, error: "unavailable" });

    const off = await makeWithCode("Deaktivert AS");
    await setActive(off.customer.id, false);
    expect(await resolveSlug(off.slug)).toBeNull();
    expect(await verifyAccessCode(off.slug, off.code, ip())).toEqual({ ok: false, error: "unavailable" });

    const draft = await makeCustomer("Upublisert AS");
    const slug = uniqueSlug("upublisert");
    await setSlugAccess(draft.id, slug);
    expect(await resolveSlug(slug)).toBeNull();
    await publish(draft.id);
    expect(await resolveSlug(slug)).not.toBeNull();
  });

  it("riktig kode gir tilgang, feil kode gjør ikke", async () => {
    const c = await makeWithCode("Tilgang AS");
    expect(await verifyAccessCode(c.slug, "AAAA-AAAA", ip())).toEqual({ ok: false, error: "invalid" });
    expect(await verifyAccessCode(c.slug, "", ip())).toEqual({ ok: false, error: "invalid" });
    const r = await verifyAccessCode(c.slug.toUpperCase(), c.code.toLowerCase().replace("-", " "), ip());
    if (!r.ok) throw new Error("riktig kode ble avvist");
    const pub = (await resolveSlug(c.slug))!;
    expect(accessCookieValid(r.cookie.value, pub.customerId, pub.access)).toBe(true);
    expect(r.cookie.maxAge).toBe(90 * 24 * 3600);
  });

  it("beviset gjelder bare denne kunden, bare gjeldende kode, og utløper", async () => {
    const a = await makeWithCode("Egen AS");
    const b = await makeWithCode("Annen AS");
    const pa = (await resolveSlug(a.slug))!;
    const pb = (await resolveSlug(b.slug))!;
    const cookie = issueAccessCookie(pa.customerId, pa.access);
    expect(accessCookieValid(cookie.value, pa.customerId, pa.access)).toBe(true);
    expect(accessCookieValid(cookie.value, pb.customerId, pb.access)).toBe(false);
    expect(accessCookieValid(cookie.value.replace(/.$/, (ch) => (ch === "A" ? "B" : "A")), pa.customerId, pa.access)).toBe(false);
    expect(accessCookieValid(`9999999999.${cookie.value.split(".")[1]}`, pa.customerId, pa.access)).toBe(false);
    expect(accessCookieValid(cookie.value, pa.customerId, pa.access, Date.now() + 91 * 24 * 3600_000)).toBe(false);
    for (const junk of [undefined, "", "abc", ".", "1.", "x.y"]) expect(accessCookieValid(junk, pa.customerId, pa.access)).toBe(false);

    await rotateAccessCode(a.customer.id);
    const after = (await resolveSlug(a.slug))!;
    expect(accessCookieValid(cookie.value, after.customerId, after.access)).toBe(false);
    expect(await verifyAccessCode(a.slug, a.code, ip())).toEqual({ ok: false, error: "invalid" });
    const fresh = (await getAdminAccess(a.customer.id))!.code!;
    expect(fresh).not.toBe(a.code);
    expect((await verifyAccessCode(a.slug, fresh, ip())).ok).toBe(true);
  });

  it("stopper gjetting: etter åtte forsøk fra samme adresse avvises også riktig kode", async () => {
    const c = await makeWithCode("Gjett AS");
    const from = ip();
    for (let i = 0; i < 8; i++) expect(await verifyAccessCode(c.slug, "AAAA-AAAA", from)).toEqual({ ok: false, error: "invalid" });
    expect(await verifyAccessCode(c.slug, c.code, from)).toEqual({ ok: false, error: "rate" });
    // En annen adresse er ikke rammet.
    expect((await verifyAccessCode(c.slug, c.code, ip())).ok).toBe(true);
  });
});

describe("ruter med tilgangskode", () => {
  const origin = { origin: "http://localhost:3000", host: "localhost:3000", "content-type": "application/json" };

  function postCode(slug: string, code: string, headers: Record<string, string> = origin) {
    return accessRoute(
      new Request(`http://localhost:3000/api/tilgang/${slug}`, { method: "POST", headers: { ...headers, "x-forwarded-for": ip() }, body: JSON.stringify({ code }) }),
      { params: Promise.resolve({ slug }) },
    );
  }

  function postInquiry(token: string, versionId: string, cookie?: string) {
    return inquiryRoute(
      new Request(`http://localhost:3000/api/k/${token}/inquiry`, {
        method: "POST",
        headers: { ...origin, "x-forwarded-for": ip(), ...(cookie ? { cookie } : {}) },
        body: JSON.stringify({ ...validInput({ eventName: `Rute ${n++}` }), idempotencyKey: `rute-key-${n++}-0000000000`, versionId, website: "" }),
      }),
      { params: Promise.resolve({ token }) },
    );
  }

  it("riktig kode setter en HttpOnly-informasjonskapsel, feil kode gjør ikke", async () => {
    const c = await makeWithCode("Kapsel AS");
    const bad = await postCode(c.slug, "AAAA-AAAA");
    expect(bad.status).toBe(401);
    expect(bad.headers.get("set-cookie")).toBeNull();
    expect(await bad.json()).toEqual({ ok: false, error: "invalid" });

    const good = await postCode(c.slug, c.code);
    expect(good.status).toBe(200);
    const set = good.headers.get("set-cookie")!;
    expect(set).toContain(`cm_k_${c.customer.id}=`);
    expect(set.toLowerCase()).toContain("httponly");
    expect(set.toLowerCase()).toContain("samesite=lax");
    expect(set).toContain("Path=/");
  });

  it("avviser kall fra andre nettsteder og ukjente adresser", async () => {
    const c = await makeWithCode("Opphav AS");
    expect((await postCode(c.slug, c.code, { ...origin, origin: "https://ond.example" })).status).toBe(403);
    expect((await postCode("finnes-ikke-her", c.code)).status).toBe(404);
  });

  it("skjemaet og bildene krever koden, også via den lange lenken", async () => {
    const c = await makeWithCode("Sperre AS");
    expect((await postInquiry(c.token, c.versionId)).status).toBe(404);
    expect((await mediaRoute(new Request(`http://localhost:3000/k/${c.token}/media/x`), { params: Promise.resolve({ token: c.token, assetId: "x" }) })).status).toBe(404);
    expect(await db.inquiry.count({ where: { customerId: c.customer.id } })).toBe(0);

    const set = (await postCode(c.slug, c.code)).headers.get("set-cookie")!;
    const cookie = set.split(";")[0];
    const ok = await postInquiry(c.token, c.versionId, cookie);
    expect(ok.status).toBe(200);
    expect(await db.inquiry.count({ where: { customerId: c.customer.id } })).toBe(1);

    // En annen kundes bevis åpner ikke denne kunden.
    const other = await makeWithCode("Nabo AS");
    const otherCookie = (await postCode(other.slug, other.code)).headers.get("set-cookie")!.split(";")[0];
    expect((await postInquiry(c.token, c.versionId, otherCookie)).status).toBe(404);
  });

  it("den lange lenken sender videre til den korte når koden er slått på", async () => {
    const c = await makeWithCode("Videre AS");
    await expect(TokenPage({ params: Promise.resolve({ token: c.token }) })).rejects.toMatchObject({ digest: expect.stringContaining(`/${c.slug}`) });
  });

  it("uten kort lenke virker den lange lenken som før, og igjen når kort lenke slås av", async () => {
    const plain = await makePublished("Vanlig AS");
    expect(codeGateOpen((await resolvePublished(plain.token))!, null)).toBe(true);
    expect((await postInquiry(plain.token, plain.versionId)).status).toBe(200);

    const c = await makeWithCode("Av igjen AS");
    expect(codeGateOpen((await resolvePublished(c.token))!, null)).toBe(false);
    await clearSlugAccess(c.customer.id);
    expect(await resolveSlug(c.slug)).toBeNull();
    expect(await getAdminAccess(c.customer.id)).toBeNull();
    expect(codeGateOpen((await resolvePublished(c.token))!, null)).toBe(true);
    expect((await postInquiry(c.token, c.versionId)).status).toBe(200);
  });
});
