import type { Content, PackageContent } from "@/lib/content";
import { DEFAULT_CTA, DEFAULT_GALLERY_TITLE, DEFAULT_INTRO, focusPosition, mailtoHref } from "@/lib/content";
import { formatAddonPrice, formatDate, formatPackagePrice } from "@/lib/format";
import { Logo } from "./Logo";
import { InquiryForm } from "./InquiryForm";
import { OpenFormButton, SelectPackageButton } from "./SelectPackageButton";
import { RequestDialog } from "./RequestDialog";
import { StickyCta } from "./StickyCta";
import { PrintButton } from "./PrintButton";
import { PrintTitle } from "./PrintTitle";
import { Gallery } from "./Gallery";
import { ArrowDown, CheckIcon } from "./Icons";

export interface CustomerPageProps {
  customerName: string;
  content: Content;
  versionId: string;
  versionNumber: number;
  publishedAt: Date | null;
  mediaUrl: (assetId: string) => string;
  token?: string; // undefined = forhåndsvisning/arkiv (skjema deaktivert)
  formDisabledReason?: string;
  emailConfigured?: boolean;
  /** Satt når automatisk sletting er slått på. Vises i personvernteksten. */
  retentionMonths?: number | null;
  /** Satt når forespørsler overføres til HubSpot. Vises i personvernteksten. */
  crmEnabled?: boolean;
}

function PackagePrice({ p, size }: { p: PackageContent; size: string }) {
  const price = formatPackagePrice(p);
  return (
    <div className="pkg-price">
      <p className="eyebrow">{price.label} · eks. mva.</p>
      <p className={`title leading-none whitespace-nowrap tabular-nums mt-2 ${size}`}>{price.amount}</p>
    </div>
  );
}

/**
 * Pakkekort. Radene (bilde, navn, pris, beskrivelse, innhold, knapp) deles med nabokortene via subgrid,
 * slik at priser, lister og knapper står på linje selv om tekstene har ulik lengde.
 */
