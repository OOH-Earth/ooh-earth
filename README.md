# OOH Earth

An early-stage, independently developed open-source project. We document outdoor advertising and
shared public space, and make eligible records public. **We record observations; we do not accuse.** A
record says what someone saw, where and when. It is not a finding of fault, an expert
identification or a legal claim.

[oohearth.app](https://oohearth.app) · [ooh.earth](https://ooh.earth)

## Where the project stands

- **Early stage.** Features are at different levels of maturity. [KNOWN_ISSUES.md](./KNOWN_ISSUES.md)
  lists what is known to be incomplete or wrong.
- **Independently developed, one founder, no formal team.** David Sidhom, Founder. There is no
  confirmed incorporated entity, charity or fiscal host at present, and no volunteer team is
  implied.
- **Financial contributions are paused.** The project is confirming its legal and fiscal
  arrangements first. Nothing in this repository should be read as an appeal for money.
- **Contributions of code and ideas are welcome**, within the boundaries below.

## What it does today

- A map of documented advertising and public-space records, with moderation status shown where
  available.
  Records include community submissions and imported reference points.
- A report form and a quick-capture flow. New submissions are saved as pending and are not public
  unless a moderator verifies them.
- Experimental tools (for example an AI-assisted ad scanner). Treat their output as suggestions.
- **Not released:** recording wildlife and pollution observations is being explored and is not a
  working feature.

What works in the live app can differ from what is on `main`: see
[SECURITY.md](./SECURITY.md#scope) for how the deployed and source branches relate.

## Not for sale

OOH Earth is anti-VC by design. There is no exit, no acquisition, no growth-at-all-costs. The code
is copyleft so it can never be enclosed.

## Contribute in about an hour

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md).
2. Follow [docs/CONTRIBUTING-WITHOUT-BASE44.md](https://github.com/OOH-Earth/ooh-earth/blob/main/docs/CONTRIBUTING-WITHOUT-BASE44.md) to install,
   build and run the tests **without any Base44 account or credentials**.
3. Open an issue to propose something small before you start.

Please do not run the app against the live backend while developing; the setup guide explains why
and what to do instead.

## How it is built

- **Frontend:** React + Vite + Tailwind in `src/`.
- **Hosting:** the app is hosted on [Base44](https://base44.com), which also provides the backend,
  data and sign-in.
- **Backend and data:** backend functions are Deno code in `base44/functions/<name>/` and data
  models are in `base44/entities/`. Only maintainers can deploy them.
- **Secrets** live in the hosting environment only, never in code. See [SECURITY.md](./SECURITY.md).
- Environment variables the repository reads: [.env.example](./.env.example).

## Licence

- **Code:** [GNU AGPL-3.0](./LICENSE).
- **Other material:** [LICENSE-CONTENT.md](./LICENSE-CONTENT.md) states that non-code material,
  including project data and design, is CC BY-SA 4.0. **That statement is under review.** It was
  written before the project defined what contributors agree to, and it does not by itself show
  what rights apply to a particular contributor photograph or imported record. No licence for
  contributor photographs has been adopted yet, so do not assume any photograph or imported record
  is free to reuse. If you want to reuse project content, ask first.

## Security

Report vulnerabilities privately through GitHub: see [SECURITY.md](./SECURITY.md). Do not open a
public issue for a security problem.

## Questions and contact

- Questions about the code or the project: [GitHub issues](https://github.com/OOH-Earth/ooh-earth/issues/new/choose).
- General enquiries: hello@ooh.earth
- Security reports: privately through GitHub, as described under Security. Please do not use the
  general inbox for them.

David Sidhom, Founder.
