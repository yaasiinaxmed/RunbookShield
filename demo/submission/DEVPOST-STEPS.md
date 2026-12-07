# Devpost submission: what to paste in each step

Images are in this folder: `thumbnail.png` (1500×1000, 3:2) and `01`–`08` gallery shots.

---

## Step 2 · Project overview

**Project name**
```
RunbookShield
```

**Elevator pitch** (170 / 200 characters)
```
A Forge app that scores deployment risk on every Jira work item from past incidents and Confluence postmortems, and shows it in an issue panel, a Rovo agent and over MCP.
```

**Thumbnail** → Edit thumbnail → upload `thumbnail.png`

Click **Save & continue**.

---

## Step 3 · Project details

**About the project** (Markdown is supported; copy everything inside the box)
```markdown
## Inspiration
Most outages are re-runs. The incident from six months ago, the postmortem nobody re-read, the runbook that exists but nobody linked: the context is already in Jira and Confluence. It just isn't in front of the engineer at the moment they click **Deploy**.

## What it does
RunbookShield puts that context on every Jira work item and in every agent conversation.

- **Jira issue panel.** A transparent 0–100 risk score with a LOW / MEDIUM / HIGH / CRITICAL label, the weighted signals behind it, related past incidents and bugs, and matching Confluence runbooks and postmortems, all clickable. It also gives a tailored mitigation checklist. One click creates mitigation sub-tasks, and clicking again skips the duplicates. Another click posts an auditable decision comment.
- **RunbookShield Agent (Rovo).** Ask "Is this safe to deploy?" in Rovo Chat on any work item. The agent analyses the risk, cites its evidence, creates mitigation sub-tasks and logs decision summaries. It shows exactly what it will write and waits for a human to confirm. A packaged `rovo:skill` teaches any Rovo agent the same review workflow.
- **MCP server (`rovo:mcp`).** `check_deploy_context`, `search_service_runbooks` and `analyze-issue-context` are exposed through Atlassian's MCP server, so Claude Code, Cursor and VS Code can run the same pre-deploy check from the editor. An open-source `skill.md` tells third-party agents when and how to call them.

On our demo work item (a billing database schema migration), RunbookShield finds 9 related incidents, 4 postmortems and 2 open high-priority defects, and scores it **84/100 CRITICAL**. Every point links to the evidence.

## How we built it
- Forge (Node.js 22 runtime), UI Kit (`@forge/react`), `@forge/resolver`, `@forge/api`, TypeScript.
- Jira REST v3 enhanced JQL search for keyword, label, component and open-defect correlation; issue, sub-task and ADF comment APIs for the actions.
- Confluence CQL search in two passes: pages with operational titles first (runbook, playbook, postmortem, rollback), then any page. Results are classified as RUNBOOK, POSTMORTEM, ARCHITECTURE or GENERAL.
- A deterministic risk engine: a baseline of 10 plus weighted signals (priority, issue type, change-surface vocabulary, incident history, postmortems, open high-priority defects, runbook coverage, timing and freeze windows, ownership, description quality, rollback plan), clamped to 0–100.
- One shared core used by the panel, the Rovo actions and the MCP tools, so every surface gives the same answer.

## Why it's trustworthy
- **No paid keys and no external egress.** Everything runs on Forge against the host site's own APIs (eligible for Runs on Atlassian).
- **Explainable.** Every point of the score maps to a visible signal with evidence links.
- **Permission-aware.** Calls run as the current user where possible, so people only see what they're allowed to see.
- **Dynamic.** No hard-coded demo data. It works on seeded demo sites, real projects and empty projects.

## Challenges we ran into
Handling sparse or empty sites without inventing data; JQL that stays valid on any project configuration (no assumptions about priority or issue-type names); and creating sub-tasks idempotently, so retries never duplicate work.

## Accomplishments that we're proud of
The same answer everywhere: panel, Rovo and MCP all call one core, and the agent never writes to Jira without showing the exact content first.

## What we learned
Agents are most useful when they're grounded in the team's own history and when their writes stay human-confirmed.

## What's next for RunbookShield
Bitbucket and Compass deployment signals, a Jira Automation trigger on "Ready for release", and team-tunable weights stored in Forge storage.
```

**Built with** (type each one and press Enter)
```
atlassian-forge, jira, confluence, rovo, mcp, typescript, react, node.js
```

**"Try it out" links**
- The installation link from the developer console
- Your GitHub repo URL, once it's pushed

**Video demo link** → your YouTube URL (upload `../RunbookShield-demo.mp4`, set to Public, add `../RunbookShield-demo.srt` as English captions)

**Image gallery** → upload `01-risk-panel.jpg` … `08-mcp-server.jpg`, in order.

Click **Save & continue**.

---

## Step 4 · Additional info

Exact questions vary. These are the answers for the usual Codegeist ones:

| Question | Answer |
|---|---|
| Category | **Apps for Software Teams** |
| Bonus prizes | **Best Agents** (Rovo) and **Best app with MCP** |
| Installation link | The installation link from the developer console (production, Jira + Confluence) |
| App ID | `3dca390a-97ee-4177-af82-9fba296e2326` |
| Atlassian products used | Jira, Confluence, Rovo |
| How it meets the technology requirement | Built entirely on Forge and eligible for Runs on Atlassian. Modules used: `jira:issuePanel` (UI Kit), `rovo:agent`, `rovo:skill`, `action` (×5), `rovo:mcp`. It reads Jira (JQL) and Confluence (CQL) through `@forge/api`. No external services. |
| Bonus materials, Rovo | `rovo:agent` "RunbookShield Agent" with 5 actions (analyse risk, search runbooks, create mitigations, log decision, context audit) plus a reusable `rovo:skill`. Writes require user confirmation. Shown at 1:52–2:35 in the video. |
| Bonus materials, MCP | `rovo:mcp` exposes `check_deploy_context`, `search_service_runbooks` and `analyze-issue-context` at `https://mcp.atlassian.com/forge/3dca390a-97ee-4177-af82-9fba296e2326`. Open-source skill file: `skills/runbookshield-change-review/SKILL.md` in the repo. Shown at 2:35–2:50 in the video. |
| Testing instructions | Paste the "Judge testing instructions" section from `SUBMISSION.md` |
| Code repository | Your public GitHub URL |

Click **Save & continue**.

---

## Step 5 · Submit

Tick the rules and eligibility boxes and click **Submit**. The status must change from **DRAFT** to **Submitted**.
The deadline is **22 Dec 2026, 12:00 pm PT**. You can still edit after submitting, until the deadline.
