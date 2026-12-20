import { HelpRequestForm } from "./HelpRequestForm";

const STEPS = [
  {
    title: "Åpne lenken direkte",
    body: "Trykk på lenken i e-posten eller meldingen fra oss i stedet for å skrive den av. Lange lenker er lette å skrive feil.",
  },
  {
    title: "Sjekk at hele lenken er med",
    body: "Lange lenker deles noen ganger over to linjer. Mangler slutten, finner vi ikke siden din.",
  },
  {
    title: "Har du fått en kort lenke?",
    body: "Da trenger du også tilgangskoden du fikk sammen med lenken. Den skrives inn på siden lenken åpner.",
  },
];

/**
 * Hjelp til kunder som har havnet feil. Brukes på forsiden og på den nøytrale 404-siden.
 * Teksten må være lik uansett årsak (ugyldig, deaktivert eller upublisert), så den sier aldri hvorfor.
 */
export function LinkHelp() {
  return (
    <div className="mt-12 md:mt-16 grid gap-10 lg:grid-cols-[1fr_minmax(0,460px)] lg:gap-16 items-start">
      <div>
        <h2 className="eyebrow mb-5">Slik finner du siden din</h2>
        <ol className="grid gap-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[auto_1fr] gap-4">
              <span className="mono-num text-accent-strong text-sm pt-1" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="title text-lg">{s.title}</h3>
                <p className="text-muted mt-1 text-[15px] max-w-md">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-[15px] max-w-md">
          <span className="font-semibold">Fungerer det fortsatt ikke?</span> Send oss en beskjed i skjemaet, så hjelper vi deg.
        </p>
      </div>
      <HelpRequestForm />
    </div>
  );
}
