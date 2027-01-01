# 0006: Acceptance scenarios are .feature files run by Vitest through QuickPickle

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

The vidhi TypeScript rule says acceptance scenarios are `.feature` files run by Vitest through
one Gherkin plugin that the project names in an ADR. The owner wants one `.feature` file to run
on its own with `npx vitest run <file> --reporter=junit --outputFile=report.xml`.

## Options considered

1. QuickPickle: Vitest runs the `.feature` file itself as a test file; step definitions live in
   setup files.
2. vitest-cucumber: each `.feature` needs a `.test.ts` wrapper, and the wrapper is what you run.

## Decision

QuickPickle, in both apps (owner, 2027-01-01). Feature files sit in `web/tests/` and `api/test/`,
and step definitions in a `steps/` folder beside them, loaded as Vitest setup files.

## Consequences

- `npx vitest run tests/app.feature` runs one scenario file and can write a JUnit report.
- Step code stays thin and calls the same helpers as unit tests (`tests/helpers/`).
- In the web app's jsdom tests, Vitest must load QuickPickle through Vite (`server.deps.inline`),
  because QuickPickle imports an image helper by a path only Vite resolves.
