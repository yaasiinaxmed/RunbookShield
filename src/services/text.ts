import type { AdfNode } from '../types';

const STOPWORDS = new Set<string>([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'onto', 'when', 'then', 'than', 'are', 'was', 'were',
  'will', 'would', 'should', 'could', 'can', 'not', 'but', 'all', 'any', 'our', 'your', 'their', 'there', 'here',
  'have', 'has', 'had', 'been', 'being', 'also', 'more', 'most', 'some', 'such', 'only', 'other', 'over', 'under',
  'after', 'before', 'about', 'above', 'below', 'out', 'off', 'per', 'via', 'use', 'used', 'using', 'add', 'added',
  'new', 'make', 'made', 'get', 'set', 'need', 'needs', 'want', 'like', 'just', 'what', 'which', 'who', 'how', 'why',
  'issue', 'ticket', 'task', 'story', 'bug', 'work', 'item', 'items', 'update', 'updated', 'fix', 'fixed', 'please',
  'able', 'user', 'users', 'page', 'test', 'tests', 'done', 'todo', 'etc', 'its', 'it', 'is', 'as', 'at', 'be', 'by',
  'in', 'of', 'on', 'or', 'to', 'up', 'an', 'a', 'we', 'you', 'they', 'them', 'one', 'two', 'via', 'into', 'non',
]);

/** Vocabulary that indicates a risky change surface, grouped by theme with a weight. */
export const RISK_VOCABULARY: ReadonlyArray<{ theme: string; weight: number; terms: readonly string[] }> = [
  { theme: 'Data / schema change', weight: 12, terms: ['database', 'db', 'migration', 'migrate', 'schema', 'sql', 'postgres', 'mysql', 'index', 'backfill', 'data', 'table'] },
  { theme: 'Security / auth / money', weight: 12, terms: ['auth', 'authentication', 'login', 'sso', 'oauth', 'token', 'password', 'permission', 'permissions', 'security', 'payment', 'payments', 'billing', 'checkout', 'invoice', 'encryption', 'secret', 'secrets'] },
  { theme: 'Infrastructure / release', weight: 8, terms: ['deploy', 'deployment', 'release', 'rollout', 'infra', 'infrastructure', 'config', 'configuration', 'kubernetes', 'k8s', 'dns', 'network', 'cache', 'cdn', 'load', 'balancer', 'terraform', 'pipeline', 'upgrade', 'cluster', 'server', 'production', 'prod'] },
  { theme: 'Interface contract', weight: 6, terms: ['api', 'endpoint', 'breaking', 'deprecate', 'deprecation', 'integration', 'webhook', 'contract', 'version', 'sdk'] },
];

export const INCIDENT_TERMS: readonly string[] = [
  'incident', 'outage', 'sev1', 'sev2', 'sev', 'p1', 'p0', 'regression', 'rollback', 'hotfix', 'downtime', 'degraded', 'postmortem', 'post-mortem', 'failure', 'crash', 'broken',
];

export function adfToText(node: unknown): string {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string') return node;
  const n = node as AdfNode;
  const own = typeof n.text === 'string' ? n.text : '';
  const children = Array.isArray(n.content) ? n.content.map(adfToText).join(isBlock(n.type) ? '\n' : '') : '';
  return `${own}${children}`;
}

function isBlock(type: string): boolean {
  return type === 'doc' || type === 'bulletList' || type === 'orderedList' || type === 'table' || type === 'tableRow';
}

export function stripHtml(html: string): string {
  return html
    .replace(/<ac:structured-macro[\s\S]*?<\/ac:structured-macro>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
}

/**
 * Extract up to `limit` search keywords from free text. Risk vocabulary terms are
 * ranked first because they produce the most useful historical matches.
 */
/** Words too generic to identify a service or change area when searching history. */
const SEARCH_NOISE = new Set<string>([
  'production', 'prod', 'service', 'services', 'environment', 'staging', 'dev', 'release', 'system', 'team',
  'customer', 'customers', 'request', 'requests', 'change', 'changes', 'improve', 'support', 'ship', 'train',
  'friday', 'monday', 'tuesday', 'wednesday', 'thursday', 'saturday', 'sunday', 'new', 'old', 'column', 'records',
]);

export function extractKeywords(parts: string[], limit = 6): string[] {
  const riskTerms = new Set(RISK_VOCABULARY.flatMap((g) => g.terms));
  const counts = new Map<string, number>();
  const order: string[] = [];
  for (const part of parts) {
    for (const tok of tokenize(part)) {
      if (STOPWORDS.has(tok) || SEARCH_NOISE.has(tok) || /^\d+$/.test(tok) || tok.length < 3) continue;
      if (!counts.has(tok)) order.push(tok);
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
  }
  const ranked = [...order].sort((a, b) => {
    const ra = riskTerms.has(a) ? 1 : 0;
    const rb = riskTerms.has(b) ? 1 : 0;
    if (ra !== rb) return rb - ra;
    return (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || order.indexOf(a) - order.indexOf(b);
  });
  const picked: string[] = [];
  for (const tok of ranked) {
    const variant = picked.some((p) => {
      const [short, long] = p.length < tok.length ? [p, tok] : [tok, p];
      return long.startsWith(short) && long.length - short.length <= 2;
    });
    if (!variant) picked.push(tok);
    if (picked.length >= limit) break;
  }
  return picked;
}

/** Make a value safe to embed inside a double-quoted JQL / CQL string literal. */
export function quoteQueryValue(value: string): string {
  const cleaned = value.replace(/[\\"]/g, ' ').replace(/[+\-&|!(){}[\]^~*?:/]/g, ' ').replace(/\s+/g, ' ').trim();
  return `"${cleaned}"`;
}

export function normaliseTitle(title: string): string {
  return title.toLowerCase().replace(/^\[runbookshield\]\s*/i, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

export function containsAny(haystack: string, needles: readonly string[]): string[] {
  const tokens = new Set(tokenize(haystack));
  const lower = haystack.toLowerCase();
  return needles.filter((n) => (n.includes('-') ? lower.includes(n) : tokens.has(n)));
}

/** Quote an exact-match value (issue key, label, component, project key) for JQL / CQL. */
export function quoteExact(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
