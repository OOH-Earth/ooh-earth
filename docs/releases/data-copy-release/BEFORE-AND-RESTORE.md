# Data + copy release — BEFORE and RESTORE

Reference only. **The recoverable build is the Git history and the verified deployment artifacts below, not this file.**

## 1. Exact identities
| Item | Value |
|---|---|
| Production/base commit (frontend live before release) | `b14b1e4` (`origin/maintenance/ui-release-base-infra`, PR #452) — live served bytes verified 379/379 identical to its build on 2026-12-15 |
| PR #456 rivers + ecology head | `e0bd99e` |
| PR #457 media corps head | `9c97cfa` |
| PR #458 calm copy head | `ea6a337` |
| Qualified BACKUP candidate | `7449a96` (src-identical to the final inputs; only an e2e spec differs) |
| Rollback artifact (production-id build of b14b1e4, 379 files, hash list `merged-b14b1e4-PRODUCTION-sha256.txt`) | `~/ooh-release-records/2026-12-11-lanes/deploy-prod` (local release records, not in the repo) |
| Before screenshots (live production, anonymous) | `docs/releases/data-copy-release/screenshots/before/` — 9 routes x phone 390x844 and laptop 1440x900 |
| Before patches (exact reverse diffs) | `docs/releases/data-copy-release/patches/` |

## 2. Two kinds of change — read before restoring anything
### A. Cosmetic wording / layout — restorable on request
- Campaign heading/title/CTAs ("Fund the Offensive"), nav label, donation button, support header, Plans/Support/Store/Home phrases, route metadata strings in `src/lib/routeMeta.js`, `index.html` meta tags, Media Corps empty/failed-load layout.
- To restore selectively: `git checkout b14b1e4 -- <file>` for that file only, or apply a hunk in reverse from `patches/calm-copy-lane.patch` (`git apply -R --include=<file> patches/calm-copy-lane.patch`). Restore whole lane: `git revert -m 1 <merge commit of #458>`.
- After restoring wording, re-run `e2e/positioning-alignment.spec.ts` (it asserts the campaign heading text) and update the expected string with the restored one.

### B. Removed unsourced figures and unresolved provider usage — DO NOT restore casually
- **Rivers legacy samples** (10 records: e.g. "Nakhon Sawan Headwaters WQI 58 pH 7.2 NTU 45", "Bangkok Estuary Station … mercury traces above WHO limit", "Kemble Source WQI 82", "Thames Barrier Monitoring") had no source, date or method. They are still in `src/components/ooh/map/layers/riverData.js` as `RIVER_SOURCES` but `VISIBLE_RIVER_SOURCES = []` gates every display. Restoring means changing that gate and is **not** an appearance change: it re-publishes unverifiable pollution claims about named places. If the old look is wanted, keep the card layout but feed it sourced observations (USGS / UK EA) or clearly labelled illustrative placeholders that carry no place-specific values.
- **Open-Meteo conditions card on Ecology** (`ConditionsCard.jsx`): not part of the production line `b14b1e4` (where Ecology was an unavailable stub); it came in with the ported main-branch Ecology work and was removed in #456 before release, so production never showed it. Recover only from PR #338 history if ever needed. The free Open-Meteo tier is non-commercial and the licence position is unresolved; do not bring it back without a licence decision.
- **War Zones / mushrooms / flora** stay disabled (`UNSUPPORTED_LAYER_IDS` in `unsupportedLayers.js`, unchanged by this release).
- **Media Corps** is not seeded; `src/components/ooh/report/oohMediaCorps.js` (24 companies) has no sources and must not be imported without provenance and a separate approval.

## 3. Previous behaviour per route
- `/rivers`: split view with 10 "hydrology" sample cards (WQI/pH/NTU, CLEAN/MODERATE/HEAVY/TOXIC filter chips), globe markers, "10 results". After: observed stations only (USGS, UK EA) with value, unit, age, source.
- `/ecology`: unavailable stub ("PortalShell … unavailableNote", no layers). After: iNaturalist observation metadata + reference layers; no weather card.
- `/media-corps`: empty registry overlay "No media corps published yet" with no contact route; a failed load looked identical. After: empty / failed (Try again) / filtered states are distinct, links to /report and /contact.
- `/war-zones`: unavailable page, unchanged.
- `/campaign`, `/plans`, `/support`, `/store`, `/`: wording only (table below).

## 4. Previous metadata values (host/PageMeta, public) — captured 2026-12-15 before any live write
| Route | PageMeta title | PageMeta description |
|---|---|---|
| /campaign | `Fund the Offensive — OOH Earth` | `Community-funded treasury for adbusting, mapping, and creative resistance. Support the offensive.` |
| /adbusting | `Adbusting Portal — OOH Earth` | `Creative resistance against outdoor advertising. Subverting, reclaiming, and replacing corporate messaging in public space.` |
| /rivers | `Rivers Portal — OOH Earth` | `Mapping advertising along waterways and the fight to keep riverbanks ad-free.` |
PageMeta ids: /campaign `6a75a501e42b7f999298e379`, /adbusting `6a75a4f64398e7d09d3edcaf`, /rivers `6a75a450046edfdd8024db9e`. Restore = `PUT /api/apps/<prod>/entities/PageMeta/<id>` with only `title`/`description`. og_image, noindex and canonical are not touched. The raw JSON snapshots are kept privately in `~/ooh-release-records/2026-12-15-data-copy/` (not in this repo).
Feature flags: none exist for these surfaces; behaviour is controlled in code (`UNSUPPORTED_LAYER_IDS`, `VISIBLE_RIVER_SOURCES`).

## 5. Proposed changes and reasons
- Rivers/Ecology: NO SOURCE -> NO CLAIM; show only sourced, dated, licensed data; separate failed from empty.
- Media Corps: table is genuinely empty; never present a failed load as an empty registry.
- Copy: calm, welcoming wording without altering payments, pricing, treasury text, token links or participation policy.
- Metadata: align stale PageMeta title/description with the visible page copy.

## 6. Verbatim previous copy (BEFORE) vs new (AFTER), calm-copy lane, from the diff against `b14b1e4`

#### `index.html`

- BEFORE: `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative resistance."`
- AFTER : `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative expression."`
- BEFORE: `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative resistance."`
- AFTER : `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative expression."`
- BEFORE: `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative resistance."`
- AFTER : `content="OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative expression."`

#### `src/components/ooh/AccountMenu.jsx`

- BEFORE: `You're browsing the open map. Sign in to file offenses, earn rank, and shape the`
- BEFORE: `DAO.`
- AFTER : `You're browsing the open map. Sign in to file reports, earn rank, and shape the DAO.`

#### `src/components/ooh/AuthShell.jsx`

- BEFORE: `Map corporate advertising in public space, put every offense on the record, and`
- BEFORE: `coordinate the creative response — one city at a time. Community-funded, copyleft, and`
- BEFORE: `not for sale.`
- AFTER : `Map advertising in public space, add what you see to the public record, and take part`
- AFTER : `in creative responses — one city at a time. Community-funded, copyleft, and not for`
- AFTER : `sale.`

#### `src/components/ooh/CampaignAtlas.jsx`

- BEFORE: `Not ads — interventions. Each plate is a creative resistance logged in the field and`
- AFTER : `Not ads — interventions. Each plate is a creative intervention logged in the field and`

#### `src/components/ooh/CityGrid.jsx`

- BEFORE: `subtitle="Under-documented — advertising offenses go unrecorded."`
- AFTER : `subtitle="Under-documented — much advertising goes unrecorded."`

#### `src/components/ooh/CityPulse.jsx`

- BEFORE: `// Resistance index by city`
- AFTER : `// Air & advertising index by city`
- BEFORE: `A composite score per city — blending documented advertising offenses against live PM2.5`
- BEFORE: `air pollution. The higher the index, the harder the air is working against the people`
- BEFORE: `who breathe it.`
- AFTER : `A composite score per city — blending documented advertising against live PM2.5 air`
- AFTER : `pollution. The higher the index, the harder the air is working against the people who`
- AFTER : `breathe it.`
- BEFORE: `// computing resistance index…`
- AFTER : `// computing index…`
- BEFORE: `// Index = offense density (50%) + PM2.5 over WHO limit (50%) · live air data via`
- AFTER : `// Index = advertising density (50%) + PM2.5 over WHO limit (50%) · live air data via`

#### `src/components/ooh/DonationMomentum.jsx`

- BEFORE: `// Field offensive — live`
- AFTER : `// Community support — live`
- BEFORE: `<Rocket className="h-3.5 w-3.5" /> Fund the offensive`
- AFTER : `<Rocket className="h-3.5 w-3.5" /> Support OOH Earth`

#### `src/components/ooh/FieldWorkflow.jsx`

- BEFORE: `d: 'Notice the surface. Every offense starts with someone who stops walking.',`
- AFTER : `d: 'Notice the surface. Every record starts with someone who stops walking.',`
- BEFORE: `t: 'Tag the offense category',`
- BEFORE: `d: 'Classify the harm across the nine categories of corporate advertising.',`
- AFTER : `t: 'Choose the advertising category',`
- AFTER : `d: 'Classify what you see across the nine categories of advertising.',`
- BEFORE: `t: 'Document the creative resistance',`
- AFTER : `t: 'Document the creative response',`

#### `src/components/ooh/ImpactLedger.jsx`

- BEFORE: `Direct line to the resistance. Signal an intervention, request field support, or route a`
- AFTER : `Direct line to the team. Signal an intervention, request field support, or route a`

#### `src/components/ooh/Leaderboard.jsx`

- BEFORE: `Resistance Index`
- AFTER : `Contributor Leaderboard`
- BEFORE: `Combined resistance score`
- AFTER : `Combined contributor score`

#### `src/components/ooh/LiveActivityFeed.jsx`

- BEFORE: `label: 'Offense logged',`
- AFTER : `label: 'Record logged',`
- BEFORE: `title: e.data?.title || 'Offense logged',`
- AFTER : `title: e.data?.title || 'Record logged',`

#### `src/components/ooh/Mandate.jsx`

- BEFORE: `title: 'Distributed resistance',`
- BEFORE: `body: 'Open-source field protocol so any city can stand up a chapter. No headquarters, no gatekeepers — local autonomy, shared doctrine.',`
- AFTER : `title: 'Community-led chapters',`
- AFTER : `body: 'Open-source field protocol so any city can stand up a chapter. No headquarters, no gatekeepers — local autonomy, shared practice.',`
- BEFORE: `body: 'Corporate accountability and a public-record archive of advertising offenses.',`
- AFTER : `body: 'A public record of documented advertising, open to communities and researchers.',`

#### `src/components/ooh/MetroKit.jsx`

- BEFORE: `9 Offense Categories`
- AFTER : `9 Advertising Categories`
- BEFORE: `{/* 2 · Global Offense Map — inverted card */}`
- AFTER : `{/* 2 · Global Atlas Map — inverted card */}`
- BEFORE: `Global Offense Map`
- AFTER : `Global Atlas Map`

#### `src/components/ooh/MiniMapStack.jsx`

- BEFORE: `A live cross-section of documented advertising offenses, streamed straight from the`
- BEFORE: `field.`
- AFTER : `A live cross-section of documented advertising, streamed straight from the field.`

#### `src/components/ooh/MovementContext.jsx`

- BEFORE: `intro = "OOH Earth is a new, community-funded, copyleft platform — early access, seeking founding backers. But the resistance we're mapping is not new. Organised subvertising has been reclaiming public space since 2012.",`
- AFTER : `intro = "OOH Earth is a new, community-funded, copyleft platform — early access, seeking founding backers. But the movement we're mapping is not new. Organised subvertising has been reclaiming public space since 2012.",`

#### `src/components/ooh/NavMenu.jsx`

- BEFORE: `{ to: '/campaign', label: 'Fund the Offensive', status: 'testing' },`
- AFTER : `{ to: '/campaign', label: 'Support OOH Earth', status: 'testing' },`
- BEFORE: `'Fund the Offensive': Heart,`
- AFTER : `'Support OOH Earth': Heart,`
- BEFORE: `// resistance`
- AFTER : `// community`

#### `src/components/ooh/OperativeNetwork.jsx`

- BEFORE: `The resistance`
- AFTER : `The community`
- BEFORE: `are ours and honest. The wider resistance is not new: since ~{MOVEMENT.since} the global`
- AFTER : `are ours and honest. The wider movement is not new: since ~{MOVEMENT.since} the global`

#### `src/components/ooh/QuickCapture.jsx`

- BEFORE: `Photograph the offense`
- AFTER : `Photograph the advertising`

#### `src/components/ooh/SpotIdentifyTag.jsx`

- BEFORE: `// resistance with infrastructure`
- AFTER : `// creativity with infrastructure`

#### `src/components/ooh/fieldid/FieldIdBack.jsx`

- BEFORE: `'Document every corporate advertising offense on the public record.',`
- AFTER : `'Document advertising in public space on the public record.',`

#### `src/components/ooh/fundConfig.js`

- BEFORE: `tagline: 'Fund the Field Offensive',`
- AFTER : `tagline: 'Support community creativity',`

#### `src/components/ooh/gamification/GamificationWidget.jsx`

- BEFORE: `Log in to track your XP, earn merit badges, complete daily missions, and climb the`
- BEFORE: `resistance leaderboard.`
- AFTER : `Log in to track your XP, earn merit badges, complete daily missions, and climb the community`
- AFTER : `leaderboard.`

#### `src/components/ooh/guides/JourneySteps.jsx`

- BEFORE: `body: 'Switch between 2D map and 3D globe. Filter markers by type and status, tap any pin for the offense card, and claim a lead to adopt a landmark for intervention.',`
- AFTER : `body: 'Switch between 2D map and 3D globe. Filter markers by type and status, tap any pin for its record card, and claim a lead to adopt a landmark for intervention.',`
- BEFORE: `body: 'Capture a photo of an advertising offense, geo-tag it, categorize the offense and submit. Captures queue offline-first and auto-sync when connectivity returns — watch the Sync badge.',`
- AFTER : `body: 'Capture a photo of an advertisement, geo-tag it, choose its category and submit. Captures queue offline-first and auto-sync when connectivity returns — watch the Sync badge.',`
- BEFORE: `body: 'Back the offensive via Stripe checkout, copy a crypto treasury address, or leave a funding lead. Every contribution is logged on the public record and tracked by the live DonationWatcher.',`
- AFTER : `body: 'Support the project via Stripe checkout, copy a crypto treasury address, or leave a funding lead. Every contribution is logged on the public record and tracked by the live DonationWatcher.',`
- BEFORE: `body: 'Contributors open the open-source brand & UI kit to copy color tokens, type styles, components and theme modes into Framer, Tailwind or plain CSS — extend the resistance.',`
- AFTER : `body: 'Contributors open the open-source brand & UI kit to copy color tokens, type styles, components and theme modes into Framer, Tailwind or plain CSS — help the project grow.',`

#### `src/components/ooh/sitemapData.js`

- BEFORE: `desc: 'Issue-scoped views of the atlas. Public map portals for each front of the offensive.',`
- AFTER : `desc: 'Issue-scoped views of the atlas. Public map portals for each theme of the atlas.',`
- BEFORE: `ux: 'Environmental front: greenwashing offenses and ecological reclaim of ad space.',`
- AFTER : `ux: 'Environmental view: advertising and the ecological use of shared space.',`
- BEFORE: `name: 'Fund the Offensive',`
- AFTER : `name: 'Support OOH Earth',`

#### `src/components/ooh/support/SupportFaq.jsx`

- BEFORE: `q: 'How do I report an advertising offense?',`
- AFTER : `q: 'How do I report advertising I see?',`

#### `src/lib/routeMeta.js`

- BEFORE: `'OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative resistance.';`
- AFTER : `'OOH Earth is an open-source, community-funded adbusting platform that documents outdoor advertising and supports community-led creative expression.';`
- BEFORE: `desc: 'Creative resistance against outdoor advertising. Subverting, reclaiming, and replacing corporate messaging in public space.',`
- AFTER : `desc: 'Creative responses to outdoor advertising — reimagining messages in shared public space with community art.',`
- BEFORE: `title: 'Fund the Offensive — OOH Earth',`
- AFTER : `title: 'Support community creativity — OOH Earth',`

#### `src/pages/Home.jsx`

- BEFORE: `body: 'An open-source, community-funded atlas of public-space advertising — and the resistance reclaiming it. This tour walks you through the front line.',`
- AFTER : `body: 'An open-source, community-funded atlas of public-space advertising — and the people reimagining it. This tour walks you through the app.',`
- BEFORE: `title: 'Join the resistance',`
- AFTER : `title: 'Join the community',`

#### `src/pages/Plans.jsx`

- BEFORE: `'Report offenses across 9 categories — no account needed',`
- AFTER : `'Document advertising across 9 categories — no account needed',`
- BEFORE: `a: 'It is a radical platform designed for mapping, resisting, and replacing corporate outdoor advertising with public art, culture, and truth.',`
- AFTER : `a: 'It is an open-source platform for mapping and understanding outdoor advertising in shared space, and for reimagining it with community art, culture, and participation.',`
- BEFORE: `Fuel the movement.`
- AFTER : `Support the work.`
- BEFORE: `Take back the streets.`
- AFTER : `Share the streets.`
- BEFORE: `OOH Earth is a radical platform for mapping, resisting, and replacing corporate`
- BEFORE: `outdoor advertising with public art, culture, and truth. The tools are free for`
- BEFORE: `everyone — support keeps them that way.`
- AFTER : `OOH Earth is an open-source platform for mapping and understanding outdoor`
- AFTER : `advertising, and for reimagining shared space with community art and culture. The`
- AFTER : `tools are free for everyone — support keeps them that way.`
- BEFORE: `there, share what you find, and support the people reclaiming their streets.`
- AFTER : `there, share what you find, and support the people caring for their streets.`
- AFTER : `<li>A public realm that belongs to the people who live in it.</li>`
- BEFORE: `Fewer ads make for calmer, happier streets — and a public realm that belongs to`
- BEFORE: `the people who live in it.`
- BEFORE: `</li>`
- BEFORE: `<li>`
- BEFORE: `Join a global network documenting corporate visual pollution. Every pin on the`
- BEFORE: `map is data the advertising industry doesn't want public.`
- AFTER : `Join a global network documenting advertising in public space. Every pin on the`
- AFTER : `map is a public record anyone can explore.`
- BEFORE: `Tools that make documenting corporate advertising simple — flagging offenses`
- BEFORE: `across 9 categories, connecting communities from São Paulo to Mumbai, Lagos to`
- BEFORE: `London.`
- AFTER : `Tools that make documenting advertising simple — recording it across 9 categories,`
- AFTER : `connecting communities from São Paulo to Mumbai, Lagos to London.`
- BEFORE: `Pick how you back the movement`
- AFTER : `Pick how you support the project`
- BEFORE: `email needed. Some supporter benefits roll out as the movement grows; every payment`
- AFTER : `email needed. Some supporter benefits roll out as the project grows; every payment`

#### `src/pages/Store.jsx`

- BEFORE: `body: 'Field research, digital products, and drops — all built on this platform and sourced from our own data. Every sale funds the Field Offensive.',`
- AFTER : `body: 'Field research, digital products, and drops — all built on this platform and sourced from our own data. Every sale supports OOH Earth’s work.',`
- BEFORE: `built on oohearth.app. Every sale funds the Field Offensive: no ads.`
- AFTER : `built on oohearth.app. Every sale supports OOH Earth's work: no ads.`

#### `src/pages/SuperCard.jsx`

- BEFORE: `Every card funds the resistance`
- AFTER : `Every card supports OOH Earth’s work`

#### `src/pages/Support.jsx`

- BEFORE: `// Support · Help & fund the resistance`
- AFTER : `// Support · Help & community funding`
- BEFORE: `Get answers, reach the agency, or back the offensive. OOH Earth is open-source and`
- AFTER : `Get answers, reach the agency, or support the project. OOH Earth is open-source and`
- BEFORE: `// Fund the offensive`
- AFTER : `// Support OOH Earth`

## 7. Remaining open follow-ups (not resolved by this release)
- Site-wide Open-Meteo usage (nav air-quality widget, CityPulse, GlobeHud, AirCommons, TelemetryBar, AmbientPulse, ArLens) — licence unresolved.
- The unverified "nonprofit core" claim (CommandCenter.jsx, OnChain.jsx) and the token/crypto copy and links — separate owner decision.

## 8. Release outcome (added after deploy, 2026-12-15)
- Squash-merged into `maintenance/ui-release-base-infra`: #456 `2d5d2a3`, #457 `f04380e`, #458 `23928ce` (merged tree identical to the qualified candidate `bfc15a2`; BACKUP-qualified build `7449a96` differs only in an e2e spec).
- Production frontend deployed from `23928ce` (production-id build, no rebuild during promotion); served 380/380 identical to the deployed artifact; `release-manifest.json` git_sha `23928cea6cadf5b87dcc2971429d91d070493eec`.
- Rollback: production-id build of `b14b1e4`, 379 files, hash-verified identical to the live bytes before deploy, kept in the private release records (`2026-12-15-data-copy/rollback-b14b1e4`, list `rollback-b14b1e4-sha256.txt`). Redeploy with `base44 site deploy --no-build --yes --app-id <prod>` from that folder.
- PageMeta (title/description only; image, canonical, noindex untouched): /campaign, /adbusting, /rivers updated; before-values in section 4. Restore script kept privately (`RESTORE-pagemeta.sh`).
- After screenshots: `screenshots/after/` (live production, phone and laptop).
- Not changed / still open: `routeMeta.js` `/rivers` description still has the old "fight to keep riverbanks ad-free" string (live PageMeta overrides it; fix in a later code change); the Store catalogue product text mentioning "advertising offenses" comes from backend data, not this release. Site-wide Open-Meteo usage and the unverified "nonprofit core" claim remain open follow-ups.
