# Contributing without a Base44 account

You do not need a Base44 account, credentials or access to the live app to work on most of the
frontend. This page says exactly what works without one, what does not, and how to avoid touching
production by accident.

Everything below was run on a clean checkout of `main` (24 December 2026) with Node 20.20.2, the
version CI uses. Times are from one machine and are measurements, not promises.

## The one thing to know first

If `VITE_BASE44_APP_ID` is not set, the frontend falls back to the **production** app id
(`src/lib/app-params.js`). An unmocked `npm run dev` therefore makes real requests to the live
backend. **Do not use it.** Use the mocked tests below. (Changing this fallback is a maintainer
decision.)

## Setup

Requirements: Node 20 and npm. Nothing else is installed globally.

```bash
git clone https://github.com/OOH-Earth/ooh-earth.git
cd ooh-earth
npm ci                       # ~55 s, needs the npm registry
npx playwright install chromium   # only if you want to run browser tests; needs network
```

Optional: from here on you can switch off the network (for example `unshare -rn` on Linux, then
`ip link set lo up` for loopback) to be certain nothing reaches a real backend. Install and the
browser download are the only steps that need it.

## Commands that work without Base44

| Command | What it proves | Measured |
| --- | --- | --- |
| `npm run build` | The app compiles; static route pages are generated | ~50 s |
| `npm run lint` | ESLint | part of ~95 s with typecheck |
| `npm run typecheck` | TypeScript check of the JS project | see above |
| `npm run test:jarvis` `test:autopilot` `test:production-truth` `test:transaction-integrity` `test:location-quality` `test:geospatial-intelligence` `test:entity-logos` `test:hydro` `test:release` `test:release-utils` `test:release-evidence` `test:ci-workflow-guard` | Pure-logic unit tests (Node's built-in runner) | ~10 s together |
| `npm run test:server-functions` | Deno tests of backend function logic with fake clients (72 pass) | ~7 s |
| `npx playwright test <spec> --project=chromium` | Browser tests against the built app with **all Base44 traffic mocked** by `e2e/fixtures/mockBase44.ts` | ~10 s per small spec; the full suite is slower and runs in CI |

Before running Playwright, run `npm run build`: the tests serve the built `dist/`.

A full pass of install, build and the unit and Deno tests took under three minutes of compute on
the measuring machine, so ten minutes from `git clone` is a reasonable target on a normal
connection. It is a target, not a guarantee.

## Known failing check on `main`

`npm run test:entities-preflight` reports 2 failures ("local entities match the approved backup /
production manifest"). The entity files have drifted from the manifests maintainers hold. This is a
maintainer matter; it is not caused by your setup and you do not need to fix it.

## What does not work without Base44

- **Signing in, accounts and real data.** There is no local backend. Pages that need data stay on
  the loading screen or show empty states when nothing answers.
- **Running backend functions** (`base44/functions/*`) end to end. Their logic can be tested with
  the Deno tests; they cannot be deployed or called for real.
- **Uploads, the AI scanner, payments, maps data** that come from the backend.
- `npm run dev` / `base44 dev` against a real app (see the warning above).

If you need to see a page with data, write or extend a Playwright spec that uses the mock fixture;
that is the supported way. `npx playwright test --ui` lets you watch it.

## Maintainer-only operations

Deploying functions or entity changes, publishing the frontend, hosting settings, secrets,
the production and BACKUP/sandbox apps, and anything that needs `base44` CLI login. If your change
needs one of these, say so in the PR and a maintainer will do it.

## When something goes wrong

- **`npm ci` fails:** check you are on Node 20 (`node -v`) and delete `node_modules`.
- **Browser tests cannot find a browser:** run `npx playwright install chromium`.
- **Playwright reuses an old server on port 4173:** stop whatever is listening there, rebuild, retry.
- **Tests pass alone but fail together:** run with `--workers=1`. Some timing-sensitive specs flake
  under parallel load; tell us which one.
- **Unsure whether you touched production:** stop, and open an issue describing what you ran. Do not
  try to undo anything yourself.
