import type {
  ConfluenceDoc,
  EvidenceLink,
  JiraIssueSummary,
  MitigationItem,
  RelatedIssue,
  RiskAssessment,
  RiskLevel,
  RiskSignal,
} from '../types';
import { RISK_VOCABULARY, containsAny, extractKeywords } from './text';

export interface RiskInputs {
  issue: JiraIssueSummary;
  relatedIssues: RelatedIssue[];
  openHighPriority: RelatedIssue[];
  docs: ConfluenceDoc[];
  keywords: string[];
  now: Date;
  isIncidentRelated: (issue: RelatedIssue) => boolean;
}

const BASELINE = 10;

export const LEVEL_THRESHOLDS: ReadonlyArray<{ level: RiskLevel; min: number }> = [
  { level: 'CRITICAL', min: 75 },
  { level: 'HIGH', min: 50 },
  { level: 'MEDIUM', min: 25 },
  { level: 'LOW', min: 0 },
];

export function levelForScore(score: number): RiskLevel {
  return (LEVEL_THRESHOLDS.find((t) => score >= t.min) ?? { level: 'LOW' as RiskLevel }).level;
}

export function keywordsForIssue(issue: JiraIssueSummary): string[] {
  return extractKeywords([issue.summary, issue.labels.join(' '), issue.components.join(' '), issue.descriptionText.slice(0, 600)], 6);
}

function jiraLink(i: RelatedIssue): EvidenceLink {
  return { label: `${i.key}: ${i.summary}`, url: i.url, source: 'JIRA' };
}

function docLink(d: ConfluenceDoc): EvidenceLink {
  return { label: d.title, url: d.url, source: 'CONFLUENCE' };
}

function prioritySignal(issue: JiraIssueSummary): RiskSignal | null {
  const p = issue.priority.toLowerCase();
  let weight = 0;
  if (p.includes('highest') || p.includes('blocker') || p.includes('critical')) weight = 20;
  else if (p.includes('high')) weight = 12;
  else if (p.includes('medium')) weight = 5;
  else if (p.includes('lowest')) weight = -3;
  if (weight === 0) return null;
  return {
    id: 'priority',
    category: 'PRIORITY',
    label: `Priority: ${issue.priority}`,
    detail:
      weight >= 12
        ? `${issue.priority} priority work has a larger blast radius and more time pressure if it goes wrong.`
        : weight > 0
          ? `${issue.priority} priority — normal delivery pressure.`
          : 'Lowest priority work, reduced urgency pressure.',
    weight,
    evidence: [],
  };
}

function issueTypeSignal(issue: JiraIssueSummary): RiskSignal | null {
  const t = issue.issueType.toLowerCase();
  let weight = 0;
  let detail = '';
  if (t.includes('incident') || t.includes('problem')) {
    weight = 12;
    detail = 'Incident / problem work is usually shipped under time pressure.';
  } else if (t.includes('bug') || t.includes('defect')) {
    weight = 8;
    detail = 'Bug fixes change existing behaviour and can regress adjacent paths.';
  } else if (t.includes('change') || t.includes('release') || t.includes('deploy')) {
    weight = 8;
    detail = 'Explicit change / release record — production impact expected.';
  } else if (t.includes('epic')) {
    weight = 4;
    detail = 'Epic-level scope bundles many changes.';
  }
  if (weight === 0) return null;
  return { id: 'issue-type', category: 'ISSUE_TYPE', label: `Type: ${issue.issueType}`, detail, weight, evidence: [] };
}

function changeSurfaceSignals(issue: JiraIssueSummary): RiskSignal[] {
  const haystack = [issue.summary, issue.descriptionText, issue.labels.join(' '), issue.components.join(' ')].join(' ');
  const signals: RiskSignal[] = [];
  let total = 0;
  for (const group of RISK_VOCABULARY) {
    const hits = containsAny(haystack, group.terms);
    if (hits.length === 0) continue;
    const weight = Math.min(group.weight, 25 - total);
    if (weight < 3) break;
    total += weight;
    signals.push({
      id: `surface-${group.theme.toLowerCase().replace(/[^a-z]+/g, '-')}`,
      category: 'CHANGE_SURFACE',
      label: group.theme,
      detail: `Mentions ${hits.slice(0, 5).map((h) => `"${h}"`).join(', ')}.`,
      weight,
      evidence: [],
    });
  }
  return signals;
}

