/**
 * Shared domain types for RunbookShield.
 * Everything here is serialisable so it can cross the resolver / Rovo / MCP boundaries.
 */

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SignalCategory =
  | 'PRIORITY'
  | 'ISSUE_TYPE'
  | 'CHANGE_SURFACE'
  | 'INCIDENT_HISTORY'
  | 'OPEN_BUGS'
  | 'RUNBOOK_COVERAGE'
  | 'TIMING'
  | 'OWNERSHIP'
  | 'DESCRIPTION_QUALITY';

/** Atlassian Document Format node (minimal, recursive). */
export interface AdfNode {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: AdfNode[];
}

export interface AdfDocument {
  type: 'doc';
  version: 1;
  content: AdfNode[];
}

/** Normalised Jira issue used by the risk engine and UI. */
export interface JiraIssueSummary {
  id: string;
  key: string;
  url: string;
  summary: string;
  descriptionText: string;
  issueType: string;
  issueTypeId: string;
  isSubtask: boolean;
  status: string;
  statusCategory: string;
  priority: string;
  labels: string[];
  components: string[];
  fixVersions: string[];
  assignee: string | null;
  reporter: string | null;
  projectKey: string;
  projectId: string;
  projectName: string;
  created: string;
  updated: string;
  resolutionDate: string | null;
  subtaskKeys: string[];
}

/** A related historical Jira issue (incident / bug / prior change). */
export interface RelatedIssue {
  key: string;
  url: string;
  summary: string;
  issueType: string;
  status: string;
  statusCategory: string;
  priority: string;
  created: string;
  resolutionDate: string | null;
  matchReason: string;
}

/** A Confluence page that is relevant as runbook / postmortem context. */
export interface ConfluenceDoc {
  id: string;
  title: string;
  url: string;
  spaceKey: string;
  spaceName: string;
  snippet: string;
  lastModified: string | null;
  kind: 'RUNBOOK' | 'POSTMORTEM' | 'ARCHITECTURE' | 'GENERAL';
}

export interface RiskSignal {
  id: string;
  category: SignalCategory;
  label: string;
  detail: string;
  /** Points contributed to the 0–100 score (may be negative for mitigating signals). */
  weight: number;
  evidence: EvidenceLink[];
}

export interface EvidenceLink {
  label: string;
  url: string;
  source: 'JIRA' | 'CONFLUENCE';
}

export interface MitigationItem {
  id: string;
  title: string;
  rationale: string;
  /** Signal ids that triggered this mitigation. */
  triggeredBy: string[];
  required: boolean;
}

export interface RiskAssessment {
  issueKey: string;
  score: number;
  level: RiskLevel;
  headline: string;
  signals: RiskSignal[];
  mitigations: MitigationItem[];
  keywords: string[];
  generatedAt: string;
}

/** Full context bundle returned to the issue panel, Rovo and MCP. */
export interface IssueContext {
  issue: JiraIssueSummary;
  relatedIssues: RelatedIssue[];
  docs: ConfluenceDoc[];
  assessment: RiskAssessment;
  warnings: string[];
}

export interface CreatedSubtask {
  key: string;
  url: string;
  title: string;
}

export interface SubtaskActionResult {
  issueKey: string;
  created: CreatedSubtask[];
  skippedDuplicates: string[];
  skippedReason: string | null;
}

export interface CommentActionResult {
  issueKey: string;
  commentId: string;
  url: string;
}

export interface RunbookSearchResult {
  query: string;
  docs: ConfluenceDoc[];
  warnings: string[];
}

/** Result type used by service functions that must never throw into the UI. */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
