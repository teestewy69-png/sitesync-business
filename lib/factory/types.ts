export const FACTORY_PROJECT_ID = "sitesinc-growth-case-study";

export type StageStatus =
  | "not_started"
  | "in_progress"
  | "blocked"
  | "ready_for_review"
  | "approved"
  | "complete";

export type StageKey =
  | "research"
  | "blueprint"
  | "content_briefs"
  | "content_drafting"
  | "human_approval"
  | "technical_seo"
  | "staging_build"
  | "production_deployment"
  | "indexing_submission"
  | "backlink_authority"
  | "monitoring_reporting";

export type IndexingState =
  | "not_submitted"
  | "submitted"
  | "discovered"
  | "crawled"
  | "indexed"
  | "excluded_error";

export type BriefStatus = "draft" | "ready_for_review" | "approved" | "rejected";

export type PageStatus =
  | "planned"
  | "brief_required"
  | "drafting"
  | "ready_for_review"
  | "approved"
  | "staged"
  | "published"
  | "rolled_back";

export type BacklinkStatus = "active" | "lost" | "pending";

export type ConversionSeverity = "ok" | "warning" | "launch_blocking";

export type FactoryStage = {
  key: StageKey;
  order: number;
  name: string;
  status: StageStatus;
  requiredInputs: string[];
  artifacts: string[];
  operatorApproval: boolean;
  approvedBy: string;
  approvedAt: string;
  completedAt: string;
  notes: string;
};

export type HeadingMap = {
  h1: string[];
  h2: string[];
  h3: string[];
};

export type PageAudit = {
  url: string;
  path: string;
  statusCode: number | null;
  title: string;
  metaDescription: string;
  canonical: string;
  robots: string;
  wordCount: number;
  headings: HeadingMap;
  schemaTypes: string[];
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  images: { src: string; alt: string }[];
  missingAlt: number;
  internalLinks: string[];
  externalLinks: string[];
  forms: { action: string; method: string; fields: string[] }[];
  ttfbMs: number | null;
  bytes: number | null;
  error: string;
  /** How the crawler found this page (discovery crawls only). */
  discoveredVia?: "seed" | "sitemap" | "link";
  /** First ~600 chars of visible body text (scripts/nav stripped), for grounding drafts in real copy. */
  excerpt?: string;
};

export type BrokenLink = {
  from: string;
  href: string;
  status: number | null;
  error: string;
};

export type BaselineSnapshot = {
  id: string;
  projectId: string;
  siteId?: string;
  capturedAt: string;
  origin: string;
  source: "live_production" | "local" | "manual";
  pageInventory: PageAudit[];
  robotsTxt: { url: string; ok: boolean; body: string; error: string };
  sitemap: { url: string; ok: boolean; urls: string[]; error: string };
  canonicalSummary: { path: string; canonical: string; matches: boolean }[];
  internalLinkSummary: { uniqueTargets: number; total: number };
  brokenLinks: BrokenLink[];
  performance: {
    method: string;
    pagesTimed: number;
    avgTtfbMs: number | null;
    lighthouse: "not_run";
    note: string;
  };
  indexing: {
    configured: boolean;
    source: string;
    lastChecked: string;
    note: string;
  };
  analytics: {
    configured: boolean;
    source: string;
    lastChecked: string;
    note: string;
  };
  intakeFormHealth: {
    checklistEndpoint: ConversionSeverity;
    /** Legacy: older stored baselines have it. /api/inquiry was removed with the shop (2026-10-05); not set anymore. */
    inquiryEndpoint?: ConversionSeverity;
    storeWritable: boolean;
    smtpConfigured: boolean;
    notes: string[];
    launchBlocking: boolean;
  };
  screenshots: ScreenshotRef[];
  secretsRedacted: true;
};

export type ScreenshotRef = {
  id: string;
  viewport: "desktop" | "mobile";
  label: string;
  url: string;
  uploadedAt: string;
};

export type TopicCluster = {
  id: string;
  topic: string;
  intent: string;
  hubPath: string;
  supporting: string[];
  notes: string;
};

export type BlueprintPage = {
  slug: string;
  path: string;
  title: string;
  purpose: string;
  clusterId: string;
  existing: boolean;
  thinDoorwayRisk: "none" | "watched";
};