function historySignals(inputs: RiskInputs): RiskSignal[] {
  const incidents = inputs.relatedIssues.filter(inputs.isIncidentRelated);
  const signals: RiskSignal[] = [];
  if (incidents.length > 0) {
    signals.push({
      id: 'incident-history',
      category: 'INCIDENT_HISTORY',
      label: `${incidents.length} related incident/bug${incidents.length === 1 ? '' : 's'} in history`,
      detail: 'Past failures touching the same area are the strongest predictor of the next one.',
      weight: Math.min(incidents.length * 6, 24),
      evidence: incidents.slice(0, 5).map(jiraLink),
    });
  }
  const postmortems = inputs.docs.filter((d) => d.kind === 'POSTMORTEM');
  if (postmortems.length > 0) {
    signals.push({
      id: 'postmortems',
      category: 'INCIDENT_HISTORY',
      label: `${postmortems.length} related postmortem/incident page${postmortems.length === 1 ? '' : 's'}`,
      detail: 'Confluence holds lessons learned from previous failures in this area.',
      weight: Math.min(postmortems.length * 4, 8),
      evidence: postmortems.slice(0, 3).map(docLink),
    });
  }
  if (inputs.openHighPriority.length > 0) {
    signals.push({
      id: 'open-bugs',
      category: 'OPEN_BUGS',
      label: `${inputs.openHighPriority.length} open high-priority defect${inputs.openHighPriority.length === 1 ? '' : 's'} in ${inputs.issue.projectKey}`,
      detail: 'Shipping on top of unresolved high-priority defects compounds risk and muddies triage.',
      weight: Math.min(inputs.openHighPriority.length * 4, 12),
      evidence: inputs.openHighPriority.slice(0, 5).map(jiraLink),
    });
  }
  return signals;
}

function coverageSignal(inputs: RiskInputs, hasSurfaceRisk: boolean): RiskSignal | null {
  const runbooks = inputs.docs.filter((d) => d.kind === 'RUNBOOK');
  if (runbooks.length > 0) {
    return {
      id: 'runbook-coverage',
      category: 'RUNBOOK_COVERAGE',
      label: `Runbook coverage found (${runbooks.length})`,
      detail: 'An operational runbook exists for this area — mitigating factor.',
      weight: -8,
      evidence: runbooks.slice(0, 3).map(docLink),
    };
  }
  if (hasSurfaceRisk || inputs.relatedIssues.some(inputs.isIncidentRelated)) {
    return {
      id: 'runbook-missing',
      category: 'RUNBOOK_COVERAGE',
      label: 'No runbook found',
      detail: `No Confluence runbook/playbook matched ${inputs.keywords.length > 0 ? inputs.keywords.map((k) => `"${k}"`).join(', ') : 'this issue'}.`,
      weight: 10,
      evidence: inputs.docs.slice(0, 2).map(docLink),
    };
  }
  return null;
}

function timingSignal(now: Date): RiskSignal | null {
  const day = now.getUTCDay();
  const month = now.getUTCMonth();
  const date = now.getUTCDate();
  const freeze = (month === 11 && date >= 15) || (month === 0 && date <= 5);
  const lateWeek = day === 5 || day === 6 || day === 0;
  if (!freeze && !lateWeek) return null;
  const reasons: string[] = [];
  if (lateWeek) reasons.push('it is Friday/weekend (UTC), when on-call coverage is thinnest');
  if (freeze) reasons.push('it is inside the common year-end change-freeze window (15 Dec – 5 Jan)');
  return {
    id: 'timing',
    category: 'TIMING',
    label: freeze ? 'Change-freeze window' : 'Late-week change',
    detail: `Assessed now: ${reasons.join(' and ')}.`,
    weight: (lateWeek ? 5 : 0) + (freeze ? 6 : 0),
    evidence: [],
  };
}

function ownershipSignal(issue: JiraIssueSummary): RiskSignal | null {
  if (issue.assignee) return null;
  return {
    id: 'no-owner',
    category: 'OWNERSHIP',
    label: 'No assignee',
    detail: 'Nobody is accountable for verifying and, if needed, rolling back this change.',
    weight: 6,
    evidence: [],
  };
}

function descriptionSignals(issue: JiraIssueSummary): RiskSignal[] {
  const signals: RiskSignal[] = [];
  const desc = issue.descriptionText;
  if (desc.length < 80) {
    signals.push({
      id: 'thin-description',
      category: 'DESCRIPTION_QUALITY',
      label: desc.length === 0 ? 'No description' : 'Thin description',
      detail: `Only ${desc.length} characters of description — scope, blast radius and verification steps are unclear.`,
      weight: 6,
      evidence: [],
    });
  }
  const lower = desc.toLowerCase();
  const plans = ['rollback', 'roll back', 'feature flag', 'feature toggle', 'canary', 'kill switch', 'revert'].filter((p) => lower.includes(p));
  if (plans.length > 0) {
    signals.push({
      id: 'rollback-plan',
      category: 'DESCRIPTION_QUALITY',
      label: 'Rollback / safety plan mentioned',
      detail: `Description mentions ${plans.map((p) => `"${p}"`).join(', ')} — mitigating factor.`,
      weight: -5,
      evidence: [],
    });
  }
  return signals;
}

