---
name: runbookshield-change-review
description: Review a Jira work item for deployment and incident risk using live Jira history and Confluence runbooks, then create mitigation sub-tasks and log an auditable decision comment. Use before shipping a change, during incident triage, or when a work item is assigned to the RunbookShield agent.
license: MIT
allowed-tools: analyze-issue-context create-mitigation-subtasks log-decision-summary
---

# RunbookShield change review

Use this skill whenever someone asks "is this safe to ship?", "what could go wrong with this change?",
"what happened last time we touched this?", or assigns a Jira work item to the RunbookShield agent.

## Workflow

1. **Assess** — call `analyze-issue-context` with the work item key (for example `OPS-123`).
   If the user is viewing a Jira work item and gives no key, call it without `issueKey`; the key is
   taken from the page context.
2. **Explain** — report the score (0–100) and level (LOW / MEDIUM / HIGH / CRITICAL), then the top
   signals with their weights. Always cite evidence as links: related Jira incidents/bugs and
   Confluence runbooks or postmortems. Never invent incidents or pages that are not in the result.
3. **Mitigate** — when the level is HIGH or CRITICAL, or the user asks, call
   `create-mitigation-subtasks`. Set `onlyRequired` to `true` if the user only wants blocking items.
   The action skips sub-tasks that already exist, so it is safe to re-run.
4. **Record** — call `log-decision-summary` with a one or two sentence `decision`
   (for example "Approved for Tuesday 10:00 UTC with DB backup verified") to post an audit comment
   containing the score, signals, evidence and checklist on the work item.

## Rules

- Ask before creating sub-tasks or posting comments unless the user already asked for it or the work
  item was assigned to the agent to handle.
- Scoring is deterministic and transparent: baseline 10 + the sum of signal weights, clamped to 0–100.
  LOW < 25, MEDIUM < 50, HIGH < 75, CRITICAL ≥ 75. Negative weights are mitigating factors.
- If the result contains `warnings`, mention that context was partial (for example Confluence missing).
- If an action returns `success: false`, relay the `error` and follow the `hint`.
