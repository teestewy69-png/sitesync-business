import { findProjectByLeadId, updateLead } from "@/lib/store";
import { recordIntakeProject } from "./record-intake";
import type { IntakeConfigInput } from "./client-config";

export type IntakeSource =
  | "inquiry"
  | "subscribe"
  | "free_audit"
  | "free_book"
  | "giveaway";

export async function intakeToProject(
  source: IntakeSource,
  publicLabel: string,
  leadId?: string,
  monitoringInterest?: boolean,
  extras?: Omit<IntakeConfigInput, "label" | "source" | "monitoringInterest"> & {
    hostOrigin?: string | null;
  }
) {
  try {
    return await recordIntakeProject({
      source,
      label: publicLabel,
      leadId,
      monitoringInterest,
      ...extras,
    });
  } catch (err) {
    console.error("Factory intake project failed:", err);
    return null;
  }
}

/**
 * Ensure a captured lead also has a factory project, the same way subscribe
 * does. Idempotent: an already-linked project is reused, never duplicated,
 * so duplicate submissions backfill a missing project instead of stacking
 * new ones. Never throws — the saved lead stays the source of truth and a
 * failure only marks the lead project_pending for a later retry.
 */
export async function ensureLeadFactoryProject(input: {
  source: "free_audit" | "free_book" | "giveaway";
  label: string;
  leadId: string;
  extras?: Omit<IntakeConfigInput, "label" | "source" | "monitoringInterest"> & {
    hostOrigin?: string | null;
  };
}): Promise<string> {
  try {
    const linked = await findProjectByLeadId(input.leadId);
    if (linked) {
      await updateLead(input.leadId, { projectId: linked.id, linkageState: "linked" });
      return linked.id;
    }
    const project = await intakeToProject(
      input.source,
      input.label,
      input.leadId,
      false,
      input.extras
    );
    const projectId = project?.id || "";
    await updateLead(input.leadId, {
      ...(projectId ? { projectId } : {}),
      linkageState: projectId ? "linked" : "project_pending",
    });
    return projectId;
  } catch (err) {
    console.error(
      "Lead factory project link failed:",
      err instanceof Error ? `${err.name}: ${err.message}` : "unknown"
    );
    try {
      await updateLead(input.leadId, { linkageState: "project_pending" });
    } catch {
      // Lead already saved; linkage retry happens on the next submission.
    }
    return "";
  }
}