function buildMitigations(inputs: RiskInputs, signals: RiskSignal[], level: RiskLevel): MitigationItem[] {
  const has = (id: string): boolean => signals.some((s) => s.id === id);
  const surface = signals.filter((s) => s.category === 'CHANGE_SURFACE');
  const elevated = level === 'HIGH' || level === 'CRITICAL';
  const items: MitigationItem[] = [];
  const add = (id: string, title: string, rationale: string, triggeredBy: string[], required: boolean): void => {
    items.push({ id, title, rationale, triggeredBy, required });
  };

  if (surface.some((s) => s.label.startsWith('Data'))) {
    add('m-backup', 'Verify backup and dry-run the data migration in staging', 'The change touches data or schema; a verified restore point and dry-run make it reversible.', surface.map((s) => s.id), true);
  }
  if (surface.some((s) => s.label.startsWith('Security'))) {
    add('m-security', 'Get security / payments owner review before release', 'Auth, secrets or payment flows are involved; a second owner should sign off.', surface.map((s) => s.id), true);
  }
  if (surface.length > 0 || level !== 'LOW') {
    add('m-rollback', 'Document and rehearse the rollback plan', 'Every non-trivial production change needs a tested way back.', surface.map((s) => s.id).concat(has('rollback-plan') ? [] : ['no-rollback-plan']), !has('rollback-plan'));
  }
  const incidents = signals.find((s) => s.id === 'incident-history');
  if (incidents) {
    const keys = incidents.evidence.map((e) => e.label.split(':')[0]).slice(0, 3).join(', ');
    add('m-incidents', `Confirm root causes of ${keys} are addressed`, 'Related incidents/bugs exist; make sure this change does not reintroduce them.', ['incident-history'], elevated);
  }
  const postmortems = signals.find((s) => s.id === 'postmortems');
  if (postmortems) {
    add('m-postmortem', 'Apply action items from related postmortems', `Review: ${postmortems.evidence.map((e) => e.label).join('; ')}.`, ['postmortems'], false);
  }
  const runbook = signals.find((s) => s.id === 'runbook-coverage');
  if (runbook) {
    add('m-runbook-walk', `Walk through runbook "${runbook.evidence[0]?.label ?? 'runbook'}" with on-call`, 'A runbook exists; confirm it is current for this change.', ['runbook-coverage'], false);
  }
  if (has('runbook-missing')) {
    add('m-runbook-write', 'Write or link an operational runbook in Confluence', 'No runbook was found for this area; on-call will have nothing to follow at 3am.', ['runbook-missing'], elevated);
  }
  if (has('open-bugs')) {
    add('m-triage', `Triage open high-priority defects in ${inputs.issue.projectKey} before shipping`, 'Unresolved high-priority defects can mask or amplify regressions from this change.', ['open-bugs'], false);
  }
  if (has('no-owner')) {
    add('m-owner', 'Assign an accountable owner', 'Someone must own verification and rollback.', ['no-owner'], true);
  }
  if (has('timing')) {
    add('m-timing', 'Reschedule outside Friday/weekend/freeze or get explicit approval', 'Reduced staffing increases time-to-recover.', ['timing'], level === 'CRITICAL');
  }
  if (has('thin-description')) {
    add('m-describe', 'Expand description with scope, blast radius and verification steps', 'Reviewers and on-call need to know what changed and how to verify it.', ['thin-description'], false);
  }
  if (elevated) {
    add('m-monitor', 'Define monitoring and alert thresholds for the first 60 minutes post-deploy', 'High-risk changes need an explicit watch window with clear abort criteria.', ['level'], true);
    add('m-notify', 'Notify on-call and stakeholders of the change window', 'People who may be paged should know the change is happening.', ['level'], level === 'CRITICAL');
  }
  if (items.length === 0) {
    add('m-standard', 'Follow standard peer review and release checklist', 'No elevated risk signals were found.', [], false);
  }
  return items;
}

function headlineFor(level: RiskLevel, signals: RiskSignal[]): string {
  const top = signals.filter((s) => s.weight > 0).sort((a, b) => b.weight - a.weight).slice(0, 2).map((s) => s.label.toLowerCase());
  const lead: Record<RiskLevel, string> = {
    LOW: 'Low risk',
    MEDIUM: 'Moderate risk',
    HIGH: 'High risk',
    CRITICAL: 'Critical risk',
  };
  return top.length > 0 ? `${lead[level]} — driven by ${top.join(' and ')}.` : `${lead[level]} — no elevated signals found.`;
}

/** Deterministic, explainable risk assessment. Score = baseline + Σ signal weights, clamped to 0–100. */
export function assessRisk(inputs: RiskInputs): RiskAssessment {
  const surface = changeSurfaceSignals(inputs.issue);
  const candidates: Array<RiskSignal | null> = [
    prioritySignal(inputs.issue),
    issueTypeSignal(inputs.issue),
    ...surface,
    ...historySignals(inputs),
    coverageSignal(inputs, surface.length > 0),
    timingSignal(inputs.now),
    ownershipSignal(inputs.issue),
    ...descriptionSignals(inputs.issue),
  ];
  const signals = candidates.filter((s): s is RiskSignal => s !== null).sort((a, b) => b.weight - a.weight);
  const raw = BASELINE + signals.reduce((sum, s) => sum + s.weight, 0);
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const level = levelForScore(score);
  return {
    issueKey: inputs.issue.key,
    score,
    level,
    headline: headlineFor(level, signals),
    signals,
    mitigations: buildMitigations(inputs, signals, level),
    keywords: inputs.keywords,
    generatedAt: inputs.now.toISOString(),
  };
}
