import { Logo } from "@/components/Logo";
import { LinkHelp } from "@/components/LinkHelp";

/** Nøytral 404: lik for ugyldig, deaktivert og upublisert lenke. Sier aldri hvilken av dem det er. */
export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col">
      <div className="wrap w-full py-8"><Logo height={40} /></div>
      <section className="wrap w-full flex-1 flex flex-col justify-center pb-24">
        <p className="eyebrow mb-4">Siden finnes ikke</p>
        <h1 className="display text-3xl md:text-5xl max-w-2xl">Denne kundesiden er ikke tilgjengelig</h1>
        <p className="ingress text-lg mt-6 max-w-xl">
          Lenken kan være skrevet feil, mangle en del, eller ikke lenger være i bruk.
        </p>
        <LinkHelp />
      </section>
    </main>
  );
}
