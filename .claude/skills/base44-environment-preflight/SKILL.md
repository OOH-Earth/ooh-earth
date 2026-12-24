---
name: base44-environment-preflight
description: "Use before any build, local run, BACKUP deploy or publish of OOH Earth, to prove which Base44 app the frontend and CLI point at."
---

# base44-environment-preflight

Safety contract: [docs/AGENT_TOOLING.md](../../../docs/AGENT_TOOLING.md). This is a procedure; it does not run or authorise anything.

1. Name the target (`backup` or `production`) and the deploy scope (frontend, functions, config, schema, data). Production needs authorisation for this exact candidate.
2. Build with `BUILD_TARGET` and `VITE_BASE44_APP_ID` set explicitly. An omitted id falls back to production (`src/lib/resolveAppId.js`).
3. Run `node scripts/verify-build-target.mjs <dist> <target> --env`. If the script is missing (PR #482 not in this branch), **stop**: do not substitute a grep, and do not use an older manual deploy command to get round it.
4. In the built or served app, confirm where SDK, auth/login and API requests go. A stage banner or a baked id alone does not prove isolation.
5. For CLI calls pass the app id explicitly and list what the command will push. No `entities push` with unexplained differences; no full publish when only one part changed.
6. Record target, app id, SHA, entry file and hashes in the release record.