export type ContentBrief = {
  id: string;
  slug: string;
  title: string;
  status: BriefStatus;
  searchIntent: string;
  competitorUrls: string[];
  wordCountGuidance: { min: number; max: number; note: string };
  headings: string[];
  recurringTopics: string[];
  gaps: string[];
  outline: string[];
  citations: string[];
  notes: string;
  approvedBy: string;
  approvedAt: string;
};

export type FactoryPage = {
  slug: string;
  path: string;
  title: string;
  metaDescription: string;
  status: PageStatus;
  briefId: string;
  wordCount: number;
  /** General factory feature: article length window check (1,500-word floor, 3,000 cap; short pages keep their window). */
  lengthCheck?: import("./content-length").ContentLengthCheck;
  /** Client drafts: business facts (price, phone, address) checked against project config. */
  factCheck?: import("./client-checks").FactCheck;
  headings: string[];
  body: string;
  noindex: boolean;
  approvedBy: string;
  approvedAt: string;
  publishedAt: string;
  /**
   * Client workspaces only. "operator" = client copy supplied by an operator (set-client-page-copy):
   * template rebuilds never overwrite it; it still needs approval like any draft. Absent = template draft.
   */
  source?: "template" | "operator";
  /** When / by whom the operator copy was last saved. */
  copyUpdatedAt?: string;
  copyUpdatedBy?: string;
};

export type IndexingRecord = {
  path: string;
  url: string;
  state: IndexingState;
  lastChecked: string;
  source: string;
  notes: string;
};

export type BacklinkRecord = {
  id: string;
  referringDomain: string;
  destinationUrl: string;
  anchor: string;
  relevance: string;
  qualityNotes: string;
  acquisitionMethod: string;
  discoveredDate: string;
  status: BacklinkStatus;
};

export type ConversionCheck = {
  id: string;
  label: string;
  severity: ConversionSeverity;
  ok: boolean;
  detail: string;
  lastRun: string;
};

export type ConversionEvent = {
  id: string;
  type:
    | "cta_click"
    | "intake_start"
    | "intake_success"
    | "email_notification"
    | "internal_project"
    | "mobile_complete";
  path: string;
  createdAt: string;
  meta: string;
};

export type DeploymentRecord = {
  id: string;
  environment: "staging" | "production" | "rollback";
  createdAt: string;
  approvedBy: string;
  notes: string;
  snapshot: {
    pageSlugs: string[];
    productionLive: boolean;
  };
};

export type FactoryProject = {
  id: string;
  name: string;
  internal: boolean;
  brand: string;
  productionUrl: string;
  stagingPath: string;
  productionProtected: true;
  createdAt: string;
  notes: string;
};

export type PreflightReport = {
  generatedAt: string;
  stagingNoindex: boolean;
  productionProtected: true;
  items: {
    area: string;
    status: "pass" | "watch" | "fail";
    detail: string;
  }[];
};

export type StudyCheckpoint = {
  day: 0 | 30 | 60 | 90;
  label: string;
  dueDate: string;
  status: "scheduled" | "complete" | "missed";
  capturedAt: string;
  notes: string;
  evidence: string[];
};

export type IntakeProject = {
  id: string;
  source: "inquiry" | "subscribe" | "factory_intake" | "free_audit" | "free_book" | "giveaway";
  createdAt: string;
  label: string;
  factoryProjectId: string;
  leadId?: string;
  monitoringInterest?: boolean;
};

export type VisibleGap = {
  id: string;
  area: string;
  owner: "operator" | "google" | "system";
  status: "open" | "blocked" | "done";
  detail: string;
};

export type ChecklistSectionStatus = "not_started" | "in_progress" | "complete";

export type ChecklistFinalDecision =
  | ""
  | "good_enough"
  | "cleanup_pass"
  | "major_fix";

export type ChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
};

export type ChecklistSection = {
  id: string;
  title: string;
  href?: string;
  status: ChecklistSectionStatus;
  notes: string;
  items: ChecklistItem[];
};

export type OperatorChecklist = {
  projectId: string;
  projectName: string;
  updatedAt: string;
  finalDecision: ChecklistFinalDecision;
  sections: ChecklistSection[];
};


export type ClientReferenceBaseline = {
  id: string;
  origin: string;
  capturedAt: string;
  pagesOk: number;
  pagesTotal: number;
  label: string;
};

export type ClientBaselineAutoStatus =
  | "pending"
  | "captured"
  | "limited"
  | "failed"
  | "missing"
  | "stale";

