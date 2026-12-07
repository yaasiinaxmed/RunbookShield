import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  ButtonGroup,
  Heading,
  Inline,
  Link,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  Text,
  TextArea,
  Toggle,
  Label,
  useProductContext,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import type {
  CommentActionResult,
  IssueContext,
  MitigationItem,
  Result,
  RiskLevel,
  RiskSignal,
  SubtaskActionResult,
} from '../types';

type LozengeAppearance = 'success' | 'default' | 'moved' | 'removed' | 'inprogress' | 'new';

const LEVEL_APPEARANCE: Record<RiskLevel, LozengeAppearance> = {
  LOW: 'success',
  MEDIUM: 'inprogress',
  HIGH: 'moved',
  CRITICAL: 'removed',
};

const cardStyle = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderColor: 'color.border',
  backgroundColor: 'elevation.surface',
});

const scoreStyle = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius',
  backgroundColor: 'color.background.neutral',
});

/** Invoke a resolver and unwrap the optional `{ body, metadata }` envelope newer bridges may return. */
async function call<T>(name: string, payload: Record<string, unknown>): Promise<Result<T>> {
  const res = (await invoke<Result<T>>(name, payload)) as Result<T> | { body: Result<T> };
  if (res && typeof res === 'object' && 'body' in res) return res.body;
  return res;
}

type ActionState =
  | { kind: 'idle' }
  | { kind: 'running'; action: 'subtasks' | 'comment' }
  | { kind: 'subtasks'; result: SubtaskActionResult }
  | { kind: 'comment'; result: CommentActionResult }
  | { kind: 'error'; message: string };

