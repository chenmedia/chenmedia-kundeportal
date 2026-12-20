"use client";

import { Analytics as VercelAnalytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { track } from "@vercel/analytics";
import { useCallback, useEffect, useRef } from "react";
import { redactEvent } from "@/lib/analytics";

// Siden som vises nå. Settes bare av kundesidene, så hendelser fra admin-forhåndsvisningen sendes ikke.
let currentPath: string | null = null;

/** Registrerer en egen hendelse uten data (krever Vercel Pro). Gjør ingenting utenfor kundesidene. */
export function trackEvent(name: string) {
  if (currentPath) track(name);
}

/**
 * Vercel Web Analytics på kundesidene. `path` er sidenavnet som sendes i stedet for den ekte adressen,
 * så kundelenken (tokenet) aldri havner i statistikken.
 */
export function Analytics({ path }: { path: string }) {
  const previous = useRef<string | null>(null);
  useEffect(() => {
    currentPath = path;
    // Adressen er den samme når tilgangskoden er tastet og siden bytter innhold, så den nye siden meldes selv.
    if (previous.current && previous.current !== path) window.va?.("pageview", { route: null, path: window.location.pathname });
    previous.current = path;
    return () => { currentPath = null; };
  }, [path]);
  const beforeSend = useCallback((event: BeforeSendEvent) => redactEvent(event, path), [path]);
  return <VercelAnalytics beforeSend={beforeSend} />;
}
