# 0005: Node 24 and npm, with a lockfile per app

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

Both apps need one Node version that CI, local work and the host share. Lambda has offered a
Node 24 runtime since November 2025 (AWS announcement). Node 22 leaves long-term support in April
2027 (inferred from the Node release schedule; check before relying on it).

## Options considered

1. Node 24 with npm: current long-term support, runs on Lambda, npm ships with Node.
2. Node 22 with npm: also on Lambda, but leaves support within months.
3. pnpm or another package manager: faster installs, but one more tool to set up.

## Decision

Node 24, named in `.nvmrc` at the repository root and in each app's `engines`. npm with a
committed `package-lock.json` per app; CI installs with `npm ci` only (owner, 2027-01-01).

## Consequences

- CI reads the Node version from `.nvmrc`, so local work and CI match.
- Each app pins `uuid` to 11.1.1 or later through npm `overrides`, because the Gherkin parser that
  QuickPickle uses asks for 11.0.5, which has a known moderate advisory (GHSA-w5hq-g745-h8pq).
  Remove the override once QuickPickle moves to a newer parser.
