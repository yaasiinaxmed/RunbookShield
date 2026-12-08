# RunbookShield

Deployment-risk and incident-context for Jira & Confluence, as a Jira issue panel, a Rovo agent and
an MCP server — built on Atlassian Forge. Codegeist 2026 entry (Apps for Software Teams).

- **Jira issue panel**: explainable 0–100 risk score, signals with evidence links, related incidents,
  Confluence runbooks/postmortems, mitigation checklist, one-click sub-tasks and audit comment.
- **RunbookShield Agent** (`rovo:agent` + `rovo:skill` + `action`): analyse, mitigate, log decisions from Rovo Chat.
- **MCP** (`rovo:mcp`): `check_deploy_context`, `search_service_runbooks`, `analyze-issue-context`.
  See [`skill.md`](./skill.md) for third-party agent setup.

No paid API keys and no external egress: everything uses the host site's Jira and Confluence REST APIs.

**Demo video:** [youtu.be/x_g_5bmSeoM](https://youtu.be/x_g_5bmSeoM) ·
**Install:** [yasinahmed.xyz/runbookshield/install](https://yasinahmed.xyz/runbookshield/install) (short link to Atlassian's
signed install page) · **Website:** [yasinahmed.xyz/runbookshield](https://yasinahmed.xyz/runbookshield) ·
**Privacy:** [PRIVACY.md](./PRIVACY.md) ([web version](https://yasinahmed.xyz/runbookshield/privacy))

## Demo

[![Watch the RunbookShield demo on YouTube (3:01)](https://img.youtube.com/vi/x_g_5bmSeoM/maxresdefault.jpg)](https://youtu.be/x_g_5bmSeoM)

**[▶ Watch the 3-minute demo on YouTube](https://youtu.be/x_g_5bmSeoM)**. Chapters:
[issue panel](https://youtu.be/x_g_5bmSeoM?t=24) ·
[score explained](https://youtu.be/x_g_5bmSeoM?t=38) ·
[evidence](https://youtu.be/x_g_5bmSeoM?t=57) ·
[mitigation sub-tasks](https://youtu.be/x_g_5bmSeoM?t=76) ·
[audit comment](https://youtu.be/x_g_5bmSeoM?t=91) ·
[Rovo agent](https://youtu.be/x_g_5bmSeoM?t=112) ·
[human confirmation](https://youtu.be/x_g_5bmSeoM?t=135) ·
[MCP](https://youtu.be/x_g_5bmSeoM?t=155)

## Layout

```
manifest.yml                     Forge modules, scopes, runtime
src/index.ts                     handler exports referenced by manifest.yml
src/types.ts                     shared domain types
src/services/http.ts             asUser/asApp REST helpers
src/services/jiraService.ts      issue fetch, JQL history, sub-tasks, ADF comments
src/services/confluenceService.ts CQL runbook / postmortem search
src/services/riskEngine.ts       deterministic scoring + mitigation checklist
src/services/contextService.ts   orchestration shared by every surface
src/resolvers/index.ts           UI Kit resolver
src/rovo/actions.ts              Rovo actions + MCP tools
src/frontend/index.tsx           UI Kit issue panel
skills/runbookshield-change-review/SKILL.md   rovo:skill
skill.md                         open-source MCP skill for Claude Code / Cursor / VS Code
SUBMISSION.md                    judge instructions, demo script, Devpost copy
```

## Develop

Requires Node.js 22 or 24 and the Forge CLI (`npm i -g @forge/cli`).

```bash
npm install
npm run verify        # tsc --noEmit && forge lint
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira
forge install --site <your-site>.atlassian.net --product confluence
forge tunnel          # live-reload while developing
```

## Risk model

`score = 10 + Σ signal weights`, clamped to 0–100 → LOW (<25), MEDIUM (<50), HIGH (<75), CRITICAL (≥75).

| Signal | Weight |
|---|---|
| Priority Highest / High / Medium / Lowest | +20 / +12 / +5 / −3 |
| Issue type Incident·Problem / Bug / Change·Release / Epic | +12 / +8 / +8 / +4 |
| Change surface: data/schema, security/auth/money, infra/release, API contract | +12 / +12 / +8 / +6 (cap 25) |
| Related incidents/bugs in history | +6 each (cap 24) |
| Related postmortem pages | +4 each (cap 8) |
| Open high-priority defects in project | +4 each (cap 12) |
| Runbook found / missing | −8 / +10 |
| Friday–Sunday (UTC) / year-end freeze window | +5 / +6 |
| No assignee | +6 |
| Thin description (<80 chars) / rollback plan mentioned | +6 / −5 |

## License

MIT
