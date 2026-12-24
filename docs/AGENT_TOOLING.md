# Agent and release tooling

One entry point. It adds no authority: `AGENTS.md`, `CONTRIBUTING.md`, `SECURITY.md`, CI and branch
protection stay authoritative, and win on any conflict. Everything under `.claude/` is **advisory
procedure**. Nothing here deploys, merges, schedules or runs itself.

## Safety contract (every agent and skill)

- No secrets in logs, screenshots, commits or handoffs.
- No production or BACKUP writes, deploys or paid actions without authorisation naming the exact
  candidate and scope. An approval is used for that candidate only; do not record it as a standing permission.
- Stop only processes you started, by task or process id. Do not disturb other sessions' work.
- A tool denial or a required human review/merge is final. Do not route around it.
- Do not claim "live", "scheduled", "verified", "privacy compliant" or "duplicate-free" without the
  observation that shows it.
- A passing rerun does not explain an earlier failure. Record both.
- No legal conclusions. Research is not legal approval; a notice on screen is not recorded consent.
- Bound retries (2), runtime and output. On repeated failure, stop and report the blocker.
- A timer or PID does not prove that a later restore will happen.

## Agents (`.claude/agents/`), independent read-only review

| Agent | Reviews | Tools |
| --- | --- | --- |
| `ui-quality-reviewer` | phone/laptop, type, contrast, hit areas, focus, themes | read files, look at a local page |
| `backend-security-reviewer` | auth, RLS, media, coordinates, validation, retries | read files only |
| `release-verifier` | SHA, CI, target, artifact, serving identity, rollback | read files, shell |
| `contributor-docs-reviewer` | setup without credentials, accuracy, public/private | read files only |

Invoke by name ("Use the release-verifier agent on `<sha>`") or `@agent-release-verifier`.
The author does not review their own work. An agent name does not prove independence: record the
reviewer's role and the exact SHA reviewed in the release record.

## Skills (`.claude/skills/`)

| Skill | Use |
| --- | --- |
| `/ooh-premium-ui` | phone-first UI audit and fix (the "phone-first-ui-audit" procedure) |
| `/base44-environment-preflight` | before any build or deploy against a Base44 app |
| `/safe-release-and-backup` | reserving, qualifying, restoring, verifying |
| `/evidence-and-handoff` | one release record with exact statuses |
| `/policy-change-review` | owner decision packet for behaviour changes |
| `/github-operations` | branch, PR, merge handoff, remote verification |

Review rules, release packet and owner-only settings: [REVIEW_CONTRACT.md](REVIEW_CONTRACT.md).

## Enforced versus advisory

| Enforced today | Where |
| --- | --- |
| lint, typecheck, build, tests, spec collection, dependency audit | `.github/workflows/ci.yml` |
| explicit build target on the built bundle | `scripts/build-target.mjs` (PR #482; enforced only once merged) |
| release state transitions | `scripts/release-state.mjs` |

Advisory: every agent, every skill, and `scripts/agent-tooling/checks.mjs` (run by hand; **not in CI**).
Agent `tools` lists limit which tools an agent gets. They cannot restrict individual shell commands, so
`release-verifier` can technically write; only its instructions and your permission mode stop it.
A skill's `allowed-tools` would pre-approve rather than restrict, so none is set.

## Manual checks (local files only, no network)

```bash
node scripts/agent-tooling/checks.mjs record <release-record.json>
node scripts/agent-tooling/checks.mjs policy <diff-file>
node scripts/agent-tooling/checks.mjs html <raw.html> <expected.json>
node scripts/verify-build-target.mjs <dist> backup
npm run test:collection
npm run test:agent-tooling   # dry-run fixtures
```

## Owner gates

Merge; BACKUP window; any production write or publish; schema, function or data change; any policy
change (age, anonymity, licence, deletion, retention, coordinates, counts, payments, tracking);
paid or model calls.
