import { route } from '@forge/api';
import type {
  AdfDocument,
  AdfNode,
  CommentActionResult,
  CreatedSubtask,
  JiraIssueSummary,
  MitigationItem,
  RelatedIssue,
  RiskAssessment,
  SubtaskActionResult,
} from '../types';
import { type CallerMode, jiraRequest } from './http';
import { INCIDENT_TERMS, adfToText, containsAny, normaliseTitle, quoteExact, quoteQueryValue } from './text';

const SUBTASK_PREFIX = '[RunbookShield]';
const ISSUE_FIELDS = [
  'summary', 'description', 'issuetype', 'status', 'priority', 'labels', 'components', 'fixVersions',
  'assignee', 'reporter', 'project', 'created', 'updated', 'resolutiondate', 'subtasks',
];
const SEARCH_FIELDS = ['summary', 'issuetype', 'status', 'priority', 'created', 'resolutiondate', 'labels'];

interface RawUser { displayName?: string; accountId?: string }
interface RawNamed { id?: string; name?: string; key?: string }
interface RawIssueType extends RawNamed { subtask?: boolean }
interface RawStatus extends RawNamed { statusCategory?: { key?: string; name?: string } }
interface RawSubtask { key: string; fields?: { summary?: string } }

interface RawIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    description?: unknown;
    issuetype?: RawIssueType;
    status?: RawStatus;
    priority?: RawNamed | null;
    labels?: string[];
    components?: RawNamed[];
    fixVersions?: RawNamed[];
    assignee?: RawUser | null;
    reporter?: RawUser | null;
    project?: RawNamed;
    created?: string;
    updated?: string;
    resolutiondate?: string | null;
    subtasks?: RawSubtask[];
  };
}

interface SearchResponse { issues?: RawIssue[]; nextPageToken?: string }

let cachedBaseUrl: string | null = null;

/** Resolve the site base URL (e.g. https://acme.atlassian.net) for building links. */
export async function getSiteBaseUrl(mode: CallerMode): Promise<string> {
  if (cachedBaseUrl) return cachedBaseUrl;
  const res = await jiraRequest<{ baseUrl?: string }>(mode, route`/rest/api/3/serverInfo`);
  const base = res.ok && res.data?.baseUrl ? res.data.baseUrl.replace(/\/$/, '') : '';
  if (base) cachedBaseUrl = base;
  return base;
}

export function issueUrl(baseUrl: string, key: string): string {
  return `${baseUrl}/browse/${key}`;
}

function mapIssue(raw: RawIssue, baseUrl: string): JiraIssueSummary {
  const f = raw.fields;
  return {
    id: raw.id,
    key: raw.key,
    url: issueUrl(baseUrl, raw.key),
    summary: f.summary ?? '',
    descriptionText: adfToText(f.description).trim(),
    issueType: f.issuetype?.name ?? 'Unknown',
    issueTypeId: f.issuetype?.id ?? '',
    isSubtask: f.issuetype?.subtask === true,
    status: f.status?.name ?? 'Unknown',
    statusCategory: f.status?.statusCategory?.key ?? 'undefined',
    priority: f.priority?.name ?? 'None',
    labels: f.labels ?? [],
    components: (f.components ?? []).map((c) => c.name ?? '').filter((n) => n.length > 0),
    fixVersions: (f.fixVersions ?? []).map((v) => v.name ?? '').filter((n) => n.length > 0),
    assignee: f.assignee?.displayName ?? null,
    reporter: f.reporter?.displayName ?? null,
    projectKey: f.project?.key ?? '',
    projectId: f.project?.id ?? '',
    projectName: f.project?.name ?? '',
    created: f.created ?? '',
    updated: f.updated ?? '',
    resolutionDate: f.resolutiondate ?? null,
    subtaskKeys: (f.subtasks ?? []).map((s) => s.key),
  };
}

export async function getIssue(mode: CallerMode, issueKey: string): Promise<JiraIssueSummary> {
  const baseUrl = await getSiteBaseUrl(mode);
  const res = await jiraRequest<RawIssue>(
    mode,
    route`/rest/api/3/issue/${issueKey}?fields=${ISSUE_FIELDS.join(',')}`,
  );
  if (!res.ok || !res.data) {
    throw new Error(res.status === 404 ? `Issue ${issueKey} was not found or you do not have permission to view it.` : `Could not load ${issueKey}: ${res.errorText}`);
  }
  return mapIssue(res.data, baseUrl);
}

