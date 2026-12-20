import { mailtoHref } from "@/lib/content";

/** Offentlig kontaktadresse når kunden ikke finner siden sin. Samme adresse som skjemaet faller tilbake til. */
export const PUBLIC_CONTACT_EMAIL = "kai@chenmedia.no";

const STEPS = [
  {
    title: "Åpne lenken direkte",
    body: "Trykk på lenken i e-posten eller meldingen fra oss i stedet for å skrive den av. Den er lang og lett å skrive feil.",
  },
  {
    title: "Sjekk at hele lenken er med",
    body: "Lange lenker deles noen ganger over to linjer. Mangler slutten, finner vi ikke siden din.",
  },
  {
    title: "Spør oss om en ny lenke",
    body: "Har lenken sluttet å virke, eller finner du den ikke igjen? Send oss en e-post, så hjelper vi deg.",
  },
];

/**
 * Hjelp til kunder som har havnet feil. Brukes på forsiden og på den nøytrale 404-siden.
 * Teksten må være lik uansett årsak (ugyldig, deaktivert eller upublisert), så den sier aldri hvorfor.
 */
export function LinkHelp() {
  return (
    <div className="mt-12 md:mt-16 max-w-4xl">
      <h2 className="eyebrow mb-5">Slik finner du siden din</h2>
      <ol className="grid gap-4 md:grid-cols-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="card p-6">
            <p className="mono-num text-accent-strong text-sm" aria-hidden="true">{String(i + 1).padStart(2, "0")}</p>
            <h3 className="title text-lg mt-3">{s.title}</h3>
            <p className="text-muted mt-2 text-[15px]">{s.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex flex-wrap gap-3">
        <a className="btn btn-accent" href={mailtoHref(PUBLIC_CONTACT_EMAIL)}>Kontakt Chen Media</a>
        <a className="btn btn-outline" href="https://chenmedia.no">Gå til chenmedia.no</a>
      </div>
      <p className="mt-4 text-sm text-muted">
        Eller skriv direkte til <a className="underline" href={mailtoHref(PUBLIC_CONTACT_EMAIL)}>{PUBLIC_CONTACT_EMAIL}</a>.
      </p>
    </div>
  );
}
