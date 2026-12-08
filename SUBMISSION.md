# RunbookShield — Codegeist 2026 submission

**Tagline:** Know what broke last time before you ship this time.
**Category:** Apps for Software Teams
**Bonus prizes:** Best Agents (Rovo) · Best app with MCP
**Installation link:** https://yasinahmed.xyz/runbookshield/install (redirects to Atlassian's signed install page)
**Privacy policy:** https://yasinahmed.xyz/runbookshield/privacy

---

## Devpost description

### Inspiration
Most outages are re-runs. The incident from six months ago, the postmortem nobody re-read, the
runbook that exists but nobody linked — the context is already in Jira and Confluence, it just
isn't in front of the engineer at the moment they click *Deploy*.

### What it does
RunbookShield puts that context on every Jira work item and in every agent conversation:

- **Jira issue panel** — a transparent 0–100 risk score with a LOW / MEDIUM / HIGH / CRITICAL lozenge,
  the weighted signals behind it, related historical incidents and bugs, matching Confluence runbooks
  and postmortems (all clickable), and a tailored mitigation checklist. One click creates mitigation
  sub-tasks (with duplicate prevention); another posts an auditable decision comment.
- **RunbookShield Agent (Rovo)** — ask "Is this safe to deploy?" in Rovo Chat on any work item. The agent
  analyses risk, cites evidence, creates mitigation sub-tasks and logs decision summaries. A packaged
  `rovo:skill` teaches any Rovo agent the same review workflow.
- **MCP server (`rovo:mcp`)** — `check_deploy_context`, `search_service_runbooks` and
  `analyze-issue-context` are exposed through Atlassian's Rovo MCP server, so Claude Code, Cursor and
  VS Code can run the same pre-deploy check from the terminal. An open-source `skill.md` tells
  third-party agents when and how to call them.

### How we built it
- Forge (Node.js 22 runtime), UI Kit (`@forge/react`), `@forge/resolver`, `@forge/api`.
- Jira REST v3 enhanced JQL search (`/rest/api/3/search/jql`) for keyword, label/component and
  open-defect correlation; issue, sub-task and ADF comment APIs for actions.
- Confluence CQL search (`/wiki/rest/api/content/search`) in two passes: operational-titled pages first
  (runbook / playbook / postmortem / rollback), then any page, classified into RUNBOOK / POSTMORTEM /
  ARCHITECTURE / GENERAL.
- A deterministic risk engine: baseline 10 + signal weights (priority, issue type, change surface
  vocabulary, incident history, postmortems, open high-priority defects, runbook coverage, timing /
  freeze window, ownership, description quality and rollback plan), clamped 0–100.
- One shared core used by the panel resolver, Rovo actions and MCP tools — every surface gives the same answer.

### Why it's trustworthy
- **No paid keys, no external egress.** Everything runs on Forge against the host site's APIs. Judges can
  test immediately after install.
- **Explainable.** Every point of the score maps to a visible signal with evidence links.
- **Permission-aware.** Calls run as the current user where possible, so people see only what they can see.
- **Dynamic.** No hard-coded demo data — works on seeded demo sites, real projects, and empty projects.

### Challenges
Handling sparse or empty sites without fake data; JQL that is valid on any project configuration
(no assumptions about priority or issue-type names); idempotent sub-task creation.

### What's next
Bitbucket / Compass deployment signals, Jira Automation trigger on transition to "Ready for release",
and team-tunable weights stored in Forge storage.

---

## Judge testing instructions (≈5 minutes)

1. **Install** with the distribution link on a Jira + Confluence Cloud site (a `forge site provision`
   demo site with seeded data works best). Grant the requested scopes.
2. **Issue panel**: open any Jira work item → click the **RunbookShield** shield icon under the summary
   (or the ••• "Apps" area). The panel shows the risk score, signals, related history and Confluence docs.
   - Tip: for a vivid result, create a work item such as
     *"Migrate payments database schema for checkout auth tokens"*, priority **High**, no assignee.
3. Click **Create Mitigation Subtasks** → sub-tasks prefixed `[RunbookShield]` appear. Click it again →
   duplicates are skipped.
4. Type a decision note and click **Post Context Audit Comment** → a structured comment (panel, signals,
   evidence links, checklist) appears on the work item.
5. **Rovo Agent**: open Rovo Chat on the work item → *Agents* → **RunbookShield Agent** → "Is this work item
   safe to deploy?". Then "Create the required mitigation sub-tasks" and "Log a decision: approved for Tuesday".
6. **MCP**: a site admin enables external MCP access for RunbookShield, then in Claude Code:
   `claude mcp add --transport http runbookshield https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326` and ask
   "Use runbookshield to check deploy context for KEY-1". See `skill.md`.

Empty project? The panel reports LOW/MEDIUM risk with "No related Jira issues found" — expected, not an error.

---

## Demo video (3:01)

**YouTube:** https://youtu.be/x_g_5bmSeoM

`demo/RunbookShield-demo.mp4`, with captions in `demo/RunbookShield-demo.srt`. Chapters:
0:00 cold open · 0:24 issue panel · 0:38 score explained · 0:57 evidence · 1:16 mitigation sub-tasks ·
1:31 audit comment · 1:52 Rovo agent · 2:15 human confirmation · 2:35 MCP · 2:50 outro.
Paste-ready Devpost fields, the thumbnail and gallery images are in `demo/submission/`.

---

## Architecture

```
            ┌────────────────────── Forge (nodejs22.x) ───────────────────────┐
Jira panel ─┤ resolvers/index.ts ─┐                                            │
Rovo agent ─┤ rovo/actions.ts ────┼─► contextService ─► jiraService (JQL, REST) │
MCP client ─┤ (rovo:mcp → actions)┘                  ├─► confluenceService (CQL)│
            │                                        └─► riskEngine (0–100)     │
            └────────────────────────────────────────────────────────────────────┘
```
