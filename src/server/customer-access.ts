import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { appUrl } from "./app-url";
import { decryptText, encryptText, hmacSign, safeEqual } from "./crypto";
import { allow } from "./rate-limit";
import { logError } from "./log";
import { parseContent } from "@/lib/content";
import {
  CODE_ALPHABET, CODE_LENGTH, CUSTOM_CODE_MAX, CUSTOM_CODE_MIN, customCodeProblem, displayCustomCode, formatCode, normalizeCode,
  normalizeSlug, slugProblem,
} from "@/lib/customer-access";

/**
 * Kort kundelenke (/<slug>) med felles tilgangskode. Lenken er lett å huske og trygg å videresende: den alene viser
 * ingenting. Koden tastes én gang og huskes i nettleseren. Kunden logger ikke inn, og vi vet ikke hvem som ser siden.
 * Når kort lenke er slått på, krever også den lange lenken (/k/<token>) koden.
 */

/** Så lenge husker nettleseren at koden er tastet. Ny kode i admin gjør alle gamle ugyldige med en gang. */
const ACCESS_DAYS = 90;
/** Forsøk per IP og kunde. */
const ATTEMPTS_PER_IP = 8;
const ATTEMPTS_IP_WINDOW_SEC = 15 * 60;
/**
 * Forsøk per kunde på tvers av alle IP-er. Med 40 bit i koden er gjetting da nytteløst selv fra mange adresser.
 * En egen kode som administrator velger selv, er bare så sterk som ordet som er valgt.
 */
const ATTEMPTS_PER_CUSTOMER = 200;
const ATTEMPTS_CUSTOMER_WINDOW_SEC = 3600;

export interface CodeAccess { slug: string; codeHash: string }

function codeHash(customerId: string, code: string): string {
  return hmacSign(`access-code:${customerId}:${normalizeCode(code)}`);
}

function generateCode(): string {
  let out = "";
  while (out.length < CODE_LENGTH) {
    // Forkast byte som ville gitt skjev fordeling.
    const b = crypto.randomBytes(1)[0];
    if (b < Math.floor(256 / CODE_ALPHABET.length) * CODE_ALPHABET.length) out += CODE_ALPHABET[b % CODE_ALPHABET.length];
  }
  return out;
}

/** Egne koder lagres kryptert med dette merket foran, slik at de vises nøyaktig som administrator skrev dem. */
const CUSTOM_PREFIX = "c:";

/** Satt når kunden har kort lenke med kode. */
export function codeAccessOf(c: { slug: string | null; accessCodeHash: string | null }): CodeAccess | null {
  return c.slug && c.accessCodeHash ? { slug: c.slug, codeHash: c.accessCodeHash } : null;
}

export function accessCookieName(customerId: string): string {
  return `cm_k_${customerId}`;
}

function cookieSignature(customerId: string, hash: string, exp: number): string {
  return hmacSign(`access-cookie:${customerId}:${hash}:${exp}`);
}

/** Verdien som legges i informasjonskapselen når riktig kode er tastet. Bundet til kunden og til gjeldende kode. */
export function issueAccessCookie(customerId: string, access: CodeAccess, now = Date.now()) {
  const maxAge = ACCESS_DAYS * 24 * 3600;
  const exp = Math.floor(now / 1000) + maxAge;
  return { name: accessCookieName(customerId), value: `${exp}.${cookieSignature(customerId, access.codeHash, exp)}`, maxAge };
}

export function accessCookieValid(value: string | undefined | null, customerId: string, access: CodeAccess, now = Date.now()): boolean {
  if (!value) return false;
  const dot = value.indexOf(".");
  if (dot < 1) return false;
  const exp = Number(value.slice(0, dot));
  if (!Number.isSafeInteger(exp) || exp * 1000 < now) return false;
  return safeEqual(value.slice(dot + 1), cookieSignature(customerId, access.codeHash, exp));
}

/** Leser én informasjonskapsel fra Cookie-hodet (for ruter som får en ren Request). */
export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

/** Sant når kunden ikke bruker kode, eller når forespørselen bærer gyldig bevis på at koden er tastet. */
export function codeGateOpen(pub: { customerId: string; access: CodeAccess | null }, cookieHeader: string | null): boolean {
  if (!pub.access) return true;
  return accessCookieValid(readCookie(cookieHeader, accessCookieName(pub.customerId)), pub.customerId, pub.access);
}

/**
 * Oppslag for den korte lenken. Ukjent adresse, deaktivert kunde, upublisert kunde og kunde uten kode gir alle null
 * (samme nøytrale 404 som for den lange lenken).
 */
