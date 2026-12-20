import { notFound, redirect } from "next/navigation";
import { CUSTOMER_PAGE_METADATA } from "@/lib/customer-access";
import { CustomerPage } from "@/components/CustomerPage";
import { resolvePublished } from "@/server/customers";
import { emailConfigured } from "@/server/email";
import { inquiryRetentionMonths } from "@/server/retention";
import { hubspotConfigured } from "@/server/hubspot";
import { Analytics } from "@/components/Analytics";
import { customerAnalyticsPath } from "@/lib/analytics";

export const dynamic = "force-dynamic";
export const metadata = CUSTOMER_PAGE_METADATA;

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pub = await resolvePublished(token);
  if (!pub) notFound();
  // Med kort lenke og tilgangskode gir den lange lenken ikke tilgang alene: kunden sendes til siden som ber om koden.
  if (pub.access) redirect(`/${pub.access.slug}`);
  return (
    <>
      <CustomerPage
        customerName={pub.customerName}
        content={pub.content}
        versionId={pub.version.id}
        versionNumber={pub.version.number}
        publishedAt={pub.version.publishedAt}
        token={token}
        mediaUrl={(id) => `/k/${token}/media/${id}`}
        emailConfigured={emailConfigured()}
        retentionMonths={inquiryRetentionMonths()}
        crmEnabled={hubspotConfigured()}
      />
      <Analytics path={customerAnalyticsPath(pub)} />
    </>
  );
}
