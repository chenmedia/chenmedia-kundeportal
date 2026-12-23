import { helpRequestList } from "@/server/queries";
import { requireAdmin } from "@/server/admin-auth";
import { formatDateTime } from "@/lib/format";
import { HELP_STATUS_LABELS } from "@/lib/help-request";
import { mailtoHref } from "@/lib/content";
import { EMAIL_STATUS } from "@/components/AdminBits";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteHelpRequestAction, retryHelpEmailAction, setHelpRequestStatusAction } from "../actions";

/** Henvendelser fra hjelpeskjemaet på forsiden og 404-siden: kunder som ikke finner kundesiden sin. */
export default async function HelpRequests() {
  await requireAdmin();
  const list = await helpRequestList();
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="display text-3xl">Henvendelser</h1>
        <p className="mt-2 text-muted max-w-2xl">
          Fra skjemaet på forsiden og på siden for ugyldige lenker. Dette er folk som ikke finner kundesiden sin. Finn
          kunden, kopier lenken og svar på e-post. Marker henvendelsen som håndtert når du har svart.
        </p>
      </div>
      {list.length === 0 ? <p className="card p-6 text-muted">Ingen henvendelser ennå.</p> : (
        <ul className="grid gap-4">
          {list.map((h) => {
            const failed = h.emailJobs.find((j) => j.status === "failed");
            return (
              <li key={h.id} className={`card p-5 ${h.status === "new" ? "!border-2 !border-ink" : ""}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`badge ${h.status === "new" ? "badge-fill" : ""}`}>{HELP_STATUS_LABELS[h.status] ?? h.status}</span>
                  <span className="text-sm text-muted">{formatDateTime(h.createdAt)}</span>
                  {failed && <span className="badge !border-err !text-err">E-postvarsel: {EMAIL_STATUS.failed}</span>}
                </div>
                <h2 className="title text-lg mt-3">{h.name}{h.company ? <span className="font-normal text-muted"> · {h.company}</span> : null}</h2>
                <p className="mt-1"><a className="link break-all" href={mailtoHref(h.email)}>{h.email}</a></p>
                {h.message && <p className="mt-3 whitespace-pre-wrap text-[15px] bg-cream/60 rounded-xl p-4">{h.message}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  {h.status === "new" ? (
                    <form action={setHelpRequestStatusAction.bind(null, h.id, "handled")}><button className="btn btn-dark btn-sm">Marker som håndtert</button></form>
                  ) : (
                    <form action={setHelpRequestStatusAction.bind(null, h.id, "new")}><button className="btn btn-outline btn-sm">Marker som ny</button></form>
                  )}
                  {failed && (
                    <form action={retryHelpEmailAction.bind(null, failed.id)}><button className="btn btn-outline btn-sm">Send e-postvarselet på nytt</button></form>
                  )}
                  <form action={deleteHelpRequestAction.bind(null, h.id)}>
                    <ConfirmButton className="btn btn-outline btn-sm" message="Slette henvendelsen? Dette kan ikke angres.">Slett</ConfirmButton>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
