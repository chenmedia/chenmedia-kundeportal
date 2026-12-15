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

/** Visningsform: «K7M2-9XQP». */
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
