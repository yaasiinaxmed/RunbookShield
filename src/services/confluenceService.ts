import { route } from '@forge/api';
import type { ConfluenceDoc, RunbookSearchResult } from '../types';
import { type CallerMode, confluenceRequest } from './http';
import { quoteExact, quoteQueryValue, stripHtml, truncate } from './text';

interface RawContent {
  id: string;
  title: string;
  type: string;
  space?: { key?: string; name?: string };
  version?: { when?: string };
  history?: { lastUpdated?: { when?: string } };
  body?: { storage?: { value?: string } };
  _links?: { webui?: string; tinyui?: string };
}

interface ContentSearchResponse {
  results?: RawContent[];
  _links?: { base?: string };
}

const RUNBOOK_TITLE_TERMS = ['runbook', 'playbook', 'run book', 'on-call', 'oncall', 'sop', 'procedure', 'rollback', 'how to', 'how-to', 'operations'];
const POSTMORTEM_TERMS = ['postmortem', 'post-mortem', 'post mortem', 'incident', 'retrospective', 'rca', 'root cause', 'outage'];
const ARCHITECTURE_TERMS = ['architecture', 'design', 'adr', 'decision', 'overview', 'system', 'rfc'];

export function classifyDoc(title: string, body: string): ConfluenceDoc['kind'] {
  const t = title.toLowerCase();
  if (RUNBOOK_TITLE_TERMS.some((k) => t.includes(k))) return 'RUNBOOK';
  if (POSTMORTEM_TERMS.some((k) => t.includes(k))) return 'POSTMORTEM';
  if (ARCHITECTURE_TERMS.some((k) => t.includes(k))) return 'ARCHITECTURE';
  const b = body.slice(0, 2000).toLowerCase();
  if (b.includes('rollback') && (b.includes('step') || b.includes('procedure'))) return 'RUNBOOK';
  if (b.includes('root cause') || b.includes('postmortem') || b.includes('post-mortem')) return 'POSTMORTEM';
  return 'GENERAL';
}

function snippetFor(body: string, keywords: string[]): string {
  if (!body) return '';
  const lower = body.toLowerCase();
  for (const k of keywords) {
    const idx = lower.indexOf(k.toLowerCase());
    if (idx >= 0) {
      const start = Math.max(0, idx - 80);
      const prefix = start > 0 ? '…' : '';
      return prefix + truncate(body.slice(start, start + 260), 240);
    }
  }
  return truncate(body, 240);
}

async function runCql(mode: CallerMode, cql: string, limit: number): Promise<{ docs: RawContent[]; base: string; error: string | null }> {
  const res = await confluenceRequest<ContentSearchResponse>(
    mode,
    route`/wiki/rest/api/content/search?cql=${cql}&limit=${String(limit)}&expand=space,version,body.storage`,
  );
  if (!res.ok) return { docs: [], base: '', error: res.errorText };
  return { docs: res.data?.results ?? [], base: res.data?._links?.base ?? '', error: null };
}

function toDoc(raw: RawContent, base: string, keywords: string[]): ConfluenceDoc {
  const body = stripHtml(raw.body?.storage?.value ?? '');
  const webui = raw._links?.webui ?? `/pages/viewpage.action?pageId=${raw.id}`;
  return {
    id: raw.id,
    title: raw.title,
    url: `${base}${webui}`,
    spaceKey: raw.space?.key ?? '',
    spaceName: raw.space?.name ?? '',
    snippet: snippetFor(body, keywords),
    lastModified: raw.version?.when ?? raw.history?.lastUpdated?.when ?? null,
    kind: classifyDoc(raw.title, body),
  };
}

const KIND_RANK: Record<ConfluenceDoc['kind'], number> = { RUNBOOK: 0, POSTMORTEM: 1, ARCHITECTURE: 2, GENERAL: 3 };

/**
 * Search Confluence for runbooks, postmortems and design docs related to the given keywords.
 * Two passes: (1) operational-titled pages matching keywords, (2) any page matching keywords.
 * Returns an empty list (not an error) when the site has no Confluence or no matches.
 */
export async function searchRunbooks(mode: CallerMode, keywords: string[], limit = 8, spaceKey?: string): Promise<RunbookSearchResult> {
  const query = keywords.join(' ');
  const warnings: string[] = [];
  if (keywords.length === 0) return { query, docs: [], warnings: ['No keywords available to search Confluence.'] };

  const textClause = keywords.map((k) => `text ~ ${quoteQueryValue(k)}`).join(' OR ');
  const spaceClause = spaceKey ? ` AND space = ${quoteExact(spaceKey)}` : '';
  const opsTitles = ['runbook', 'playbook', 'postmortem', 'incident', 'rollback', 'procedure', 'on-call']
    .map((t) => `title ~ ${quoteQueryValue(t)}`)
    .join(' OR ');

  const passes = [
    `type = page${spaceClause} AND (${opsTitles}) AND (${textClause})`,
    `type = page${spaceClause} AND (${textClause})`,
  ];

  const byId = new Map<string, ConfluenceDoc>();
  for (const cql of passes) {
    const { docs, base, error } = await runCql(mode, cql, limit);
    if (error) {
      warnings.push(/HTTP 404/.test(error) ? 'Confluence is not available on this site.' : `Confluence search failed: ${error}`);
      break;
    }
    for (const raw of docs) {
      if (!byId.has(raw.id)) byId.set(raw.id, toDoc(raw, base, keywords));
    }
    if (byId.size >= limit) break;
  }

  const docs = [...byId.values()].sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind]).slice(0, limit);
  return { query, docs, warnings };
}
