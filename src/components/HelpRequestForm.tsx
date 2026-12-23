"use client";

import { useEffect, useRef, useState } from "react";

type Field = "name" | "email" | "company" | "message";
const EMPTY: Record<Field, string> = { name: "", email: "", company: "", message: "" };
const ORDER: Field[] = ["name", "email", "company", "message"];

/** Hjelpeskjema for kunder som ikke finner kundesiden sin. Sender aldri adressen kunden prøvde å åpne. */
export function HelpRequestForm() {
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const done = useRef<HTMLHeadingElement>(null);

  // Flytt fokus til kvitteringen når den er tegnet, så skjermlesere leser den opp.
  useEffect(() => { if (sentTo) done.current?.focus(); }, [sentTo]);

  const set = (k: Field, value: string) => {
    setV((x) => ({ ...x, [k]: value }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function showErrors(fe: Partial<Record<Field, string>>) {
    setErrors(fe);
    const first = ORDER.find((k) => fe[k]);
    if (first) document.getElementById(`h-${first}`)?.focus();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (sending) return;
    const local: Partial<Record<Field, string>> = {};
    if (v.name.trim().length < 2) local.name = "Skriv navnet ditt.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) local.email = "Skriv en gyldig e-postadresse, for eksempel navn@firma.no.";
    if (Object.keys(local).length) { setFormError(null); showErrors(local); return; }

    setSending(true);
    setFormError(null);
    try {
      const res = await fetch("/api/hjelp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, website: honeypot.current?.value ?? "" }),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; fieldErrors?: Partial<Record<Field, string>> };
      if (res.ok && d.ok) {
        setSentTo(v.email.trim());
      } else if (res.status === 422 && d.fieldErrors) {
        showErrors(d.fieldErrors);
      } else if (res.status === 429) {
        setFormError("Det er sendt mange henvendelser på kort tid. Vent litt og prøv igjen.");
      } else {
        setFormError("Noe gikk galt, og beskjeden ble ikke sendt. Prøv igjen om litt.");
      }
    } catch {
      setFormError("Vi fikk ikke kontakt. Sjekk nettforbindelsen og prøv igjen.");
    }
    setSending(false);
  }

  if (sentTo) {
    return (
      <div className="card p-6 md:p-8" role="status">
        <p className="eyebrow mb-3">Sendt</p>
        <h3 ref={done} tabIndex={-1} className="title text-xl">Takk! Vi har fått beskjeden din.</h3>
        <p className="mt-3 text-muted">Vi svarer deg på <span className="font-semibold text-ink break-all">{sentTo}</span> så snart vi kan, og sender en ny lenke hvis du trenger det.</p>
      </div>
    );
  }

  const desc = (k: Field, hint?: boolean) => [errors[k] ? `h-err-${k}` : null, hint ? `h-hint-${k}` : null].filter(Boolean).join(" ") || undefined;

  return (
    <form onSubmit={onSubmit} noValidate className="card p-6 md:p-8 grid gap-5" aria-labelledby="hjelp-tittel">
      <div>
        <h3 id="hjelp-tittel" className="title text-xl">Be om hjelp</h3>
        <p className="mt-1 text-muted text-[15px]">Fortell oss hvem du er, så finner vi siden din og sender deg en ny lenke.</p>
      </div>

      <div>
        <label htmlFor="h-name" className="field-label">Navn</label>
        <input id="h-name" className="input" value={v.name} maxLength={100} autoComplete="name"
          onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} aria-describedby={desc("name")} />
        {errors.name && <p id="h-err-name" className="field-error">{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="h-email" className="field-label">E-post</label>
        <input id="h-email" type="email" className="input" value={v.email} maxLength={200} autoComplete="email"
          onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} aria-describedby={desc("email")} />
        {errors.email && <p id="h-err-email" className="field-error">{errors.email}</p>}
      </div>

      <div>
        <label htmlFor="h-company" className="field-label">Bedrift eller arrangement <span className="font-normal text-muted">(valgfritt)</span></label>
        <input id="h-company" className="input" value={v.company} maxLength={150} autoComplete="organization"
          onChange={(e) => set("company", e.target.value)} aria-invalid={!!errors.company} aria-describedby={desc("company")} />
        {errors.company && <p id="h-err-company" className="field-error">{errors.company}</p>}
      </div>

      <div>
        <label htmlFor="h-message" className="field-label">Melding <span className="font-normal text-muted">(valgfritt)</span></label>
        <textarea id="h-message" className="input !min-h-[96px]" value={v.message} maxLength={2000}
          onChange={(e) => set("message", e.target.value)} aria-invalid={!!errors.message} aria-describedby={desc("message", true)} />
        <p id="h-hint-message" className="field-hint">Du trenger ikke lime inn lenken.</p>
        {errors.message && <p id="h-err-message" className="field-error">{errors.message}</p>}
      </div>

      <div className="sr-only" aria-hidden="true">
        <label>Ikke fyll ut dette feltet<input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      {formError && <p role="alert" className="text-sm font-semibold text-err">{formError}</p>}

      <div>
        <button className="btn btn-accent" disabled={sending}>{sending ? "Sender …" : "Send"}</button>
      </div>
    </form>
  );
}
