# 0008: Lint, format, type check and test tools

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

The vidhi TypeScript, Vue and NestJS rules ask for strict TypeScript, typescript-eslint
`strict-type-checked`, eslint-plugin-vue `flat/recommended` with `vue/no-v-html` as an error, a
lint rule that checks layer direction, component tests that act as a user and find elements by
role, automated accessibility checks, and HTTP tests against the Nest app.

## Options considered

The tools below are the usual choice for each job in this stack. The one real alternative was a
pre-made Vue lint config (`@vue/eslint-config-typescript`); it was left out to keep the rules in
one readable file per app.

## Decision

Accepted by the owner on 2027-01-01:

- Lint: ESLint with typescript-eslint `strict-type-checked`, eslint-plugin-vue `flat/recommended`
  (web), and eslint-plugin-import-x `no-restricted-paths` for layer direction. `enum` is banned
  by a lint rule. Prettier formats, and `npm run lint` checks both.
- Type check: `vue-tsc` (web) and `tsc` (api), with `strict` and `noUncheckedIndexedAccess`.
- Web tests: Vitest with jsdom, Testing Library for Vue with user-event, and axe-core for the
  accessibility check.
- Api tests: Vitest with unplugin-swc (so NestJS can still hand classes their dependencies),
  `@nestjs/testing` and supertest.
- Not added yet: Pinia and TanStack Query (web), added with the first feature that needs shared
  state or server data.

## Consequences

- The layer rules are checked in CI, not only by review. The layers and folders are on the
  architecture page.
- axe-core cannot measure colour contrast in jsdom, so that one check is turned off in tests and
  needs a browser check later.
