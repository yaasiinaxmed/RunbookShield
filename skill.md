---
name: runbookshield
description: Pre-deployment risk and incident-context checks for Jira work items, backed by live Jira history and Confluence runbooks. Use before merging or deploying a change, when triaging an incident, or when you need the runbook for a service.
license: MIT
---

# RunbookShield MCP skill

RunbookShield is an open-source Atlassian Forge app. Its tools are served through the Atlassian
Rovo MCP server, so any MCP-capable agent (Claude Code, Cursor, VS Code / Copilot, Windsurf, …) can
ask "is this safe to ship?" and get an answer grounded in the team's own Jira and Confluence data.

No paid LLM or third-party API keys are involved: risk scoring is deterministic and explainable.

## Connect

1. Install RunbookShield on your Atlassian Cloud site (installation link from the Marketplace listing
   or the developer's distribution link).
2. A site admin enables external MCP access for the app (Atlassian Administration → Apps → Rovo MCP /
   AI settings). External exposure is off by default.
3. Add the server to your MCP client. The Forge app endpoint is
   `https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326` where `3dca390a-97ee-4177-af82-9fba296e2326` is the UUID part of the app id
   (`ari:cloud:ecosystem::app/3dca390a-97ee-4177-af82-9fba296e2326`). Authentication is Atlassian OAuth, handled by the client.

**Claude Code**

```bash
claude mcp add --transport http runbookshield https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326
```

**Cursor / VS Code (`mcp.json`)**

```json
{
  "mcpServers": {
    "runbookshield": { "url": "https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326" }
  }
}
```

## Tools

| Tool | Inputs | Returns |
|------|--------|---------|
| `check_deploy_context` | `issueKey` (required, e.g. `OPS-123`) | Risk score 0–100, level, weighted signals with evidence links, related incidents, Confluence runbooks, `requiredBeforeDeploy`, and a `deployRecommendation` (PROCEED / PROCEED WITH CAUTION / HOLD) |
| `search_service_runbooks` | `query` (required), `spaceKey` (optional) | Confluence runbooks, playbooks, postmortems and design docs with links, kind and snippet |
| `analyze-issue-context` | `issueKey` | Full risk context: signals, related history, docs, mitigation checklist |

## When to use

- **Before you push or open a PR** that references a Jira key: call `check_deploy_context` with that key.
  If the recommendation is `HOLD`, stop and show the `requiredBeforeDeploy` list to the user.
- **When an incident or alert mentions a service**: call `search_service_runbooks` with the service
  name and follow the top `RUNBOOK` result; then `check_deploy_context` on the change that may have caused it.
- **When writing a PR description**: include the risk level, top signals and the evidence links.

## Interpreting results

- `score` = baseline 10 + sum of signal weights, clamped to 0–100.
  `LOW` < 25 ≤ `MEDIUM` < 50 ≤ `HIGH` < 75 ≤ `CRITICAL`.
- Negative weights are mitigating factors (a runbook exists, a rollback plan is described).
- `warnings` means part of the context was unavailable (e.g. no Confluence on the site). Say so.
- `success: false` comes with `error` and `hint`; relay them, do not guess.
- Only cite links that appear in the tool output. Never invent incidents or pages.

## Example

> **User:** Can I deploy PAY-482 this afternoon?
>
> **Agent:** *(calls `check_deploy_context` with `issueKey: "PAY-482"`)*
> Risk **68/100 — HIGH**: driven by data/schema change and 3 related incidents.
> Required before deploy: verify backup and dry-run the migration; document the rollback plan;
> define a 60-minute alert window. Related: PAY-301 (checkout outage), *Payments DB runbook*.
> Recommendation: **PROCEED WITH CAUTION** once the required items are done.
