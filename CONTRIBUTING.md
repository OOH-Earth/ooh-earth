# Contributing to OOH Earth

Thanks for helping. OOH Earth is an early-stage, open-source project run by one founder, David
Sidhom. It handles user accounts and user-submitted photographs and locations, so we work
carefully. This page tells you what you can safely do, and how.

## First principles

- **We record observations; we do not accuse.** Wording in the app, issues and PRs should describe
  what was seen, not allege wrongdoing.
- **Licences.** Code is under [AGPL-3.0](./LICENSE). By contributing code you agree it is released
  under that licence. For content and design, [LICENSE-CONTENT.md](./LICENSE-CONTENT.md) carries a
  CC BY-SA 4.0 notice whose scope is under review (see the README). Do not add photographs, data or
  third-party assets to the repository unless you made them or their licence clearly allows it, and
  say where they came from in the PR.
- **Honest pushback is welcome.** If a decision looks wrong, open an issue and say why.

## Start here (about an hour)

1. Follow [docs/CONTRIBUTING-WITHOUT-BASE44.md](https://github.com/OOH-Earth/ooh-earth/blob/main/docs/CONTRIBUTING-WITHOUT-BASE44.md). It installs,
   builds and tests the project with no Base44 account and no credentials, and lists what you can
   and cannot do without one.
2. Open an issue describing a small change before you start.
3. Make a focused change, run the checks below, and open a pull request.

## What you can do without maintainer access

- Frontend code in `src/` that can be developed and tested with the mocked test suite.
- Unit tests for pure helpers, documentation, and accessibility fixes.
- Deno tests for backend function logic that already has offline tests.

## What only maintainers do

Maintainers handle anything that touches the live service: deploying backend functions or entity
changes, publishing the frontend, changing hosting settings or secrets, and anything involving
production or the BACKUP/sandbox app. Do not try to do these, and do not ask for credentials in
issues. Describe the change you need and a maintainer will sequence it.

Also maintainer-owned: legal wording, privacy and consent handling, account and data deletion,
database access rules, and how records are counted or described publicly. Open an issue to discuss
these; do not open a PR that changes them.

## Safety rules

- **Never point your local build at the live app.** `npm run dev` needs `VITE_BASE44_APP_ID` (copy
  `.env.example` to `.env.local`). It refuses to start without it, and refuses the production app id
  unless `VITE_ALLOW_PRODUCTION_BACKEND=true` is also set. A production build without the variable
  still falls back to the production app. Use the mocked tests.
- **No secrets in code.** Backend functions read them with `Deno.env.get("SECRET_NAME")`. Never
  commit keys, tokens, webhook URLs or `.env` files. If you find a committed secret, report it
  privately as described in [SECURITY.md](./SECURITY.md); do not post it in an issue or PR.
- **Mind pagination.** `entity.list()` defaults can silently undercount. Paginate explicitly when
  you need accurate totals.
- **No uploads, model calls or real submissions** while testing.

## Before you open a pull request

```bash
npm run lint
npm run typecheck
npm run build
```

Run the unit or Playwright tests that cover what you changed (the setup guide lists them). CI runs
the full pipeline; see [CI_PIPELINE.md](./CI_PIPELINE.md) for what blocks a merge.

## Pull requests

1. Branch from `main` with a short name (`fix/map-marker-drift`). `main` is **not** the deployed
   source: the live site is built from `maintenance/ui-release-base-infra`. If you are fixing
   something you see on the live site, say so and a maintainer will tell you which branch to
   target. See [BRANCHING_STRATEGY.md](./BRANCHING_STRATEGY.md).
2. Keep each PR to one concern.
3. Title it with [Conventional Commits](./RELEASE_PROCESS.md) (`fix: …`, `docs: …`). Squash merges
   use the title as the commit message.
4. Fill in the PR template: what changed, why, and how you tested it.
5. Say plainly if your change affects production or data so a maintainer can sequence it.

## Sensitive paths

Changes under `.github/`, `base44/`, `scripts/`, `package.json`, `package-lock.json` and any payment,
access or wallet function need a reviewer who reads **every changed line** (including lockfile
changes and generated files), not just the summary.

- Nobody working on this project will ever ask you for a credential, token, password or access code.
  If someone does, do not send it; report it privately (see [SECURITY.md](./SECURITY.md)).
- Do not run tests, scripts or deployments against production, and do not create real submissions,
  uploads or payments there, without explicit written authorisation from a maintainer.
- `.github/CODEOWNERS` is advisory: it requests a review but does not block a merge unless repository
  settings require code-owner review.

## Release control

Contributors prepare pull requests. Authorised maintainers review them, and David Sidhom approves
publication and release. Do not assume that merging and deploying are independent: this project is
hosted on Base44 and the repository is kept in step with the live app, so treat every merge as
something that may reach the live service. Only maintainers decide when anything is published.

Review is by maintainers. We have not set a response-time commitment yet, so please be patient; a
quiet PR is not a rejection.

## Voice

User-facing copy is plain, factual and calm: British English, "we", observations rather than
accusations. Match the surrounding pages.

## Conduct

See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## Questions

Open a [GitHub issue](https://github.com/OOH-Earth/ooh-earth/issues/new/choose). Report security
problems privately, not in an issue ([SECURITY.md](./SECURITY.md)).
