import FactoryShell from "@/components/factory/Shell";
import LeadStageSelect from "@/components/factory/LeadStageSelect";
import { LEAD_MAGNET_SOURCE } from "@/lib/lead-magnet";
import { FLIPRADAR_BOOK_SOURCE, FREE_BOOK_SOURCE } from "@/lib/free-book";
import { FREE_AUDIT_SOURCE } from "@/lib/audit-mail";
import { stageOf } from "@/lib/lead-stage";
import { ensureBlobsFromRequest, listInquiries, listLeads, listProjects, storeInfo } from "@/lib/store";
import { readWorkspace } from "@/lib/factory/workspace";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  ensureBlobsFromRequest({ headers: await headers() });
  const [leads, inquiries, projects] = await Promise.all([
    listLeads(),
    listInquiries(),
    listProjects(),
  ]);
  let linkedProjects = projects;
  try {
    const workspace = await readWorkspace();
    if (linkedProjects.length === 0) linkedProjects = workspace.intakeProjects;
  } catch (err) {
    console.warn(
      "Inbox workspace unavailable; showing CRM records only.",
      err instanceof Error ? err.name : "unknown"
    );
  }
  const store = storeInfo();
  const magnetLeads = leads.filter((lead) => lead.source === LEAD_MAGNET_SOURCE);
  const freeBookLeads = leads.filter((lead) => lead.source === FREE_BOOK_SOURCE);
  const flipRadarLeads = leads.filter((lead) => lead.source === FLIPRADAR_BOOK_SOURCE);
  const auditLeads = leads.filter((lead) => lead.source === FREE_AUDIT_SOURCE);

  return (
    <FactoryShell title="Private intake inbox">
      <p className="max-w-3xl text-sm text-slate-400">
        Name and email stay in the private store. Public pages and the case study never show this.
        SMTP is a follow-up channel, not the source of truth. Store: {store.backend}
        {store.durable ? " (durable)" : " (local development only — not safe on Netlify)"}
        {store.storeName === "sitesinc-crm-staging" ? " · staging blob store" : ""}.
      </p>

      <h2 className="mt-8 text-lg font-semibold">
        Lead magnet signups — New Business Website Starter Checklist ({magnetLeads.length})
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        People who asked for the free checklist on /start — the email list for future campaigns.{" "}
        <a
          className="text-brand-300 hover:underline"
          href="/api/factory/export?format=leads-csv"
        >
          Download this list as CSV
        </a>{" "}
        ·{" "}
        <a
          className="text-brand-300 hover:underline"
          href="/api/factory/export?format=leads-csv&source=all"
        >
          Download all leads as CSV
        </a>
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {magnetLeads.length === 0 ? (
          <li className="text-slate-500">No checklist signups yet.</li>
        ) : (
          magnetLeads.map((lead) => (
            <li key={lead.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{lead.name}</strong> · {lead.email}
              <span className="block text-slate-400">
                {lead.details || "business kind not given"}
                {lead.notificationState ? ` · checklist email ${lead.notificationState}` : ""}
                {lead.notificationError ? ` · ${lead.notificationError}` : ""}
                {lead.env === "staging" ? " · env staging" : ""} · {lead.createdAt}
              </span>
              <LeadStageSelect id={lead.id} stage={stageOf(lead)} who={lead.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">
        Lead magnet signups — What Your Web Builder Won&apos;t Tell You ({freeBookLeads.length})
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        People who asked for the free ebook on /free-book — comparison shoppers pricing a
        website.{" "}
        <a
          className="text-brand-300 hover:underline"
          href="/api/factory/export?format=leads-csv&source=lead-magnet-free-book"
        >
          Download this list as CSV
        </a>
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {freeBookLeads.length === 0 ? (
          <li className="text-slate-500">No ebook signups yet.</li>
        ) : (
          freeBookLeads.map((lead) => (
            <li key={lead.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{lead.name}</strong> · {lead.email}
              <span className="block text-slate-400">
                {lead.details || "business kind not given"}
                {lead.notificationState ? ` · ebook email ${lead.notificationState}` : ""}
                {lead.notificationError ? ` · ${lead.notificationError}` : ""}
                {lead.env === "staging" ? " · env staging" : ""} · {lead.createdAt}
              </span>
              <LeadStageSelect id={lead.id} stage={stageOf(lead)} who={lead.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">
        Lead magnet signups — Your First Flip, via FlipRadar ({flipRadarLeads.length})
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        People who asked for the free FlipRadar ebook on flipradar.co — captured cross-origin
        into this same store.{" "}
        <a
          className="text-brand-300 hover:underline"
          href="/api/factory/export?format=leads-csv&source=lead-magnet-flipradar"
        >
          Download this list as CSV
        </a>
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {flipRadarLeads.length === 0 ? (
          <li className="text-slate-500">No FlipRadar signups yet.</li>
        ) : (
          flipRadarLeads.map((lead) => (
            <li key={lead.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{lead.name}</strong> · {lead.email}
              <span className="block text-slate-400">
                {lead.details || "business kind not given"}
                {lead.notificationState ? ` · ebook email ${lead.notificationState}` : ""}
                {lead.notificationError ? ` · ${lead.notificationError}` : ""}
                {lead.env === "staging" ? " · env staging" : ""} · {lead.createdAt}
              </span>
              <LeadStageSelect id={lead.id} stage={stageOf(lead)} who={lead.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">
        Free website audit requests ({auditLeads.length})
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        People who asked for a free audit on /free-website-audit — the results and the free
        ebook go out by email; the audited site is in the details line.{" "}
        <a
          className="text-brand-300 hover:underline"
          href="/api/factory/export?format=leads-csv&source=free-audit"
        >
          Download this list as CSV
        </a>
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {auditLeads.length === 0 ? (
          <li className="text-slate-500">No audit requests yet.</li>
        ) : (
          auditLeads.map((lead) => (
            <li key={lead.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{lead.name}</strong> · {lead.email}
              <span className="block text-slate-400">
                {lead.details || "site not given"}
                {lead.notificationState ? ` · audit email ${lead.notificationState}` : ""}
                {lead.notificationError ? ` · ${lead.notificationError}` : ""}
                {lead.env === "staging" ? " · env staging" : ""} · {lead.createdAt}
              </span>
              <LeadStageSelect id={lead.id} stage={stageOf(lead)} who={lead.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">Checklist leads</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {leads.length === 0 ? (
          <li className="text-slate-500">No checklist leads yet.</li>
        ) : (
          leads.map((lead) => (
            <li key={lead.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{lead.name}</strong> · {lead.email}
              <span className="block text-slate-400">
                {lead.id} · project {lead.projectId || "unlinked"} · {lead.linkageState || "unknown"} ·
                monitoring {lead.monitoringInterest ? "yes" : "no"}
                {lead.notificationState ? ` · notify ${lead.notificationState}` : ""}
                {lead.notificationError ? ` · ${lead.notificationError}` : ""}
                {lead.goals ? ` · goals saved` : ""}
                {lead.details ? ` · details saved` : ""}
                {lead.env === "staging" ? " · env staging" : ""} · {lead.createdAt}
              </span>
              {lead.projectId ? (
                <a className="mt-2 inline-block text-xs text-brand-300 hover:underline" href={`/app/clients/${lead.projectId}`}>
                  Open in SiteGrow
                </a>
              ) : null}
              <LeadStageSelect id={lead.id} stage={stageOf(lead)} who={lead.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">Past product inquiries (shop removed Oct 5, 2026)</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {inquiries.length === 0 ? (
          <li className="text-slate-500">No past product inquiries.</li>
        ) : (
          inquiries.map((item) => (
            <li key={item.id} className="rounded-xl border border-white/10 px-4 py-3">
              <strong>{item.name}</strong> · {item.email} · {item.productName}
              <span className="block text-slate-400">
                {item.id}
                {item.env === "staging" ? " · env staging" : ""} · {item.createdAt}
              </span>
              <LeadStageSelect id={item.id} stage={stageOf(item)} who={item.name} />
            </li>
          ))
        )}
      </ul>

      <h2 className="mt-8 text-lg font-semibold">Internal project links</h2>
      <ul className="mt-3 space-y-2 text-sm text-slate-300">
        {linkedProjects.slice(0, 10).map((item) => (
          <li key={item.id} className="rounded-xl border border-white/10 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {item.id} · {item.label} · lead {item.leadId || "none"}
                {"monitoringInterest" in item
                  ? ` · monitoring ${item.monitoringInterest ? "yes" : "no"}`
                  : ""}
                {"businessName" in item && (item as { businessName?: string }).businessName
                  ? ` · ${(item as { businessName?: string }).businessName}`
                  : ""}
                {"templateId" in item && (item as { templateId?: string }).templateId
                  ? ` · template ${(item as { templateId?: string }).templateId}`
                  : ""}
                {"designStyleId" in item && (item as { designStyleId?: string }).designStyleId
                  ? ` · design ${(item as { designStyleId?: string }).designStyleId}`
                  : ""}
              </span>
              <span className="flex flex-wrap gap-3 text-xs">
                <a className="text-brand-300" href={`/app/clients/${item.id}`}>
                  Client build
                </a>
                <a className="text-brand-300" href={`/demo/client/${item.id}`}>
                  Preview
                </a>
              </span>
            </div>
            {projects.length > 0 ? (
              <LeadStageSelect id={item.id} stage={stageOf(item as { stage?: unknown })} who={item.label} />
            ) : null}
          </li>
        ))}
      </ul>
    </FactoryShell>
  );
}