function SignalRow({ signal }: { signal: RiskSignal }): JSX.Element {
  const positive = signal.weight > 0;
  return (
    <Box xcss={cardStyle}>
      <Stack space="space.075">
        <Inline space="space.100" alignBlock="center" spread="space-between">
          <Text>
            <Strong>{signal.label}</Strong>
          </Text>
          <Lozenge appearance={positive ? 'removed' : 'success'}>{`${positive ? '+' : ''}${signal.weight}`}</Lozenge>
        </Inline>
        <Text>{signal.detail}</Text>
        {signal.evidence.length > 0 && (
          <Stack space="space.050">
            {signal.evidence.map((e) => (
              <Text key={`${signal.id}-${e.url}`}>
                {e.source === 'JIRA' ? 'Jira: ' : 'Confluence: '}
                <Link href={e.url} openNewTab>
                  {e.label}
                </Link>
              </Text>
            ))}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

function MitigationRow({ item }: { item: MitigationItem }): JSX.Element {
  return (
    <Inline space="space.100" alignBlock="start">
      <Lozenge appearance={item.required ? 'removed' : 'default'}>{item.required ? 'Required' : 'Recommended'}</Lozenge>
      <Stack space="space.025">
        <Text>
          <Strong>{item.title}</Strong>
        </Text>
        <Text>{item.rationale}</Text>
      </Stack>
    </Inline>
  );
}

function ActionFeedback({ state }: { state: ActionState }): JSX.Element | null {
  if (state.kind === 'error') {
    return (
      <SectionMessage appearance="error" title="Action failed">
        <Text>{state.message}</Text>
      </SectionMessage>
    );
  }
  if (state.kind === 'comment') {
    return (
      <SectionMessage appearance="success" title="Audit comment posted">
        <Text>
          <Link href={state.result.url} openNewTab>
            View the comment on {state.result.issueKey}
          </Link>
        </Text>
      </SectionMessage>
    );
  }
  if (state.kind === 'subtasks') {
    const r = state.result;
    const appearance = r.created.length > 0 ? 'success' : 'information';
    return (
      <SectionMessage appearance={appearance} title={r.created.length > 0 ? `Created ${r.created.length} mitigation sub-task(s)` : 'No new sub-tasks created'}>
        <Stack space="space.050">
          {r.created.map((c) => (
            <Text key={c.key}>
              <Link href={c.url} openNewTab>
                {c.key}
              </Link>{' '}
              {c.title}
            </Text>
          ))}
          {r.skippedDuplicates.length > 0 && <Text>Skipped {r.skippedDuplicates.length} already-existing sub-task(s).</Text>}
          {r.skippedReason && <Text>{r.skippedReason}</Text>}
        </Stack>
      </SectionMessage>
    );
  }
  return null;
}

function App(): JSX.Element {
  const productContext = useProductContext();
  const issueKey = (productContext?.extension as { issue?: { key?: string } } | undefined)?.issue?.key;

  const [data, setData] = useState<IssueContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionState, setActionState] = useState<ActionState>({ kind: 'idle' });
  const [onlyRequired, setOnlyRequired] = useState<boolean>(false);
  const [decisionNote, setDecisionNote] = useState<string>('');
  // The note field is uncontrolled (defaultValue) so fast typing never races the bridge; bump to clear it.
  const [noteVersion, setNoteVersion] = useState<number>(0);
  const [showAllSignals, setShowAllSignals] = useState<boolean>(false);

  const load = useCallback(async (): Promise<void> => {
    if (!issueKey) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await call<IssueContext>('getIssueContext', { issueKey });
      if (res.ok) setData(res.value);
      else setLoadError(res.error);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [issueKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const createSubtasks = async (): Promise<void> => {
    setActionState({ kind: 'running', action: 'subtasks' });
    try {
      const res = await call<SubtaskActionResult>('createMitigationSubtasks', { issueKey, onlyRequired });
      setActionState(res.ok ? { kind: 'subtasks', result: res.value } : { kind: 'error', message: res.error });
    } catch (err) {
      setActionState({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const postComment = async (): Promise<void> => {
    setActionState({ kind: 'running', action: 'comment' });
    try {
      const res = await call<CommentActionResult>('postAuditComment', { issueKey, decisionNote });
      setActionState(res.ok ? { kind: 'comment', result: res.value } : { kind: 'error', message: res.error });
      if (res.ok) {
        setDecisionNote('');
        setNoteVersion((v) => v + 1);
      }
    } catch (err) {
      setActionState({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  if (!productContext || (loading && !data)) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="medium" label="Loading" />
        <Text>Correlating Jira history and Confluence runbooks…</Text>
      </Inline>
    );
  }

  if (!issueKey) {
    return (
      <SectionMessage appearance="warning" title="No issue context">
        <Text>RunbookShield could not determine which issue this panel is on.</Text>
      </SectionMessage>
    );
  }

  if (loadError || !data) {
    return (
      <SectionMessage appearance="error" title="Could not analyse this issue">
        <Stack space="space.100">
          <Text>{loadError ?? 'Unknown error.'}</Text>
          <Button onClick={() => void load()}>Retry</Button>
        </Stack>
      </SectionMessage>
    );
  }

  const a = data.assessment;
  const busy = actionState.kind === 'running';
  const visibleSignals = showAllSignals ? a.signals : a.signals.slice(0, 4);
  const runbooks = data.docs;

  return (
    <Stack space="space.200">
      <Box xcss={scoreStyle}>
        <Stack space="space.100">
          <Inline space="space.100" alignBlock="center" spread="space-between">
            <Inline space="space.100" alignBlock="center">
              <Heading as="h3">Risk {a.score}/100</Heading>
              <Lozenge appearance={LEVEL_APPEARANCE[a.level]} isBold>
                {a.level}
              </Lozenge>
            </Inline>
            <Button appearance="subtle" onClick={() => void load()} isDisabled={loading || busy}>
              {loading ? 'Refreshing…' : 'Refresh'}
            </Button>
          </Inline>
          <ProgressBar value={a.score / 100} appearance={a.level === 'LOW' ? 'success' : 'default'} ariaLabel={`Risk score ${a.score} of 100`} />
          <Text>{a.headline}</Text>
          {a.keywords.length > 0 && (
            <Inline space="space.050" shouldWrap>
              <Text>Matched on:</Text>
              {a.keywords.map((k) => (
                <Tag key={k} text={k} />
              ))}
            </Inline>
          )}
        </Stack>
      </Box>

      <Stack space="space.100">
        <Heading as="h4">Signals ({a.signals.length})</Heading>
        {a.signals.length === 0 && <Text>No risk signals detected — this looks like routine work.</Text>}
        {visibleSignals.map((s) => (
          <SignalRow key={s.id} signal={s} />
        ))}
        {a.signals.length > 4 && (
          <Button appearance="subtle" onClick={() => setShowAllSignals(!showAllSignals)}>
            {showAllSignals ? 'Show fewer signals' : `Show all ${a.signals.length} signals`}
          </Button>
        )}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4">Related history ({data.relatedIssues.length})</Heading>
        {data.relatedIssues.length === 0 ? (
          <Text>No related Jira issues found. On a new or sparse project this is expected.</Text>
        ) : (
          data.relatedIssues.slice(0, 6).map((r) => (
            <Inline key={r.key} space="space.100" alignBlock="center" shouldWrap>
              <Link href={r.url} openNewTab>
                {r.key}
              </Link>
              <Text>{r.summary}</Text>
              <Lozenge appearance={r.statusCategory === 'done' ? 'success' : 'inprogress'}>{r.status}</Lozenge>
            </Inline>
          ))
        )}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4">Runbooks &amp; docs ({runbooks.length})</Heading>
        {runbooks.length === 0 ? (
          <Text>No matching Confluence pages. Consider writing a runbook for this area.</Text>
        ) : (
          runbooks.slice(0, 5).map((d) => (
            <Stack key={d.id} space="space.025">
              <Inline space="space.100" alignBlock="center">
                <Link href={d.url} openNewTab>
                  {d.title}
                </Link>
                <Lozenge appearance={d.kind === 'RUNBOOK' ? 'success' : d.kind === 'POSTMORTEM' ? 'moved' : 'default'}>{d.kind}</Lozenge>
              </Inline>
              {d.snippet.length > 0 && <Text>{d.snippet}</Text>}
            </Stack>
          ))
        )}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4">Mitigation checklist ({a.mitigations.length})</Heading>
        {a.mitigations.map((m) => (
          <MitigationRow key={m.id} item={m} />
        ))}
      </Stack>

      <Stack space="space.100">
        <Heading as="h4">Actions</Heading>
        <Inline space="space.100" alignBlock="center">
          <Toggle id="only-required" isChecked={onlyRequired} onChange={() => setOnlyRequired(!onlyRequired)} />
          <Label labelFor="only-required">Only create required mitigations</Label>
        </Inline>
        <Label labelFor="decision-note">Decision note for the audit comment (optional)</Label>
        <TextArea
          key={`decision-note-${noteVersion}`}
          id="decision-note"
          defaultValue=""
          placeholder="e.g. Approved for Tuesday 10:00 UTC deploy, rollback owner: on-call SRE"
          onChange={(e) => setDecisionNote(e.target.value)}
        />
        <ButtonGroup>
          <Button appearance="primary" onClick={() => void createSubtasks()} isDisabled={busy || data.issue.isSubtask}>
            {actionState.kind === 'running' && actionState.action === 'subtasks' ? 'Creating…' : 'Create Mitigation Subtasks'}
          </Button>
          <Button onClick={() => void postComment()} isDisabled={busy}>
            {actionState.kind === 'running' && actionState.action === 'comment' ? 'Posting…' : 'Post Context Audit Comment'}
          </Button>
        </ButtonGroup>
        {data.issue.isSubtask && <Text>Sub-task creation is disabled because this issue is already a sub-task.</Text>}
        <ActionFeedback state={actionState} />
      </Stack>

      {data.warnings.length > 0 && (
        <SectionMessage appearance="warning" title="Partial context">
          <Stack space="space.050">
            {data.warnings.map((w) => (
              <Text key={w}>{w}</Text>
            ))}
          </Stack>
        </SectionMessage>
      )}
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