function PackageCard({ p, index, mediaUrl }: { p: PackageContent; index: number; mediaUrl: (assetId: string) => string }) {
  const items = [p.coverage, p.images, p.usage, p.delivery].filter(Boolean);
  return (
    <li className="card pkg-card overflow-hidden">
      <div className={p.imageId ? "pkg-image relative aspect-[3/2] bg-ink" : ""}>
        {p.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(p.imageId)} alt={p.imageAlt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focusPosition(p.imageFocus) }} />
        )}
      </div>
      <div className="pkg-head px-6 pt-6 flex items-baseline justify-between gap-4">
        <h3 className="display text-lg min-w-0 break-words [overflow-wrap:anywhere]">{p.name}</h3>
        <span className="step-num text-muted" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
      </div>
      <div className="px-6 pt-5"><PackagePrice p={p} size="text-[34px]" /></div>
      <div className="px-6 pt-5">
        {p.description && <p className="pkg-desc pt-5 hairline text-[15px] text-muted">{p.description}</p>}
      </div>
      <div className="px-6 pt-5">
        {items.length > 0 && (
          <ul className="pkg-incl space-y-2.5 text-[15px]">
            {items.map((t) => (
              <li key={t} className="flex gap-3">
                <CheckIcon className="mt-[3px] h-[18px] w-[18px] shrink-0" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
        )}
        {p.priceNote && <p className="text-sm text-muted mt-5">{p.priceNote}</p>}
      </div>
      <div className="pkg-action px-6 pb-6 pt-7 self-end">
        <SelectPackageButton packageId={p.id} label="Forespør pakken" ariaLabel={`Forespør denne pakken – ${p.name}`} />
      </div>
    </li>
  );
}

/** Skreddersydd pakke: bred flate under de faste pakkene, slik at den ikke konkurrerer med prisene over. */
function CustomPackage({ p, index }: { p: PackageContent; index: number }) {
  const items = [p.coverage, p.images, p.usage, p.delivery].filter(Boolean);
  return (
    <li className="pkg-custom rounded-[20px] border border-ink p-6 md:p-8 grid gap-8 lg:grid-cols-[1fr_1.15fr_15rem] lg:gap-12 lg:items-center">
      <div className="min-w-0">
        <div className="flex items-baseline gap-4">
          <span className="step-num text-muted" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <h3 className="display text-lg min-w-0 [overflow-wrap:anywhere]">{p.name}</h3>
        </div>
        {p.description && <p className="pkg-desc mt-4 text-[15px]">{p.description}</p>}
      </div>
      {items.length > 0 && (
        <ul className="pkg-incl space-y-2.5 text-[15px]">
          {items.map((t) => (
            <li key={t} className="flex gap-3">
              <CheckIcon className="mt-[3px] h-[18px] w-[18px] shrink-0" />
              <span>{t}</span>
            </li>
          ))}
        </ul>
      )}
      <div>
        <PackagePrice p={p} size="text-[30px]" />
        {p.priceNote && <p className="text-sm text-muted mt-2">{p.priceNote}</p>}
        <div className="pkg-action mt-5">
          <SelectPackageButton packageId={p.id} label="Beskriv behovet ditt" ariaLabel={`Beskriv behovet ditt – ${p.name}`} />
        </div>
      </div>
    </li>
  );
}

const PKG_COLS: Record<number, string> = {
  1: "md:grid-cols-1", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4", 5: "sm:grid-cols-2 lg:grid-cols-3", 6: "sm:grid-cols-2 lg:grid-cols-3",
};

const steps = (contactName: string) => [
  { t: "Velg pakke", d: "Eller beskriv behovet ditt hvis du er usikker." },
  { t: "Send forespørsel", d: "Det tar omtrent to minutter." },
  { t: "Vi tar kontakt", d: `${contactName} avklarer tilgjengelighet og detaljer med deg.` },
];

/** Filnavn ved «Lagre som PDF», f.eks. «Chen Media - Prisliste OBOS - Prisliste V2026». */
export function pdfTitle(customerName: string, agreementLabel: string) {
  return ["Chen Media", `Prisliste ${customerName}`, agreementLabel].filter(Boolean).join(" - ");
}

export function CustomerPage(props: CustomerPageProps) {
  const { content, customerName } = props;
  const title = content.introTitle || `Eventfotografering for ${customerName}`;
  const hero = content.heroImageId ? props.mediaUrl(content.heroImageId) : null;
  const cta = content.ctaLabel || DEFAULT_CTA;
  const standard = content.packages.filter((p) => !p.custom);
  const custom = content.packages.filter((p) => p.custom);

  return (
    <div>
      <PrintTitle title={pdfTitle(customerName, content.agreementLabel)} />
      <a href="#hovedinnhold" className="skip-link">Hopp til innhold</a>
      <header className="print-head wrap flex items-center justify-between gap-4 py-6">
        <Logo height={40} />
        <p className="eyebrow text-right hidden sm:block print:block">Avtale for <span className="text-ink">{customerName}</span></p>
      </header>

      <main id="hovedinnhold">
        {/* Introduksjon */}
        <section id="hero" className="wrap pt-4 pb-10 md:pb-14" aria-labelledby="intro-title">
          <div className="grid gap-10 lg:gap-14 lg:grid-cols-[1.05fr_1fr] items-center">
            <div className="min-w-0">
              <p className="eyebrow mb-5">Prisavtale · eventfoto</p>
              <h1 id="intro-title" className="display hero-title">{title}</h1>
              <p className="ingress text-[17px] md:text-[18px] mt-6 max-w-[32rem]">{content.introText || DEFAULT_INTRO}</p>
              <div className="hero-actions mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                <OpenFormButton label={cta} testId="open-form" />
                <a href="#pakker" className="link font-semibold inline-flex items-center gap-1.5 min-h-[44px]">
                  Se pakker og priser <ArrowDown className="h-4 w-4" />
                </a>
              </div>
              {/* Fakta: en rolig linje i stedet for et eget kort */}
              <dl className="hero-facts mt-10 pt-6 hairline flex flex-wrap gap-x-10 gap-y-4">
                <div><dt className="eyebrow">Avtale</dt><dd className="font-semibold mt-1">{content.agreementLabel || "Utkast"}</dd></div>
                <div><dt className="eyebrow">Publisert</dt><dd className="font-semibold mt-1">{props.publishedAt ? formatDate(props.publishedAt) : "Ikke publisert"}</dd></div>
                <div><dt className="eyebrow">Kontaktperson</dt><dd className="font-semibold mt-1">{content.contactName || "Chen Media"}</dd></div>
              </dl>
            </div>

            <div className="hero-media relative aspect-[16/10] lg:aspect-[5/4] rounded-[28px] overflow-hidden border border-line bg-ink">
              {hero ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hero} fetchPriority="high" alt={content.heroImageAlt || `Bilde fra et event fotografert av Chen Media for ${customerName}`} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focusPosition(content.heroImageFocus) }} />
              ) : (
                <div role="img" aria-label="Plassholder for eventbilde" className="absolute inset-0">
                  {/* Krusedullen: stor og beskåret i hjørnet, 100 % hvit */}
                  <div className="absolute -right-[14%] -top-[16%] w-[42%] lg:w-[56%]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/brand/mark-white.png" alt="" aria-hidden="true" className="block h-auto w-full" />
                  </div>
                  <p className="display absolute left-5 bottom-5 lg:left-6 lg:bottom-6 text-white text-xl sm:text-2xl lg:text-3xl max-w-[12ch]">Vi fanger øyeblikkene</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Pakker */}
        <section id="pakker" className="packages-section wrap py-10 md:py-14 scroll-mt-6" aria-labelledby="pakker-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow mb-3">Deres avtalte pakker</p>
              <h2 id="pakker-title" className="section-title">Velg pakke</h2>
            </div>
            <p className="text-muted max-w-sm text-[15px]">Alle priser er oppgitt eks. mva. Ingen forpliktelse før du har fått bekreftelse fra oss.</p>
          </div>
          {standard.length > 0 && (
            <ul className={`pkg-grid mt-8 grid grid-cols-1 gap-x-4 ${PKG_COLS[Math.min(standard.length, 6)]}`}>
              {standard.map((p) => <PackageCard key={p.id} p={p} index={content.packages.indexOf(p)} mediaUrl={props.mediaUrl} />)}
            </ul>
          )}
          {custom.length > 0 && (
            <ul className="mt-4 grid gap-4">
              {custom.map((p) => <CustomPackage key={p.id} p={p} index={content.packages.indexOf(p)} />)}
            </ul>
          )}
        </section>

        {/* Bilder fra oppdrag */}
        {content.gallery.length > 0 && (
          <Gallery
            items={content.gallery.map((g) => ({ id: g.id, src: props.mediaUrl(g.imageId), alt: g.alt, caption: g.caption, position: focusPosition(g.focus) }))}
            title={content.galleryTitle || DEFAULT_GALLERY_TITLE}
          />
        )}

        {/* Tillegg og praktisk */}
        {(content.addons.length > 0 || content.practical.length > 0) && (
          <section className="addons-section wrap py-10 md:py-14 grid grid-cols-1 gap-5 md:grid-cols-5" aria-labelledby="tillegg-title">
            {content.addons.length > 0 && (
              <div className="addons-card card min-w-0 p-5 md:p-8 md:col-span-3">
                <p className="eyebrow mb-3">Ved behov</p>
                <h2 id="tillegg-title" className="section-title">Tillegg</h2>
                <table className="tbl mt-5 text-[15px]">
                  <caption className="sr-only">Tillegg og priser eks. mva.</caption>
                  <thead className="sr-only"><tr><th>Tillegg</th><th>Pris</th></tr></thead>
                  <tbody>
                    {content.addons.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <span className="font-semibold break-words">{a.name}</span>
                          {a.note && <span className="block text-sm text-muted">{a.note}</span>}
                        </td>
                        <td className="text-right sm:whitespace-nowrap mono-num text-[13px] sm:text-[14px]">{formatAddonPrice(a)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {content.practical.length > 0 && (
              <div className="practical-card min-w-0 p-5 md:p-8 md:col-span-2 rounded-[20px] bg-ink text-white on-dark flex flex-col">
                <p className="eyebrow eyebrow-dark mb-3">Godt å vite</p>
                <h2 className="section-title">Praktisk</h2>
                <ul className="mt-5 space-y-3 text-[15px]">
                  {content.practical.map((t) => (
                    <li key={t} className="flex gap-3">
                      <CheckIcon className="mt-[3px] h-[18px] w-[18px] shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-sm text-white/75 mt-6">Tillegg avklares i det endelige tilbudet. Skjemaet beregner ingen totalsum.</p>
                {content.contactEmail && (
                  <div className="practical-contact mt-auto pt-8">
                    <div className="border-t border-white/20 pt-5">
                      <p className="eyebrow eyebrow-dark">Spørsmål om avtalen?</p>
                      <p className="mt-2 text-[15px]">
                        Kontakt {content.contactName || "Chen Media"}:{" "}
                        <a href={mailtoHref(content.contactEmail)} className="underline underline-offset-4 decoration-accent decoration-2 break-all">{content.contactEmail}</a>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Slik går det til + oppfordring */}
        <section className="wrap py-10 md:py-14 no-print" aria-labelledby="steg-title">
          <div className="card p-6 md:p-10">
            <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-14 items-center">
              <div>
                <p className="eyebrow mb-3">Ingen hast?</p>
                <h2 id="steg-title" className="section-title">Bruk siden som prisliste</h2>
                <p className="ingress mt-4 text-[16px]">
                  Ikke alle trenger å booke med en gang. Når behovet er der, sender du en forespørsel herfra, så slipper du å lete etter e-poster.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <OpenFormButton label={cta} variant="dark" />
                  <PrintButton />
                </div>
              </div>
              <ol className="steps">
                {steps(content.contactName || "Chen Media").map((s, i) => (
                  <li key={s.t} className="flex gap-6 items-baseline py-5">
                    <span className="step-num text-accent-dark">{String(i + 1).padStart(2, "0")}</span>
                    <div>
                      <p className="title text-lg">{s.t}</p>
                      <p className="text-[15px] text-muted mt-1">{s.d}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer bg-ink text-white on-dark">
        <div className="footer-grid wrap py-12 grid gap-10 md:grid-cols-3">
          <div className="footer-brand">
            <Logo variant="white" height={38} />
            <p className="mt-4 text-sm text-white/80">Eventfoto og film for bedrifter.</p>
          </div>
          <div>
            <h2 className="eyebrow eyebrow-dark">Spørsmål? Kontakt {content.contactName || "Chen Media"}</h2>
            {content.contactEmail && (
              <p className="mt-3">
                <a href={mailtoHref(content.contactEmail)} className="underline underline-offset-4 decoration-accent decoration-2 break-all">{content.contactEmail}</a>
              </p>
            )}
            <p className="footer-version eyebrow eyebrow-dark mt-6">Avtaleversjon</p>
            <p className="footer-version mt-2 text-sm">
              {content.agreementLabel || "Utkast"}
              {props.publishedAt && <> · publisert {formatDate(props.publishedAt)}</>}
            </p>
            {content.validityText && <p className="mt-1 text-sm text-white/80">{content.validityText}</p>}
          </div>
          <div className="no-print">
            <h2 className="eyebrow eyebrow-dark">Personvern</h2>
            <p className="mt-3 text-sm text-white/85">
              Opplysningene du sender inn i skjemaet brukes til å følge opp fotobehovet ditt hos Chen Media.
              Kontaktadressen vises slik at du kan ta kontakt direkte. Har du spørsmål om hvordan opplysningene behandles,
              kan du skrive til oss.
              {props.crmEnabled ? " Opplysningene registreres også i Chen Medias kundesystem (HubSpot, datasenter i EU) slik at vi kan følge opp deg som kunde." : ""}
              {props.retentionMonths ? ` Opplysningene lagres i inntil ${props.retentionMonths} måneder etter at forespørselen er avsluttet, og du kan be oss slette dem tidligere.` : ""}
            </p>
          </div>
        </div>
      </footer>

      <StickyCta label={cta} />

      <RequestDialog customerName={customerName}>
        <InquiryForm
          token={props.token}
          versionId={props.versionId}
          packages={content.packages.map((p) => { const pr = formatPackagePrice(p); return { id: p.id, name: p.name, custom: p.custom, priceText: `${pr.label} ${pr.amount} eks. mva.` }; })}
          disabledReason={props.formDisabledReason}
          emailConfigured={!!props.emailConfigured}
          contactEmail={content.contactEmail}
          contactName={content.contactName || "Chen Media"}
        />
      </RequestDialog>
    </div>
  );
}