/** Run a JQL search using the enhanced search endpoint. Returns [] with a warning on failure. */
export async function searchIssues(
  mode: CallerMode,
  jql: string,
  maxResults: number,
): Promise<{ issues: RawIssue[]; error: string | null }> {
  const res = await jiraRequest<SearchResponse>(mode, route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: { jql, maxResults, fields: SEARCH_FIELDS },
  });
  if (!res.ok) return { issues: [], error: res.errorText };
  return { issues: res.data?.issues ?? [], error: null };
}

function isIncidentLike(typeName: string, summary: string): boolean {
  const t = typeName.toLowerCase();
  if (t.includes('incident') || t.includes('bug') || t.includes('problem') || t.includes('defect')) return true;
  return containsAny(summary, INCIDENT_TERMS).length > 0;
}

function toRelated(raw: RawIssue, baseUrl: string, matchReason: string): RelatedIssue {
  return {
    key: raw.key,
    url: issueUrl(baseUrl, raw.key),
    summary: raw.fields.summary ?? '',
    issueType: raw.fields.issuetype?.name ?? 'Unknown',
    status: raw.fields.status?.name ?? 'Unknown',
    statusCategory: raw.fields.status?.statusCategory?.key ?? 'undefined',
    priority: raw.fields.priority?.name ?? 'None',
    created: raw.fields.created ?? '',
    resolutionDate: raw.fields.resolutiondate ?? null,
    matchReason,
  };
}

export interface RelatedIssueBundle {
  related: RelatedIssue[];
  openHighPriority: RelatedIssue[];
  warnings: string[];
}

/**
 * Find historical issues that share vocabulary, labels or components with the current issue,
 * plus open high-priority bugs in the same project. Works on empty projects (returns []).
 */
export async function findRelatedIssues(mode: CallerMode, issue: JiraIssueSummary, keywords: string[]): Promise<RelatedIssueBundle> {
  const baseUrl = await getSiteBaseUrl(mode);
  const warnings: string[] = [];
  const byKey = new Map<string, RelatedIssue>();
  const self = quoteExact(issue.key);

  if (keywords.length > 0) {
    const textClause = keywords.map((k) => `text ~ ${quoteQueryValue(k)}`).join(' OR ');
    const jql = `key != ${self} AND (${textClause}) ORDER BY created DESC`;
    const { issues, error } = await searchIssues(mode, jql, 30);
    if (error) warnings.push(`Keyword history search failed: ${error}`);
    for (const raw of issues) {
      const shared = keywords.filter((k) => (raw.fields.summary ?? '').toLowerCase().includes(k));
      const reason = shared.length > 0 ? `Shares terms: ${shared.join(', ')}` : 'Text match on issue content';
      byKey.set(raw.key, toRelated(raw, baseUrl, reason));
    }
  }

  const tagClauses: string[] = [];
  if (issue.labels.length > 0) tagClauses.push(`labels in (${issue.labels.map(quoteExact).join(', ')})`);
  if (issue.components.length > 0 && issue.projectKey) {
    tagClauses.push(`(project = ${quoteExact(issue.projectKey)} AND component in (${issue.components.map(quoteExact).join(', ')}))`);
  }
  if (tagClauses.length > 0) {
    const jql = `key != ${self} AND (${tagClauses.join(' OR ')}) ORDER BY created DESC`;
    const { issues, error } = await searchIssues(mode, jql, 20);
    if (error) warnings.push(`Label/component search failed: ${error}`);
    for (const raw of issues) {
      if (!byKey.has(raw.key)) byKey.set(raw.key, toRelated(raw, baseUrl, 'Same label or component'));
    }
  }

  // Fallback for sites whose full-text index is empty or still building (e.g. freshly provisioned
  // demo sites): scan recent issues in the same project and match keywords locally.
  if (byKey.size < 3 && keywords.length > 0 && issue.projectKey) {
    const jql = `project = ${quoteExact(issue.projectKey)} AND key != ${self} ORDER BY created DESC`;
    const { issues, error } = await searchIssues(mode, jql, 100);
    if (error) warnings.push(`Project history scan failed: ${error}`);
    const scored = issues
      .map((raw) => ({ raw, shared: sharedTerms(raw.fields.summary ?? '', keywords) }))
      .filter((m) => m.shared.length > 0 && !byKey.has(m.raw.key))
      .sort((a, b) => b.shared.length - a.shared.length)
      .slice(0, 10);
    for (const { raw, shared } of scored) {
      byKey.set(raw.key, toRelated(raw, baseUrl, `Shares terms: ${shared.join(', ')}`));
    }
  }

  const openHighPriority: RelatedIssue[] = [];
  if (issue.projectKey) {
    const jql = `project = ${quoteExact(issue.projectKey)} AND key != ${self} AND statusCategory != Done ORDER BY priority DESC, created DESC`;
    const { issues, error } = await searchIssues(mode, jql, 30);
    if (error) warnings.push(`Open-work search failed: ${error}`);
    for (const raw of issues) {
      const priority = (raw.fields.priority?.name ?? '').toLowerCase();
      const highPriority = priority.includes('highest') || priority.includes('high') || priority.includes('critical') || priority.includes('blocker');
      if (highPriority && isIncidentLike(raw.fields.issuetype?.name ?? '', raw.fields.summary ?? '')) {
        openHighPriority.push(toRelated(raw, baseUrl, `Open ${raw.fields.priority?.name ?? ''} priority defect in ${issue.projectKey}`));
      }
    }
  }

  const related = [...byKey.values()]
    .sort((a, b) => {
      const ia = isIncidentLike(a.issueType, a.summary) ? 1 : 0;
      const ib = isIncidentLike(b.issueType, b.summary) ? 1 : 0;
      return ib - ia || b.created.localeCompare(a.created);
    })
    .slice(0, 15);

  return { related, openHighPriority: openHighPriority.slice(0, 10), warnings };
}