export async function resolveSlug(rawSlug: string) {
  const slug = normalizeSlug(rawSlug);
  if (slugProblem(slug)) return null;
  const c = await db.customer.findUnique({ where: { slug }, include: { currentVersion: true } });
  if (!c || !c.active || !c.currentVersion) return null;
  const access = codeAccessOf(c);
  if (!access) return null;
  let token: string;
  try { token = decryptText(c.tokenEnc); } catch (e) { logError("access.token", e, { customerId: c.id }); return null; }
  return {
    customerId: c.id,
    customerName: c.currentVersion.customerName,
    version: c.currentVersion,
    content: parseContent(c.currentVersion.content),
    access,
    token,
  };
}

export type VerifyResult =
  | { ok: true; cookie: { name: string; value: string; maxAge: number } }
  | { ok: false; error: "unavailable" | "rate" | "invalid" };

/** Sjekker en tastet kode. Feil kode, og for mange forsøk, røper aldri noe om koden. */
export async function verifyAccessCode(rawSlug: string, rawCode: string, ip: string): Promise<VerifyResult> {
  const r = await resolveSlug(rawSlug);
  if (!r) return { ok: false, error: "unavailable" };
  const perIp = await allow(`code:${ip}:${r.customerId}`, ATTEMPTS_PER_IP, ATTEMPTS_IP_WINDOW_SEC);
  const perCustomer = await allow(`code-all:${r.customerId}`, ATTEMPTS_PER_CUSTOMER, ATTEMPTS_CUSTOMER_WINDOW_SEC);
  if (!perIp || !perCustomer) {
    if (!perCustomer) logError("access.limit", new Error("code_attempts_customer"), { customerId: r.customerId });
    return { ok: false, error: "rate" };
  }
  const code = normalizeCode(rawCode);
  if (code.length < CUSTOM_CODE_MIN || code.length > CUSTOM_CODE_MAX || !safeEqual(codeHash(r.customerId, code), r.access.codeHash)) return { ok: false, error: "invalid" };
  return { ok: true, cookie: issueAccessCookie(r.customerId, r.access) };
}

export type SlugResult = { ok: true } | { ok: false; error: string };

/** Slår på kort lenke (eller bytter adresse). Første gang lages også en kode; ellers beholdes koden. */
export async function setSlugAccess(customerId: string, rawSlug: string): Promise<SlugResult> {
  const slug = normalizeSlug(rawSlug);
  const problem = slugProblem(slug);
  if (problem) return { ok: false, error: problem };
  const c = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
  if (c.accessCodeHash && safeEqual(c.accessCodeHash, codeHash(customerId, slug))) return { ok: false, error: "Adressen kan ikke være den samme som koden." };
  const code = c.accessCodeHash ? null : generateCode();
  try {
    await db.customer.update({
      where: { id: customerId },
      data: { slug, ...(code ? { accessCodeHash: codeHash(customerId, code), accessCodeEnc: encryptText(code) } : {}) },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, error: "Adressen er allerede i bruk av en annen kunde." };
    throw e;
  }
  return { ok: true };
}

/** Ny kode. Alle som har tastet den gamle må taste den nye. */
export async function rotateAccessCode(customerId: string) {
  const code = generateCode();
  await db.customer.update({ where: { id: customerId }, data: { accessCodeHash: codeHash(customerId, code), accessCodeEnc: encryptText(code) } });
}

/** Egen kode valgt av administrator. Som ved ny kode må alle som har tastet den gamle, taste den nye. */
export async function setCustomAccessCode(customerId: string, rawCode: string): Promise<SlugResult> {
  const c = await db.customer.findUniqueOrThrow({ where: { id: customerId } });
  if (!c.slug || !c.accessCodeHash) return { ok: false, error: "Slå på kort lenke først." };
  const problem = customCodeProblem(rawCode, c.slug);
  if (problem) return { ok: false, error: problem };
  await db.customer.update({
    where: { id: customerId },
    data: { accessCodeHash: codeHash(customerId, rawCode), accessCodeEnc: encryptText(CUSTOM_PREFIX + displayCustomCode(rawCode)) },
  });
  return { ok: true };
}

/** Slår av kort lenke. Den lange lenken virker da alene igjen. */
export async function clearSlugAccess(customerId: string) {
  await db.customer.update({ where: { id: customerId }, data: { slug: null, accessCodeHash: null, accessCodeEnc: null } });
}

export interface AdminAccess { slug: string; url: string; code: string | null }

/** Kort lenke og kode for visning i admin. Koden er null hvis den ikke kan dekrypteres (sjekk APP_SECRET). */
export async function getAdminAccess(customerId: string): Promise<AdminAccess | null> {
  const c = await db.customer.findUnique({ where: { id: customerId } });
  if (!c || !c.slug || !c.accessCodeEnc) return null;
  let code: string | null = null;
  try {
    const plain = decryptText(c.accessCodeEnc);
    code = plain.startsWith(CUSTOM_PREFIX) ? plain.slice(CUSTOM_PREFIX.length) : formatCode(plain);
  } catch { code = null; }
  return { slug: c.slug, url: `${appUrl()}/${c.slug}`, code };
}
