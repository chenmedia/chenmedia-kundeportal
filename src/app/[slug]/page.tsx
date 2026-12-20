import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CustomerPage } from "@/components/CustomerPage";
import { AccessCodeForm } from "@/components/AccessCodeForm";
import { CUSTOMER_PAGE_METADATA } from "@/lib/customer-access";
import { accessCookieName, accessCookieValid, resolveSlug } from "@/server/customer-access";
import { emailConfigured } from "@/server/email";
import { inquiryRetentionMonths } from "@/server/retention";
import { hubspotConfigured } from "@/server/hubspot";
import { Analytics } from "@/components/Analytics";
import { accessCodeAnalyticsPath, customerAnalyticsPath } from "@/lib/analytics";

export const dynamic = "force-dynamic";
export const metadata = CUSTOMER_PAGE_METADATA;

/** Kort kundelenke. Uten tastet kode vises bare kodefeltet: ingen priser, pakker eller kundenavn i HTML-en. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pub = await resolveSlug(slug);
  if (!pub) notFound();
  const jar = await cookies();
  if (!accessCookieValid(jar.get(accessCookieName(pub.customerId))?.value, pub.customerId, pub.access)) {
    return (
      <>
        <AccessCodeForm slug={pub.access.slug} />
        <Analytics path={accessCodeAnalyticsPath(pub.access.slug)} />
      </>
    );
  }
  return (
    <>
      <CustomerPage
        customerName={pub.customerName}
        content={pub.content}
        versionId={pub.version.id}
        versionNumber={pub.version.number}
        publishedAt={pub.version.publishedAt}
        token={pub.token}
        mediaUrl={(id) => `/k/${pub.token}/media/${id}`}
        emailConfigured={emailConfigured()}
        retentionMonths={inquiryRetentionMonths()}
        crmEnabled={hubspotConfigured()}
      />
      <Analytics path={customerAnalyticsPath({ ...pub, slug: pub.access.slug })} />
    </>
  );
}