/** Keywords that appear in `text`, tolerating simple plural/suffix differences (payment ↔ payments). */
function sharedTerms(text: string, keywords: string[]): string[] {
  const tokens = text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  return keywords.filter((k) =>
    tokens.some((t) => {
      if (t === k) return true;
      const [short, long] = t.length < k.length ? [t, k] : [k, t];
      return short.length >= 5 && long.length - short.length <= 2 && long.startsWith(short);
    }),
  );
}

export function isIncidentRelated(issue: RelatedIssue): boolean {
  return isIncidentLike(issue.issueType, issue.summary);
}

interface ProjectIssueType { id: string; name: string; subtask: boolean; hierarchyLevel?: number }

async function findSubtaskIssueTypeId(mode: CallerMode, projectId: string): Promise<string | null> {
  const res = await jiraRequest<ProjectIssueType[]>(mode, route`/rest/api/3/issuetype/project?projectId=${projectId}`);
  if (res.ok && Array.isArray(res.data)) {
    const sub = res.data.find((t) => t.subtask || t.hierarchyLevel === -1);
    if (sub) return sub.id;
  }
  const meta = await jiraRequest<{ issueTypes?: ProjectIssueType[]; values?: ProjectIssueType[] }>(
    mode,
    route`/rest/api/3/issue/createmeta/${projectId}/issuetypes`,
  );
  const list = meta.data?.issueTypes ?? meta.data?.values ?? [];
  const sub = list.find((t) => t.subtask);
  return sub ? sub.id : null;
}

async function existingSubtaskTitles(mode: CallerMode, issueKey: string): Promise<Set<string>> {
  const titles = new Set<string>();
  const res = await jiraRequest<RawIssue>(mode, route`/rest/api/3/issue/${issueKey}?fields=subtasks`);
  for (const s of res.data?.fields.subtasks ?? []) {
    titles.add(normaliseTitle(s.fields?.summary ?? ''));
  }
  const { issues } = await searchIssues(mode, `parent = ${quoteExact(issueKey)}`, 100);
  for (const raw of issues) titles.add(normaliseTitle(raw.fields.summary ?? ''));
  return titles;
}

function mitigationDescription(item: MitigationItem, assessment: RiskAssessment): AdfDocument {
  return {
    type: 'doc',
    version: 1,
    content: [
      paragraph([text('Why: ', true), text(item.rationale)]),
      paragraph([
        text('Source: ', true),
        text(`RunbookShield assessment of ${assessment.issueKey} — ${assessment.level} risk (${assessment.score}/100) generated ${assessment.generatedAt}.`),
      ]),
    ],
  };
}

