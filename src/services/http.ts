import api, { route } from '@forge/api';

/**
 * Who the REST call is made as.
 * - `user`: the person viewing the panel / chatting with Rovo (respects their permissions).
 * - `app`:  the app's own identity, used when there is no interactive user (e.g. an agent
 *           working on an assigned Jira work item) or as a fallback.
 */
export type CallerMode = 'user' | 'app';

type RouteValue = ReturnType<typeof route>;

export interface HttpResponse<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorText: string;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
}

function buildInit(options: RequestOptions): { method: string; headers: Record<string, string>; body?: string } {
  const init: { method: string; headers: Record<string, string>; body?: string } = {
    method: options.method ?? 'GET',
    headers: { Accept: 'application/json' },
  };
  if (options.body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }
  return init;
}

async function parse<T>(res: { ok: boolean; status: number; text: () => Promise<string> }): Promise<HttpResponse<T>> {
  const raw = await res.text();
  if (!res.ok) {
    return { ok: false, status: res.status, data: null, errorText: summariseError(raw, res.status) };
  }
  if (raw.length === 0) {
    return { ok: true, status: res.status, data: null, errorText: '' };
  }
  try {
    return { ok: true, status: res.status, data: JSON.parse(raw) as T, errorText: '' };
  } catch {
    return { ok: false, status: res.status, data: null, errorText: 'Response was not valid JSON' };
  }
}

function summariseError(raw: string, status: number): string {
  try {
    const body = JSON.parse(raw) as { errorMessages?: string[]; errors?: Record<string, string>; message?: string };
    const parts: string[] = [];
    if (Array.isArray(body.errorMessages)) parts.push(...body.errorMessages);
    if (body.errors && typeof body.errors === 'object') parts.push(...Object.values(body.errors));
    if (typeof body.message === 'string') parts.push(body.message);
    if (parts.length > 0) return `HTTP ${status}: ${parts.join('; ')}`;
  } catch {
    // fall through to raw text
  }
  return `HTTP ${status}: ${raw.slice(0, 300)}`;
}

function isNoUserContextError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /user context|asUser|no user|accountId/i.test(msg);
}

export async function jiraRequest<T>(mode: CallerMode, path: RouteValue, options: RequestOptions = {}): Promise<HttpResponse<T>> {
  const init = buildInit(options);
  if (mode === 'user') {
    try {
      return await parse<T>(await api.asUser().requestJira(path, init));
    } catch (err) {
      if (!isNoUserContextError(err)) throw err;
    }
  }
  return parse<T>(await api.asApp().requestJira(path, init));
}

export async function confluenceRequest<T>(mode: CallerMode, path: RouteValue, options: RequestOptions = {}): Promise<HttpResponse<T>> {
  const init = buildInit(options);
  if (mode === 'user') {
    try {
      return await parse<T>(await api.asUser().requestConfluence(path, init));
    } catch (err) {
      if (!isNoUserContextError(err)) throw err;
    }
  }
  return parse<T>(await api.asApp().requestConfluence(path, init));
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === 'string' ? err : JSON.stringify(err);
}
