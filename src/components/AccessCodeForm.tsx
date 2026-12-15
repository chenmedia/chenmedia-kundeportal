"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Logo } from "./Logo";

/** Kodefeltet på den korte kundelenken. Bevisst nøytralt: ingen kundenavn, pakker eller priser før koden er tastet. */
export function AccessCodeForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    if (!code.trim()) { setError("Skriv inn tilgangskoden."); input.current?.focus(); return; }
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/tilgang/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) { router.refresh(); return; }
      if (res.status === 429) setError("For mange forsøk. Vent noen minutter og prøv igjen.");
      else if (res.status === 404) setError("Denne siden er ikke lenger tilgjengelig.");
      else if (res.status === 401) setError("Koden stemmer ikke. Sjekk at du har skrevet den riktig.");
      else setError("Noe gikk galt. Prøv igjen.");
      input.current?.focus();
    } catch {
      setError("Vi fikk ikke kontakt. Sjekk nettforbindelsen og prøv igjen.");
    }
    setSending(false);
  }

  return (
    <main className="min-h-screen flex flex-col">
      <div className="wrap w-full py-8"><Logo height={40} /></div>
      <section className="wrap w-full flex-1 flex flex-col justify-center pb-24">
        <p className="eyebrow mb-4">Pakker og priser</p>
        <h1 className="display text-3xl md:text-5xl max-w-2xl">Skriv inn tilgangskoden</h1>
        <p className="ingress text-lg mt-5 max-w-xl">
          Du har fått koden fra Chen Media sammen med lenken. Den huskes på denne enheten, så du trenger bare å skrive den én gang.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-3 max-w-sm">
          <label htmlFor="access-code" className="font-semibold">Tilgangskode</label>
          <input
            id="access-code" ref={input} className="input uppercase tracking-widest" value={code}
            onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            inputMode="text" maxLength={20} placeholder="XXXX-XXXX" aria-invalid={!!error} aria-describedby={error ? "access-code-error" : undefined}
          />
          {error && <p id="access-code-error" role="alert" className="text-sm font-semibold text-err">{error}</p>}
          <button className="btn btn-accent" disabled={sending}>{sending ? "Sjekker …" : "Vis pakker og priser"}</button>
        </form>
        <p className="mt-8 text-sm text-muted max-w-xl">Mangler du koden? Ta kontakt med Chen Media.</p>
      </section>
    </main>
  );
}
