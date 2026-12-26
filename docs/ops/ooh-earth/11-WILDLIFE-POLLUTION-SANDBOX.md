# Wildlife / Pollution: local mocked sandbox (NOT a release)

Status: local, mocked, flag-gated. **Production publication is unauthorised.** No Base44 entity,
function, setting, upload, paid call or record exists for this work.

## What it is
`/wildlife` and `/pollution` portals that exist only in a build made with
`VITE_SANDBOX_WILDLIFE_POLLUTION=on` (exact value `on`). In any other build the routes, and the
code behind them, are absent (verified: 0 chunks in the default build, 404 at the URL).
Data lives in memory in one browser tab and is gone on reload. Drafts (text and choices only, never
photos) are kept per account in `localStorage` under `ooh_obs_drafts_v1`.

## Component mapping (Adbusting reuse)
| Need | Reused | New |
|---|---|---|
| Map/list shell, filters, search | `PortalShell` (+ optional `listHeader` slot, no behaviour change when unset) | |
| Modal, focus trap, Escape | `useFocusTrap` | |
| Photo checks / re-encode | `validateImageFile`, `compressImage` | |
| Capture flow | | `ObservationCapture` (notice, photos, where, details, review, pending success) |
| List card | | `ObservationCard` |
| Domain rules | | `src/lib/observations/*` (limits, taxonomy, location, neutral text, AI draft, photo state, draft store, mock backend) |

Not copied from scanAd: any server quota/tenant-media shortcut. There is no server call.

## Behaviour that is enforced and tested
- Wildlife public position is **hidden only**; there is no control to change it. Exact coordinates sit
  in a separate private map, never listed, never in any public or owner projection.
- Pollution: approximate (fixed 0.01 degree grid-cell centre, stated uncertainty) or hidden. Cell size is
  **[OWNER TO CONFIRM]**.
- Free text is **never** public in either domain (words can give away a nest, den, address or private property); the owner still sees it.
  Coordinate-looking text detection remains as a second line of defence only.
- New entries are always pending; status, ownership and public position are decided by the (mock)
  server side and ignored if the client sends them. Only a moderator role can approve.
- Pollution text is neutral: wording that names a cause, a substance or a danger is flagged and AI
  pollution text containing it is replaced wholesale by a neutral sentence.
- AI is optional, one photo only, clearly labelled "Suggested by AI. Not verified.", and sending needs
  an explicit "I reviewed this" tick. AI never sets the contributor's category.
- Limits: 9 photos, 1000-char note, 20 drafts, 50 pending per user, idempotent on a client operation id.
- Wildlife welfare sentence is marked **[NEEDS CHECK against an official source]**.

## Tests
- `npm run test:observations`: 33 unit tests (node --test), also run in CI by a step that fails on a missing script, a failing test or zero collection.
- `e2e/wildlife-pollution-sandbox.spec.ts`: 20 flagged tests on chromium + mobile-chromium
  (`SANDBOX_E2E=1`, flagged build) and 2 default-build tests (routes absent).
- Honest caveats: the Playwright sandbox spec runs only on a flagged build (CI builds the default one, so CI exercises just the
  routes-absent test); emulated browsers only; the privacy boundary of the mock is structural, **not a security
  boundary**. Real protection needs server entities plus row-level rules proven on BACKUP.

## Known gaps (not fixed here)
- Exact coordinates are NOT stored in drafts (the position fields are not saved and must be re-entered; a note
  that looks like coordinates is dropped from the draft), and `backend.switchUser()` drops a signed-out user's mock
  entries and exact coordinates from the tab's memory. What still persists in `localStorage` per account after
  sign-out: draft note text, chosen category, and photo file names (shared-device risk; `purgeOwner` exists but is
  not wired to sign-out).
- `observed_at` defaults to the submission time when left empty and tolerates up to 24h in the future.
- `sandboxEnabled()` in `config.js` and the literal check in `App.jsx` are two copies of the same exact-match rule.

## Deferred (not built)
Real uploads, real model calls, real persistence/moderation, account export, publishing to the
public map for wildlife, progression/Medals, multi-photo AI, cell-size policy sign-off, legal/licensing text.
New entities must be added to `deleteMyAccount`'s owned list when they are created.

## Pre-BACKUP packet (to be answered before ANY BACKUP deployment)
1. **Manifest.** Schema: two new entities (observation record; private location record with owner-only
   read, no list) plus a per-user quota record. Functions: submit, moderate, read-own, and an AI-draft
   function with a server quota. Frontend: this PR. Not yet written, not yet reviewed.
2. **Publication scope / platform blockers.** Backup only, synthetic data only. Blocker: no per-function
   publish exists, so any function change is a full publish. Blocker: row-level rules for the private
   location store must be proven with a non-admin identity (none exists yet).
3. **Synthetic test budget and cleanup.** To be set by the owner: maximum record writes and AI calls,
   named test identities, a deletion script run and read back afterwards. No number is proposed here.
4. **Privacy / licensing assumptions.** Contributors keep rights to their photos; display licence is the
   explicit "display" choice; exact location is for review only; no inference of toxicity or blame;
   ecology advisor approves any wildlife public position before it is allowed.
5. **Reservation / expiry / restoration.** Fresh BACKUP reservation, explicit write-budget approval and a
   peer-acknowledged window; viewing expiry set at reservation; restore BACKUP to the recorded production
   candidate (currently 5c81a80) and hash-verify.
