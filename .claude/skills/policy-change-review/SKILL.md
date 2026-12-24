---
name: policy-change-review
description: "Use when a diff changes behaviour around anonymity, age, contributor licences, deletion, retention, public coordinates, counts, payments or tracking."
---

# policy-change-review

Safety contract: [docs/AGENT_TOOLING.md](../../../docs/AGENT_TOOLING.md). This is a procedure; it does not run or authorise anything.

1. `git diff <base>...HEAD > <file>; node scripts/agent-tooling/checks.mjs policy <file>`. It is a keyword net with false positives and misses; read the diff too.
2. For each flagged behaviour, fill [decision-packet.md](decision-packet.md): before, after, who is affected, existing data and older clients.
3. Separate what the request authorised from what the implementation added (for example: an age declaration does not by itself require an account).
4. Do not choose policy, delete the requirement, or make tests pass by changing who the fixtures are. Ask the owner.
5. Legal research is not approval. A notice is not recorded permission. A self-declaration does not verify age.
