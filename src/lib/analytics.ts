/**
 * Besøksstatistikk med Vercel Web Analytics (uten informasjonskapsler). Ren logikk, ingen databasetilgang.
 *
 * Kundelenken (/k/<token>) er en tilgangsnøkkel og skal aldri ut. Derfor byttes adressen i alt som sendes med et fast
 * sidenavn per kunde (/kunde/<navn>). Vercel behandler allerede alle data i portalen, så kundens navn kan stå der.
 */
import { suggestSlug } from "./customer-access";

/** Egne hendelser (krever Vercel Pro). Ingen data følger med: aldri skjemainnhold, priser eller kontaktinfo. */
export const ANALYTICS_EVENTS = {
  inquirySent: "foresporsel-sendt",
} as const;

export const HOME_ANALYTICS_PATH = "/";

/**
 * Sidenavn for en kunde i statistikken. Den korte adressen brukes når den finnes (den er synlig i adressefeltet),
 * ellers en adresse laget av kundenavnet, og til sist den interne ID-en. Aldri tokenet.
 */
export function customerAnalyticsPath(c: { slug?: string | null; customerName: string; customerId: string }): string {
  return `/kunde/${c.slug || suggestSlug(c.customerName) || c.customerId}`;
}

/** Siden som ber om tilgangskoden. Bruker bare den korte adressen, som besøkende allerede ser. */
export function accessCodeAnalyticsPath(slug: string): string {
  return `/kunde/${slug}/kode`;
}

type SendEvent = { type: "pageview" | "event"; url: string };

/**
 * Kjøres rett før Vercel Analytics sender noe. Adressen byttes med sidenavnet (query og fragment forsvinner også).
 * Mangler sidenavnet, eller er adressen ugyldig, sendes ingenting.
 */
export function redactEvent<T extends SendEvent>(event: T, path: string | null | undefined): T | null {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/k/")) return null;
  try {
    return { ...event, url: new URL(path, new URL(event.url).origin).toString() };
  } catch {
    return null;
  }
}
