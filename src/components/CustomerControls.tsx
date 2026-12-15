"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "./ConfirmButton";
import { useEditorState } from "./EditorState";
import { publishAction, rotateTokenAction, setActiveAction, duplicateAction, setSlugAccessAction, rotateAccessCodeAction, setCustomAccessCodeAction, clearSlugAccessAction, type ActionState } from "@/app/admin/actions";

interface Props {
  customerId: string;
  link: string | null;
  /** Kort lenke med tilgangskode, når den er slått på. */
  access: { slug: string; url: string; code: string | null } | null;
  /** Forslag til adresse ut fra kundenavnet. */
  suggestedSlug: string;
  active: boolean;
  published: boolean;
  differs: boolean;
  versionNumber: number | null;
  /** Advarsler om det lagrede utkastet (f.eks. svært lave priser) som admin må bekrefte. */
  warnings?: string[];
}

export function CustomerControls({ customerId, link, access, suggestedSlug, active, published, differs, versionNumber, warnings = [] }: Props) {
  const { dirty } = useEditorState();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState | null>(null);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [slug, setSlug] = useState(access?.slug ?? suggestedSlug);
  const [customCode, setCustomCode] = useState("");
  const [copiedShort, setCopiedShort] = useState<"" | "lenke" | "kode" | "begge">("");
  const [accessResult, setAccessResult] = useState<ActionState | null>(null);
  const [accessMsg, setAccessMsg] = useState("");

  function runAccess(fn: () => Promise<ActionState>, okMsg: string) {
    setAccessMsg(""); setAccessResult(null);
    start(async () => {
      const r = await fn();
      setAccessResult(r);
      if (r.ok) { setAccessMsg(okMsg); router.refresh(); }
    });
  }

  async function copyShort(what: "lenke" | "kode" | "begge") {
    if (!access) return;
    const text = what === "lenke" ? access.url : what === "kode" ? access.code ?? "" : `${access.url}\nTilgangskode: ${access.code ?? ""}`;
    try { await navigator.clipboard.writeText(text); setCopiedShort(what); setTimeout(() => setCopiedShort(""), 2500); } catch { setAccessMsg("Kunne ikke kopiere automatisk. Marker teksten og kopier manuelt."); }
  }

  function run(fn: () => Promise<ActionState>, okMsg: string) {
    setMsg(""); setResult(null);
    start(async () => {
      const r = await fn();
      setResult(r);
      if (r.ok) { setMsg(okMsg); router.refresh(); }
    });
  }

  async function copy() {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setMsg("Kunne ikke kopiere automatisk. Marker lenken og kopier manuelt."); }
  }

  return (
    <aside className="grid gap-5 lg:sticky lg:top-6" aria-label="Publisering og tilgang">
      <section className="card p-5 grid gap-3">
        <h2 className="title text-lg">Publisering</h2>
        <p className="text-sm">
          {!published ? "Utkastet er ikke publisert." : differs ? "Utkastet avviker fra den publiserte versjonen." : `Utkastet er likt aktiv versjon v${versionNumber}.`}
        </p>
        <p className="text-sm text-muted">Publisering bruker det lagrede utkastet.</p>
        {dirty && <p role="status" className="text-sm font-semibold text-err">Du har ulagrede endringer. Lagre utkastet før du publiserer.</p>}
        <Link className="btn btn-outline btn-sm" href={`/admin/kunder/${customerId}/forhandsvisning`} target="_blank">Forhåndsvis utkast</Link>
        <button className="btn btn-accent" disabled={pending || dirty || (published && !differs)} onClick={() => {
          const check = warnings.length ? `\n\nSjekk dette først:\n${warnings.map((w) => `• ${w}`).join("\n")}` : "";
          if (!confirm(`Publisere utkastet? Det oppdaterer kundens aktive lenke.${check}`)) return;
          run(() => publishAction(customerId), "Publisert. Kundelenken viser nå den nye versjonen.");
        }}>{pending ? "Jobber …" : "Publiser"}</button>
        {result?.error && (
          <div role="alert" className="text-sm text-err font-semibold">
            <p>{result.error}</p>
            {result.problems && <ul className="list-disc pl-5 mt-1">{result.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
          </div>
        )}
        {msg && <p role="status" className="text-sm font-semibold text-ok">{msg}</p>}
        <Link className="link text-sm" href={`/admin/kunder/${customerId}/versjoner`}>Versjonshistorikk</Link>
      </section>

      <section className="card p-5 grid gap-3">
        <h2 className="title text-lg">Kundelenke</h2>
        {link ? (
          <>
            <label htmlFor="cl" className="sr-only">Kundelenke</label>
            <input id="cl" readOnly value={link} className="input !text-[13px]" onFocus={(e) => e.currentTarget.select()} />
            <button className="btn btn-dark btn-sm" onClick={copy}>{copied ? "Kopiert" : "Kopier lenke"}</button>
            <span role="status" className="sr-only">{copied ? "Lenken er kopiert" : ""}</span>
          </>
        ) : <p className="text-sm text-err">Lenken kan ikke vises (sjekk APP_SECRET). Generer ny lenke.</p>}
        <button className="btn btn-outline btn-sm" disabled={pending} onClick={() => {
          if (!confirm("Generere ny lenke? Den gamle lenken slutter å virke med en gang.")) return;
          run(() => rotateTokenAction(customerId), "Ny lenke er generert. Den gamle lenken virker ikke lenger.");
        }}>Generer ny lenke</button>
        <button className="btn btn-outline btn-sm" disabled={pending} onClick={() => {
          if (active && !confirm("Deaktivere siden? Kunden ser en nøytral melding. Ingenting slettes.")) return;
          run(() => setActiveAction(customerId, !active), active ? "Siden er deaktivert." : "Siden er aktivert.");
        }}>{active ? "Deaktiver side" : "Aktiver side"}</button>
      </section>

      <section className="card p-5 grid gap-3">
        <h2 className="title text-lg">Kort lenke med kode</h2>
        {access ? (
          <>
            <p className="text-sm text-muted">Lenken er lett å huske og trygg å videresende. Kunden skriver koden én gang per enhet. Den lange lenken over krever nå også koden.</p>
            <label htmlFor="sl" className="text-sm font-semibold">Kort lenke</label>
            <input id="sl" readOnly value={access.url} className="input !text-[13px]" onFocus={(e) => e.currentTarget.select()} />
            <label htmlFor="sc" className="text-sm font-semibold">Tilgangskode</label>
            {access.code
              ? <input id="sc" readOnly value={access.code} className="input font-mono tracking-widest" onFocus={(e) => e.currentTarget.select()} />
              : <p className="text-sm text-err">Koden kan ikke vises (sjekk APP_SECRET). Lag en ny kode.</p>}
            <button className="btn btn-dark btn-sm" disabled={!access.code} onClick={() => copyShort("begge")}>{copiedShort === "begge" ? "Kopiert" : "Kopier lenke og kode"}</button>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-outline btn-sm" onClick={() => copyShort("lenke")}>{copiedShort === "lenke" ? "Kopiert" : "Kopier lenke"}</button>
              <button className="btn btn-outline btn-sm" disabled={!access.code} onClick={() => copyShort("kode")}>{copiedShort === "kode" ? "Kopiert" : "Kopier kode"}</button>
            </div>
            <span role="status" className="sr-only">{copiedShort ? "Kopiert" : ""}</span>
            <button className="btn btn-outline btn-sm" disabled={pending} onClick={() => {
              if (!confirm("Lage ny kode? Alle som har brukt den gamle koden må skrive inn den nye.")) return;
              runAccess(() => rotateAccessCodeAction(customerId), "Ny kode er laget. Den gamle koden virker ikke lenger.");
            }}>Lag ny tilfeldig kode</button>
            <label htmlFor="sk" className="text-sm font-semibold">Egen kode</label>
            <input id="sk" className="input font-mono uppercase" value={customCode} onChange={(e) => setCustomCode(e.target.value)} placeholder="F.eks. SOMMERFEST-2027" maxLength={40} autoComplete="off" spellCheck={false} aria-describedby="sk-help" />
            <p id="sk-help" className="text-xs text-muted">6–24 bokstaver og tall. En egen kode er lettere å huske, men også lettere å gjette enn en tilfeldig. Unngå kundenavnet alene.</p>
            <button className="btn btn-outline btn-sm" disabled={pending || !customCode.trim()} onClick={() => {
              if (!confirm("Bytte til denne koden? Alle som har brukt den gamle koden må skrive inn den nye.")) return;
              setAccessMsg(""); setAccessResult(null);
              start(async () => {
                const r = await setCustomAccessCodeAction(customerId, customCode);
                setAccessResult(r);
                if (r.ok) { setCustomCode(""); setAccessMsg("Koden er byttet. Den gamle koden virker ikke lenger."); router.refresh(); }
              });
            }}>Bruk egen kode</button>
            <button className="btn btn-outline btn-sm" disabled={pending} onClick={() => {
              if (!confirm("Slå av kort lenke? Den korte lenken slutter å virke, og den lange lenken gir tilgang uten kode igjen.")) return;
              runAccess(() => clearSlugAccessAction(customerId), "Kort lenke er slått av.");
            }}>Slå av kort lenke</button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Gi kunden en lenke som er lett å huske, og en kode de skriver inn én gang. Lenken alene viser ingenting, så den er trygg å videresende.</p>
            <label htmlFor="sn" className="text-sm font-semibold">Adresse</label>
            <div className="flex items-center gap-1">
              <span className="text-sm text-muted" aria-hidden="true">/</span>
              <input id="sn" className="input !text-[13px]" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="kundenavn" autoComplete="off" spellCheck={false} />
            </div>
            <button className="btn btn-dark btn-sm" disabled={pending || !slug.trim()} onClick={() => {
              if (!confirm("Slå på kort lenke med kode? Den lange lenken vil da også kreve koden, så kunden må få koden av deg.")) return;
              runAccess(() => setSlugAccessAction(customerId, slug), "Kort lenke er slått på. Send kunden lenken og koden.");
            }}>Slå på kort lenke</button>
          </>
        )}
        {accessResult?.error && <p role="alert" className="text-sm font-semibold text-err">{accessResult.error}</p>}
        {accessMsg && <p role="status" className="text-sm font-semibold text-ok">{accessMsg}</p>}
      </section>

      <section className="card p-5">
        <h2 className="title text-lg mb-2">Dupliser</h2>
        <p className="text-sm text-muted mb-3">Kopierer innhold og pakker til en ny kunde med ny lenke. Forespørsler og historikk kopieres ikke.</p>
        <form action={duplicateAction.bind(null, customerId)}><ConfirmButton className="btn btn-outline btn-sm" message="Opprette en kopi av denne kunden? Kopien får samme innhold og må få et nytt navn før den kan publiseres.">Dupliser kunde</ConfirmButton></form>
      </section>
    </aside>
  );
}
