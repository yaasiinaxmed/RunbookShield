import type { AdfDocument, AdfNode, CommentActionResult, IssueContext, RiskLevel, SubtaskActionResult } from '../types';
import { searchRunbooks } from './confluenceService';
import type { CallerMode } from './http';
import {
  bulletList,
  createMitigationSubtasks,
  findRelatedIssues,
  getIssue,
  heading,
  isIncidentRelated,
  panel,
  paragraph,
  postComment,
  text,
} from './jiraService';
import { assessRisk, keywordsForIssue } from './riskEngine';

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;

/** Normalise and validate a Jira issue key coming from UI / Rovo / MCP input. */
export function normaliseIssueKey(value: unknown): string {
  const key = String(value ?? '').trim().toUpperCase();
  if (!ISSUE_KEY_PATTERN.test(key)) {
    throw new Error(`"${String(value ?? '')}" is not a valid Jira issue key (expected something like OPS-123).`);
  }
  return key;
}

/** Gather issue + Jira history + Confluence docs, then score. */
export async function buildIssueContext(mode: CallerMode, issueKey: string, now: Date = new Date()): Promise<IssueContext> {
  const issue = await getIssue(mode, issueKey);
  const keywords = keywordsForIssue(issue);
  const [history, confluence] = await Promise.all([
    findRelatedIssues(mode, issue, keywords),
    searchRunbooks(mode, keywords, 8),
  ]);
  const assessment = assessRisk({
    issue,
    relatedIssues: history.related,
    openHighPriority: history.openHighPriority,
    docs: confluence.docs,
    keywords,
    now,
    isIncidentRelated,
  });
  const warnings = [...history.warnings, ...confluence.warnings];
  if (keywords.length === 0) warnings.push('The issue summary had no searchable terms, so history matching was limited.');
  return { issue, relatedIssues: history.related, docs: confluence.docs, assessment, warnings };
}

export async function createSubtasksForIssue(mode: CallerMode, issueKey: string, onlyRequired: boolean): Promise<{ context: IssueContext; result: SubtaskActionResult }> {
  const context = await buildIssueContext(mode, issueKey);
  const result = await createMitigationSubtasks(mode, context.issue, context.assessment, onlyRequired);
  return { context, result };
}

const PANEL_FOR_LEVEL: Record<RiskLevel, 'success' | 'info' | 'warning' | 'error'> = {
  LOW: 'success',
  MEDIUM: 'info',
  HIGH: 'warning',
  CRITICAL: 'error',
};

/** Structured ADF audit comment capturing the risk decision and its evidence. */
export function buildAuditComment(context: IssueContext, decisionNote: string | null, author: 'panel' | 'agent'): AdfDocument {
  const a = context.assessment;
  const content: AdfNode[] = [
    panel(PANEL_FOR_LEVEL[a.level], [
      paragraph([text(`RunbookShield: ${a.level} risk (${a.score}/100)`, true)]),
      paragraph([text(a.headline)]),
    ]),
  ];
  if (decisionNote && decisionNote.trim().length > 0) {
    content.push(heading(4, 'Decision'));
    content.push(paragraph([text(decisionNote.trim().slice(0, 2000))]));
  }
  if (a.signals.length > 0) {
    content.push(heading(4, 'Signals'));
    content.push(
      bulletList(
        a.signals.map((s) => [
          text(`${s.weight > 0 ? '+' : ''}${s.weight} `, true),
          text(`${s.label} — ${s.detail}`),
        ]),
      ),
    );
  }
  const evidence = [
    ...context.relatedIssues.slice(0, 5).map((r) => ({ label: `${r.key} · ${r.summary}`, url: r.url, kind: 'Jira' })),
    ...context.docs.slice(0, 5).map((d) => ({ label: d.title, url: d.url, kind: 'Confluence' })),
  ].filter((e) => e.url.startsWith('http'));
  if (evidence.length > 0) {
    content.push(heading(4, 'Evidence'));
    content.push(bulletList(evidence.map((e) => [text(`${e.kind}: `), text(e.label, false, e.url)])));
  }
  if (a.mitigations.length > 0) {
    content.push(heading(4, 'Mitigation checklist'));
    content.push(bulletList(a.mitigations.map((m) => [text(m.required ? '[Required] ' : '[Recommended] ', true), text(m.title)])));
  }
  content.push(
    paragraph([
      text(
        `Logged by RunbookShield ${author === 'agent' ? 'Agent (Rovo)' : 'issue panel'} at ${a.generatedAt}. Score = baseline 10 + signal weights, clamped 0–100.`,
      ),
    ]),
  );
  return { type: 'doc', version: 1, content };
}

export async function postAuditCommentForIssue(
  mode: CallerMode,
  issueKey: string,
  decisionNote: string | null,
  author: 'panel' | 'agent',
): Promise<{ context: IssueContext; result: CommentActionResult }> {
  const context = await buildIssueContext(mode, issueKey);
  const result = await postComment(mode, issueKey, buildAuditComment(context, decisionNote, author));
  return { context, result };
}
