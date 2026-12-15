/** Ren logikk for kort kundelenke (/<slug>) med tilgangskode. Ingen databasetilgang. */

/** Adresser appen selv bruker, eller som ville vært forvirrende som kundenavn i en lenke. */
const RESERVED = new Set([
  "admin", "api", "k", "brand", "tilgang", "login", "logg-inn", "media", "static", "public", "assets",
  "favicon", "robots", "sitemap", "icon", "chenmedia", "chen-media", "booking", "priser", "kunde", "kunder",
]);

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/;

export function normalizeSlug(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Gir feilmelding på norsk, eller null hvis adressen kan brukes. */
export function slugProblem(slug: string): string | null {
  if (!SLUG_RE.test(slug) || slug.includes("--")) {
    return "Bruk 3–40 tegn: små bokstaver (a–z), tall og bindestrek. Ikke bindestrek først eller sist.";
  }
  if (RESERVED.has(slug)) return "Denne adressen er reservert. Velg en annen.";
  return null;
}

/** Forslag til adresse ut fra kundenavnet («Startuplab Oslo» gir «startuplab-oslo»). */
export function suggestSlug(name: string): string {
  const s = name
    .toLowerCase()
    .replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slugProblem(s) ? "" : s;
}

/** Tegn som ikke kan forveksles (ingen 0/O, 1/I/L). Åtte tegn gir 40 bit. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;

/** Koden slik kunden kan ha skrevet den: store/små bokstaver, mellomrom og bindestrek spiller ingen rolle. */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Egen kode som administrator velger selv: 6–24 tegn (A–Z og tall), mellomrom og bindestrek teller ikke. */
export const CUSTOM_CODE_MIN = 6;
export const CUSTOM_CODE_MAX = 24;

/** Egen kode slik den vises i admin: store bokstaver, mellomrom blir bindestrek («sommer 2027» gir «SOMMER-2027»). */
export function displayCustomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[\s-]+/g, "-").replace(/^-+|-+$/g, "");
}

const TRIVIAL_CODES = new Set(["123456", "1234567", "12345678", "123456789", "1234567890", "ABCDEF", "ABC123", "QWERTY", "PASSORD", "PASSWORD", "TILGANG", "TILGANGSKODE", "CHENMEDIA", "KUNDEKODE"]);

/** Gir feilmelding på norsk, eller null hvis den egne koden kan brukes. Adressen (slug) er synlig og kan ikke være kode. */
export function customCodeProblem(raw: string, slug?: string | null): string | null {
  if (!/^[A-Za-z0-9 -]+$/.test(raw.trim())) return "Bruk bare bokstaver (A–Z) og tall. Mellomrom og bindestrek er lov, men teller ikke.";
  const code = normalizeCode(raw);
  if (code.length < CUSTOM_CODE_MIN || code.length > CUSTOM_CODE_MAX) return `Koden må ha ${CUSTOM_CODE_MIN}–${CUSTOM_CODE_MAX} bokstaver og tall.`;
  if (new Set(code).size < 3 || TRIVIAL_CODES.has(code)) return "Denne koden er for lett å gjette. Velg en annen.";
  if (slug && code === normalizeCode(slug)) return "Koden kan ikke være den samme som adressen.";
  return null;
}

/** Visningsform for koder vi lager selv: «K7M2-9XQP». */
export function formatCode(code: string): string {
  return code.length === CODE_LENGTH ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** Nøytral forhåndsvisning når lenken deles (Teams, Slack, e-post): uten kundenavn eller priser. */
export const CUSTOMER_PAGE_METADATA = {
  title: "Fotopakker og priser | Chen Media",
  description: "Pakker og priser fra Chen Media.",
  robots: { index: false, follow: false, nocache: true },
  openGraph: {
    title: "Fotopakker og priser | Chen Media",
    description: "Pakker og priser fra Chen Media.",
    type: "website" as const,
    locale: "nb_NO",
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Chen Media" }],
  },
  twitter: { card: "summary_large_image" as const, images: ["/brand/og.png"] },
};
