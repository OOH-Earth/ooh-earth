# Security Policy

OOH Earth holds community donor funds and real user-submitted data. We take security seriously and appreciate responsible disclosure.

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report privately using GitHub's private vulnerability reporting: open the repository's **Security** tab, choose **Advisories**, then **Report a vulnerability** (direct link: https://github.com/OOH-Earth/ooh-earth/security/advisories/new). Include:

- a description of the issue and where it lives,
- steps to reproduce (or a proof of concept), and
- the potential impact as you see it.

The private report goes to the repository maintainers. We'll work with you on a fix, and credit you if you'd like once it's resolved. Please give us a reasonable window to patch before any public disclosure.

## Secrets

Secrets in this project live in the **environment**, accessed via `Deno.env.get("SECRET_NAME")` — never in source, never committed. `.env` files are git-ignored.

If you find a secret that has been committed to the repository or its history:

1. **Don't** post it in a public issue or PR.
2. Report it privately through the same **Report a vulnerability** form (not by email, not in an issue) so the credential can be rotated.
3. We'll revoke and rotate the exposed secret.

## Scope

Two things are supported, and they are not the same branch:

- **Deployed code:** the live site is built from the production release line, the `maintenance/ui-release-base-infra` branch. Findings against what is live are the priority.
- **Source:** the production release line and the default branch (`main`). `main` can lag the production line, so a report against `main` may already be fixed (or not yet present) in what is deployed; say which you tested.

## On-chain treasury

The project treasury is held in a multi-signature wallet with a public, verifiable address for donor transparency. Treasury security concerns can be raised through the same private channel above.

## Machine-readable contact

`public/.well-known/security.txt` (served at `/.well-known/security.txt`) follows RFC 9116 and must be kept consistent with this file. Its `Policy` link points at this file on the production release line; point it at `main` once `main` carries the same text. Its `Expires` date needs renewing at least yearly.