export type ClientBaselineAutomation = {
  status: ClientBaselineAutoStatus;
  reason?: string;
  capturedAt?: string;
  pagesOk?: number;
  pagesTotal?: number;
  baselineId?: string;
  stale?: boolean;
  lastAttemptAt?: string;
  hostOrigin?: string;
  /** Set when drafts/design/details change. A capture newer than this clears the need to recapture. */
  recaptureRequestedAt?: string;
};

export type ClientDraftsAutomation = {
  seeded: boolean;
  seededAt?: string;
  pageCount: number;
};

export type ClientCompetitorAutomation = {
  status: "needs_search_provider" | "manual" | "filled";
  detail: string;
  provider?: string;
};

export type ClientAutomationState = {
  baseline: ClientBaselineAutomation;
  drafts: ClientDraftsAutomation;
  competitors: ClientCompetitorAutomation;
  stagesAutoAppliedAt?: string;
};
export type ClientWorkspaceContext = {
  clientProjectId: string;
  mode?: "client" | "flip";
  businessName: string;
  niche: string;
  city: string;
  state: string;
  designStyleId: string;
  templateId: string;
  email?: string;
  phone?: string;
  primaryGoal?: string;
  contactName?: string;
  offer?: string;
  pricingNote?: string;
  domain?: string;
};

export type FactoryWorkspace = {
  project: FactoryProject;
  stages: FactoryStage[];
  clusters: TopicCluster[];
  blueprint: BlueprintPage[];
  briefs: ContentBrief[];
  pages: FactoryPage[];
  indexing: IndexingRecord[];
  backlinks: BacklinkRecord[];
  conversions: {
    lastRun: string;
    checks: ConversionCheck[];
    events: ConversionEvent[];
    launchBlocking: boolean;
  };
  deployments: DeploymentRecord[];
  screenshots: ScreenshotRef[];
  intakeProjects: IntakeProject[];
  study: {
    startedAt: string;
    horizonDays: 90;
    checkpoints: StudyCheckpoint[];
  };
  visibleGaps: VisibleGap[];
  latestBaselineId: string;
  latestBaselineBySite?: Record<string, string>;
  productionLive: boolean;
  rollbackOf: string;
  productionRelease: {
    selected: string[];
    approvedBy: string;
    approvedAt: string;
    notes: string;
    homepageReplaced: false;
  };
  /** Present on per-client workspaces; absent on Sitesinc growth case study. */
  clientContext?: ClientWorkspaceContext;
  /**
   * Reference crawls of sites other than the client preview (e.g. the client's current live site as a "before").
   * Stored as normal baselines but never become latestBaselineId and never change preview baseline status.
   */
  clientReferenceBaselines?: ClientReferenceBaseline[];
  /** Automation status for operator UI (baseline/drafts/competitors/stages). */
  clientAutomation?: ClientAutomationState;
  /** Client-supplied assets (uploaded images) and the structured artwork list (client workspaces only). */
  clientContent?: ClientContent;
};

export type ClientAssetRole = "work" | "artist-photo" | "logo" | "icon" | "share" | "other";

/** Metadata of an uploaded client image. Bytes live in the store at `key` (Blobs on Netlify, ./data locally). */
export type ClientAsset = {
  id: string;
  /** Store file name: <id>.<ext> */
  filename: string;
  key: string;
  contentType: string;
  bytes: number;
  sha256: string;
  /** Original upload name (used by the importer to skip re-uploads). */
  sourceName: string;
  alt: string;
  role: ClientAssetRole;
  uploadedAt: string;
  uploadedBy: string;
};

export type ArtworkAvailability =
  | "available"
  | "reserved"
  | "sold"
  | "private_collection"
  | "not_for_sale"
  | "unknown";

/** One work in the artist template's structured list. Every field is optional except the id. */
export type ClientArtwork = {
  id: string;
  title?: string;
  series?: string;
  medium?: string;
  year?: string;
  size?: string;
  availability?: ArtworkAvailability;
  /** ClientAsset id. */
  imageId?: string;
  featured?: boolean;
  /** Only kept / shown when the client's pricing note says prices are listed publicly. */
  price?: string;
};

export type ClientContent = {
  assets: ClientAsset[];
  artworks: ClientArtwork[];
  updatedAt: string;
};
