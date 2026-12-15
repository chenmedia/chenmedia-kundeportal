import Link from "next/link";
import { notFound } from "next/navigation";
import { customerForEditor } from "@/server/queries";
import { requireAdmin } from "@/server/admin-auth";
import { canonical, emptyContent, parseContent, publishWarnings } from "@/lib/content";
import { formatDateTime } from "@/lib/format";
import { getAdminCustomerLink } from "@/server/customers";
import { getAdminAccess } from "@/server/customer-access";
import { suggestSlug } from "@/lib/customer-access";
import { DraftEditor } from "@/components/DraftEditor";
import { CustomerControls } from "@/components/CustomerControls";
import { EditorStateProvider } from "@/components/EditorState";
import { CompanyContactCard } from "@/components/CompanyContactCard";

export default async function CustomerEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ gjenopprettet?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const restored = Number((await searchParams).gjenopprettet) || null;
  const c = await customerForEditor(id);
  if (!c) notFound();
  const content = c.draft ? parseContent(c.draft.content) : emptyContent();
  const differs = !c.currentVersion || canonical(content) !== canonical(parseContent(c.currentVersion.content)) || c.name !== c.currentVersion.customerName;
  const link = await getAdminCustomerLink(c.id);
  const access = await getAdminAccess(c.id);
  const status = !c.active ? "Deaktivert" : c.currentVersion ? "Publisert" : "Ikke publisert";

  return (
    <div className="grid gap-6">
      <div>
        <Link href="/admin" className="link text-sm">← Til kundene</Link>
        <div className="flex flex-wrap items-center gap-4 mt-3">
          <h1 className="display text-3xl">{c.name}</h1>
          <span className="badge">{status}</span>
        </div>
        <p className="mt-1 text-muted">
          {c.currentVersion ? <>Aktiv versjon v{c.currentVersion.number} ({c.currentVersion.label}), publisert {formatDateTime(c.currentVersion.publishedAt)}.</> : "Ingenting er publisert ennå."}
        </p>
      </div>

      {restored && (
        <p role="status" className="card p-4 font-semibold">
          Utkastet er erstattet med innholdet i versjon {restored}. Ingenting er publisert, og den aktive versjonen er uendret.
        </p>
      )}

      <CompanyContactCard customerId={c.id} contact={{ contactName: c.contactName, contactEmail: c.contactEmail, contactPhone: c.contactPhone }} />

      <EditorStateProvider>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px] items-start">
        <DraftEditor
          customerId={c.id}
          initialName={c.name}
          needsRename={c.needsRename}
          initialContent={content}
          draftUpdatedAt={c.draft?.updatedAt.toISOString() ?? null}
          assets={c.assets.map((a) => ({ id: a.id, name: a.originalName, width: a.width, height: a.height }))}
        />
        <CustomerControls
          customerId={c.id}
          link={link}
          access={access}
          suggestedSlug={suggestSlug(c.name)}
          active={c.active}
          published={!!c.currentVersion}
          differs={differs}
          versionNumber={c.currentVersion?.number ?? null}
          warnings={publishWarnings(content)}
        />
      </div>
      </EditorStateProvider>
    </div>
  );
}
