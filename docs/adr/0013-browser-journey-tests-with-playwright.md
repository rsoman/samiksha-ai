# 0013: Browser journey tests with Playwright, run locally against the real api and Ollama

- **Status:** proposed
- **Date:** 2027-01-02
- **Supersedes:** none

## Context

Milestone 0.4.0 joins the web app, the api and the local Ollama model into one working
application. Every part already has fast tests with fakes, and #16 checks the summary route
against local Ollama from the command line. What no test covers is the reader's journey in a real
browser against the real stack: submit a Gutenberg URL, see each stage appear while the model
works, and read the finished summary, for a short book and for a long one.

Four facts shape the choice:

- Component tests run in jsdom. They cannot show that stages arrive one at a time through the Vite
  dev proxy, and axe-core cannot measure colour contrast there (ADR 0008).
- A summary against local Ollama takes minutes, and CI has no Ollama. Any test of the real stack
  runs on a developer's computer, like the real-Ollama suite of #7 and #16.
- The same journey has to be checked again after later changes: the AWS deploy, the hosted model
  provider and the cache.
- Milestone 0.3.0 issue #27 keeps a manual check for what automation cannot judge well: screen
  reader announcements and how the pages look on screen.

## Options considered

1. Playwright (`@playwright/test`): drives Chromium, Firefox and WebKit from one API, finds
   elements by role and label like Testing Library, waits for elements without fixed sleeps,
   keeps a trace of each failed run, and has an axe-core package for accessibility checks in a real
   browser. Vidhi's project settings already show it as the example browser runner.
2. Cypress: mature, but runs its tests inside the browser, supports fewer browsers, and runs tests
   in parallel only through its paid cloud service.
3. WebdriverIO or Selenium: wide browser support, but more setup and slower, with no advantage for
   one developer's local suite.
4. Hand checks only: no new tool, but nothing can be run again after the deploy or a model change,
   and every check depends on someone repeating the same steps by hand.

## Decision

Option 1 (proposed, awaiting the owner's approval):

- Add `@playwright/test` and `@axe-core/playwright` as development dependencies of the web app
  (current `@playwright/test` release 1.66.1, read from the npm registry on 2027-01-02).
- The suite lives in `web/e2e/`, with its own `playwright.config.ts`, and starts with one npm
  script in `web/` (for example `npm run test:e2e`). Vitest keeps running only `web/tests/`.
- The suite runs against the real api and the developer's local Ollama. Playwright starts the Vite
  dev server itself; the developer starts Ollama and the api as the README describes. Before any
  test, the suite checks that the api and Ollama answer, and skips with a message naming what is
  missing.
- It never runs in CI and sits outside vidhi's test guard, like the real-Ollama suite of #16. A
  PR that changes it pastes the run's output.
- Browsers: Chromium and Firefox. WebKit is added where a developer can run it.
- Tests find elements by role, label and text, as the component tests do, and check structure and
  timing, never the model's wording.
- Each page of the journey gets an axe check in the real browser, with colour contrast included.
- Browsers are downloaded to the developer's computer with `npx playwright install`, never
  committed. Traces and reports go to folders ignored by git.
- Running the suite in CI against a fake model provider is not decided here. It needs a way to
  start the api with a fake provider, and would come with its own ADR.

## Consequences

- Two development dependencies and a browser download of a few hundred megabytes on each
  developer's computer.
- A full run takes several minutes, mostly the long book on the local model. The time depends on
  the developer's computer and is recorded with each run.
- The suite tests behaviour that the earlier milestones built, so its PRs have no failing-first
  evidence. This is the same exception as the suite of #16; the PR says so and pastes a passing
  run instead.
- Because the suite is outside the test guard, vidhi does not freeze its tests. If it later moves
  into CI, `.harness/project.toml` gets a browser runner and `web/e2e/` is added to the test paths.
- `web/tsconfig.json` and the lint setup include `web/e2e/`, so the suite is type checked and
  linted in CI even though it does not run there.
- `docs/system/architecture.md` describes the suite when the first code PR adds it. ADR 0008's
  note that colour contrast needs a browser check is then covered.