/**
 * Create one sub-task per mitigation, skipping any whose title already exists under the parent.
 */
export async function createMitigationSubtasks(
  mode: CallerMode,
  issue: JiraIssueSummary,
  assessment: RiskAssessment,
  onlyRequired: boolean,
): Promise<SubtaskActionResult> {
  const baseUrl = await getSiteBaseUrl(mode);
  const result: SubtaskActionResult = { issueKey: issue.key, created: [], skippedDuplicates: [], skippedReason: null };

  if (issue.isSubtask) {
    result.skippedReason = `${issue.key} is itself a sub-task, so Jira does not allow nested sub-tasks. Run RunbookShield on its parent instead.`;
    return result;
  }
  const items = assessment.mitigations.filter((m) => !onlyRequired || m.required);
  if (items.length === 0) {
    result.skippedReason = 'No mitigations to create for this risk level.';
    return result;
  }
  const subtaskTypeId = await findSubtaskIssueTypeId(mode, issue.projectId);
  if (!subtaskTypeId) {
    result.skippedReason = `Project ${issue.projectKey} has no sub-task issue type enabled. Ask a Jira admin to enable sub-tasks.`;
    return result;
  }

  const existing = await existingSubtaskTitles(mode, issue.key);
  const errors: string[] = [];
  for (const item of items) {
    if (existing.has(normaliseTitle(item.title))) {
      result.skippedDuplicates.push(item.title);
      continue;
    }
    const summary = `${SUBTASK_PREFIX} ${item.title}`.slice(0, 254);
    const res = await jiraRequest<{ id: string; key: string }>(mode, route`/rest/api/3/issue`, {
      method: 'POST',
      body: {
        fields: {
          project: { id: issue.projectId },
          parent: { key: issue.key },
          issuetype: { id: subtaskTypeId },
          summary,
          description: mitigationDescription(item, assessment),
          labels: ['runbookshield'],
        },
      },
    });
    if (res.ok && res.data) {
      const created: CreatedSubtask = { key: res.data.key, url: issueUrl(baseUrl, res.data.key), title: item.title };
      result.created.push(created);
      existing.add(normaliseTitle(item.title));
    } else {
      errors.push(`${item.title}: ${res.errorText}`);
    }
  }
  if (errors.length > 0 && result.created.length === 0) {
    throw new Error(`Could not create sub-tasks. ${errors[0]}`);
  }
  if (errors.length > 0) {
    result.skippedReason = `Some sub-tasks failed: ${errors.join(' | ')}`;
  }
  return result;
}

// ---------- ADF helpers ----------

export function text(value: string, bold = false, href?: string): AdfNode {
  const marks: Array<{ type: string; attrs?: Record<string, unknown> }> = [];
  if (bold) marks.push({ type: 'strong' });
  if (href) marks.push({ type: 'link', attrs: { href } });
  return marks.length > 0 ? { type: 'text', text: value, marks } : { type: 'text', text: value };
}

export function paragraph(content: AdfNode[]): AdfNode {
  return { type: 'paragraph', content };
}

export function heading(level: number, value: string): AdfNode {
  return { type: 'heading', attrs: { level }, content: [text(value)] };
}

export function bulletList(items: AdfNode[][]): AdfNode {
  return {
    type: 'bulletList',
    content: items.map((content) => ({ type: 'listItem', content: [paragraph(content)] })),
  };
}

export function panel(panelType: 'info' | 'note' | 'warning' | 'error' | 'success', content: AdfNode[]): AdfNode {
  return { type: 'panel', attrs: { panelType }, content };
}

export async function postComment(mode: CallerMode, issueKey: string, body: AdfDocument): Promise<CommentActionResult> {
  const baseUrl = await getSiteBaseUrl(mode);
  const res = await jiraRequest<{ id: string }>(mode, route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    body: { body },
  });
  if (!res.ok || !res.data) throw new Error(`Could not post comment on ${issueKey}: ${res.errorText}`);
  return {
    issueKey,
    commentId: res.data.id,
    url: `${issueUrl(baseUrl, issueKey)}?focusedCommentId=${res.data.id}`,
  };
}
