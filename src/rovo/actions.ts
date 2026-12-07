import type { IssueContext } from '../types';
import { searchRunbooks } from '../services/confluenceService';
import { errorMessage } from '../services/http';
import { buildIssueContext, createSubtasksForIssue, normaliseIssueKey, postAuditCommentForIssue } from '../services/contextService';
import { extractKeywords } from '../services/text';

/**
 * Rovo action payload: action inputs are top-level properties; Rovo also injects a `context`
 * object describing where the agent was invoked (e.g. the Jira issue being viewed).
 */
export interface ActionPayload {
  [input: string]: unknown;
  context?: {
    cloudId?: string;
    moduleKey?: string;
    jira?: { issueKey?: string; issueId?: string; projectKey?: string };
    confluence?: { contentId?: string; spaceKey?: string };
  };
}

interface ActionError {
  success: false;
  error: string;
  hint: string;
}

function str(payload: ActionPayload, name: string): string | undefined {
  const v = payload[name];
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined;
}

function bool(payload: ActionPayload, name: string): boolean {
  const v = payload[name];
  return v === true || (typeof v === 'string' && v.toLowerCase() === 'true');
}

/** Issue key from explicit input first, then from the Jira page the user is looking at. */
function resolveIssueKey(payload: ActionPayload): string {
  const explicit = str(payload, 'issueKey');
  const fromContext = payload.context?.jira?.issueKey;
  if (!explicit && !fromContext) {
    throw new Error('No Jira issue key was provided and the agent was not opened from a Jira issue.');
  }
  return normaliseIssueKey(explicit ?? fromContext);
}

function failure(err: unknown): ActionError {
  return {
    success: false,
    error: errorMessage(err),
    hint: 'Ask the user for a valid Jira issue key (e.g. OPS-123) they have permission to view, then retry.',
  };
}

/** Compact, LLM-friendly view of the context (keeps the response well under Rovo limits). */
export function summariseContext(ctx: IssueContext): Record<string, unknown> {
  const a = ctx.assessment;
  return {
    success: true,
    issue: {
      key: ctx.issue.key,
      url: ctx.issue.url,
      summary: ctx.issue.summary,
      type: ctx.issue.issueType,
      status: ctx.issue.status,
      priority: ctx.issue.priority,
      assignee: ctx.issue.assignee ?? 'Unassigned',
      project: `${ctx.issue.projectName} (${ctx.issue.projectKey})`,
    },
    risk: {
      score: a.score,
      level: a.level,
      headline: a.headline,
      scoring: 'baseline 10 + sum of signal weights, clamped 0-100; LOW <25, MEDIUM <50, HIGH <75, CRITICAL >=75',
    },
    signals: a.signals.map((s) => ({
      weight: s.weight,
      label: s.label,
      detail: s.detail,
      evidence: s.evidence.map((e) => `${e.label} <${e.url}>`),
    })),
    mitigations: a.mitigations.map((m) => ({ title: m.title, required: m.required, why: m.rationale })),
    relatedIssues: ctx.relatedIssues.slice(0, 8).map((r) => ({
      key: r.key,
      url: r.url,
      summary: r.summary,
      type: r.issueType,
      status: r.status,
      reason: r.matchReason,
    })),
    confluenceDocs: ctx.docs.slice(0, 6).map((d) => ({ title: d.title, url: d.url, kind: d.kind, space: d.spaceKey, snippet: d.snippet })),
    searchKeywords: a.keywords,
    warnings: ctx.warnings,
  };
}

// ---------------- Rovo agent actions ----------------

export async function analyzeIssueContext(payload: ActionPayload): Promise<Record<string, unknown> | ActionError> {
  try {
    return summariseContext(await buildIssueContext('user', resolveIssueKey(payload)));
  } catch (err) {
    return failure(err);
  }
}

export async function createMitigationSubtasksAction(payload: ActionPayload): Promise<Record<string, unknown> | ActionError> {
  try {
    const { context, result } = await createSubtasksForIssue('user', resolveIssueKey(payload), bool(payload, 'onlyRequired'));
    return {
      success: true,
      issueKey: result.issueKey,
      riskLevel: context.assessment.level,
      riskScore: context.assessment.score,
      created: result.created.map((c) => ({ key: c.key, url: c.url, title: c.title })),
      skippedDuplicates: result.skippedDuplicates,
      note: result.skippedReason ?? (result.created.length === 0 ? 'All mitigation sub-tasks already existed.' : null),
    };
  } catch (err) {
    return failure(err);
  }
}

export async function logDecisionSummary(payload: ActionPayload): Promise<Record<string, unknown> | ActionError> {
  try {
    const decision = str(payload, 'decision') ?? null;
    const { context, result } = await postAuditCommentForIssue('user', resolveIssueKey(payload), decision, 'agent');
    return {
      success: true,
      issueKey: result.issueKey,
      commentUrl: result.url,
      riskLevel: context.assessment.level,
      riskScore: context.assessment.score,
    };
  } catch (err) {
    return failure(err);
  }
}

// ---------------- MCP tools (exposed via rovo:mcp) ----------------

export async function checkDeployContext(payload: ActionPayload): Promise<Record<string, unknown> | ActionError> {
  try {
    const ctx = await buildIssueContext('user', resolveIssueKey(payload));
    const summary = summariseContext(ctx);
    const a = ctx.assessment;
    const blocking = a.mitigations.filter((m) => m.required).map((m) => m.title);
    return {
      ...summary,
      deployRecommendation:
        a.level === 'CRITICAL'
          ? 'HOLD: resolve all required mitigations and get explicit approval before deploying.'
          : a.level === 'HIGH'
            ? 'PROCEED WITH CAUTION: complete required mitigations first.'
            : 'PROCEED: standard review and release checklist apply.',
      requiredBeforeDeploy: blocking,
    };
  } catch (err) {
    return failure(err);
  }
}

export async function searchServiceRunbooks(payload: ActionPayload): Promise<Record<string, unknown> | ActionError> {
  try {
    const query = str(payload, 'query') ?? str(payload, 'service');
    if (!query) throw new Error('A search query (service, component or topic name) is required.');
    const keywords = extractKeywords([query], 5);
    const spaceKey = str(payload, 'spaceKey') ?? payload.context?.confluence?.spaceKey;
    const result = await searchRunbooks('user', keywords.length > 0 ? keywords : [query.toLowerCase()], 10, spaceKey);
    return {
      success: true,
      query,
      keywordsUsed: keywords,
      results: result.docs.map((d) => ({
        title: d.title,
        url: d.url,
        kind: d.kind,
        space: `${d.spaceName} (${d.spaceKey})`,
        lastModified: d.lastModified,
        snippet: d.snippet,
      })),
      warnings: result.warnings,
      note: result.docs.length === 0 ? 'No matching runbooks found. Consider creating one in Confluence.' : null,
    };
  } catch (err) {
    return failure(err);
  }
}
