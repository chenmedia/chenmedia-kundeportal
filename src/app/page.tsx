import { Logo } from "@/components/Logo";
import { LinkHelp } from "@/components/LinkHelp";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      <div className="wrap w-full py-8"><Logo height={44} /></div>
      <section className="wrap w-full flex-1 flex flex-col justify-center pb-24">
        <p className="eyebrow mb-4">Kundeportal</p>
        <h1 className="display text-4xl md:text-6xl max-w-3xl">Pakker og priser fra Chen Media</h1>
        <p className="ingress text-lg mt-6 max-w-xl">
          Her finner kundene våre sine personlige pakker og priser for eventfoto og film. Du kommer inn med lenken du har
          fått fra oss. Det finnes ingen innlogging.
        </p>
        <LinkHelp />
      </section>
    </main>
  );
}
