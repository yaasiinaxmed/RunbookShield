import Resolver from '@forge/resolver';
import type { CommentActionResult, IssueContext, Result, SubtaskActionResult } from '../types';
import { errorMessage } from '../services/http';
import { buildIssueContext, createSubtasksForIssue, normaliseIssueKey, postAuditCommentForIssue } from '../services/contextService';

interface PanelContext {
  extension?: { issue?: { key?: string }; type?: string };
}

/** Prefer the issue key from the trusted extension context over anything the frontend sends. */
function issueKeyFrom(context: PanelContext, payload: Record<string, unknown> | undefined): string {
  return normaliseIssueKey(context.extension?.issue?.key ?? payload?.issueKey);
}

async function wrap<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (err) {
    console.error('RunbookShield resolver error', errorMessage(err));
    return { ok: false, error: errorMessage(err) };
  }
}

const resolver = new Resolver();

resolver.define('getIssueContext', async ({ payload, context }): Promise<Result<IssueContext>> =>
  wrap(() => buildIssueContext('user', issueKeyFrom(context as PanelContext, payload as Record<string, unknown>))),
);

resolver.define('createMitigationSubtasks', async ({ payload, context }): Promise<Result<SubtaskActionResult>> =>
  wrap(async () => {
    const p = (payload ?? {}) as Record<string, unknown>;
    const { result } = await createSubtasksForIssue('user', issueKeyFrom(context as PanelContext, p), p.onlyRequired === true);
    return result;
  }),
);

resolver.define('postAuditComment', async ({ payload, context }): Promise<Result<CommentActionResult>> =>
  wrap(async () => {
    const p = (payload ?? {}) as Record<string, unknown>;
    const note = typeof p.decisionNote === 'string' ? p.decisionNote : null;
    const { result } = await postAuditCommentForIssue('user', issueKeyFrom(context as PanelContext, p), note, 'panel');
    return result;
  }),
);

export const handler = resolver.getDefinitions();
