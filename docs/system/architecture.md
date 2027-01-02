# Architecture

How Samiksha AI is built today, and where the parts that are not built yet will go. The product
features built so far are the link check and the book fetch, and no route calls them yet. Product
behaviour is in
[the PRD](../requirements/prd.md); the reasons for each choice are in [the ADRs](../adr/).

## Parts

| Part | Folder | What it is |
|---|---|---|
| Web app | `web/` | Vue 3 and TypeScript, built by Vite into static files. One page today: a placeholder home page. |
| Api | `api/` | NestJS and TypeScript. One route today: `GET /health`. |

Each part has its own `package.json`, lockfile, lint, type check and tests, and its own CI job.

## Where it runs (ADR 0004, ADR 0010)

```
Browser ──> CloudFront ──> S3 site bucket           (web app, static files)
                      └──> /api/* ──> API Gateway REST (streaming)
                                       └──> Lambda: NestJS with Lambda Web Adapter
                                              ├──> S3 cache bucket    (finished summaries)
                                              ├──> Gutenberg mirror   (book details and text)
                                              └──> model provider     (hosted, behind one interface)
```

One CloudFront domain serves the pages and the api, so the browser needs no cross-origin setup.
A summary is one streamed request (ADR 0009): the api reports each real stage, then the result,
then closes the stream. There is no database, queue, worker function or polling. The api sends a
keep-alive line every 15 seconds so CloudFront, which waits 30 seconds between pieces of a
response, keeps the stream open. The AWS setup is in [aws-infrastructure.md](aws-infrastructure.md)
and the stream's events in [summary-stream.md](summary-stream.md). Nothing is deployed yet.

## Layers

A layer uses only the layers below it. ESLint checks the direction in CI
(`import-x/no-restricted-paths`, plus `no-restricted-imports` for the core layer).

### Web app (`web/src/`)

| Layer | Folder | Holds |
|---|---|---|
| Route views | `features/<feature>/views/` | pages, loaded lazily by the router |
| Composables | `features/<feature>/composables/` | what a screen does, in order |
| API module and adapters | `api/` | one function per api endpoint; the summary stream reader goes here |
| Domain | `domain/` | plain TypeScript types and rules, no Vue and no browser API |

Today only `features/home/views/HomeView.vue` exists, with `App.vue`, `router.ts` and `main.ts`
(the one file that does work when it loads). Colours, fonts and spacing live only in
`styles/tokens.css`.

### Api (`api/src/`)

| Layer | Folder in each feature | Holds |
|---|---|---|
| Entry points | `<feature>/entry/` | controllers: routes, input schemas, response shapes, writing the event stream |
| Use cases | `<feature>/use-cases/` | services: what happens and in what order, as a stream of events that knows nothing about HTTP |
| Adapters | `<feature>/adapters/` | the S3 cache, the Gutenberg client and the model provider, each behind an interface |
| Core | `<feature>/core/` | plain TypeScript: domain types, the cache key, event types, domain errors |

Today `summaries/core/book-link.ts` is the link check: it turns a reader's link into a book id or a
refusal. `summaries/use-cases/book-fetch.service.ts` is the book fetch: it turns a book id into the
book's text, title, author and page address, or a failure. Its adapters in `summaries/adapters/`
get the two files from the Gutenberg mirror. Every request, redirects included, goes only to checked
public addresses, and each file has a size limit and a time limit.

Cross-cutting pieces at the edge, registered once in `app.module.ts`:

- `security/route-guard.ts`: refuses every route not marked with `PublicRoute()` (ADR 0003).
- `errors/error-filter.ts`: keeps the status of HTTP errors and turns any other error into a 500
  with no detail.
- `StandardSchemaValidationPipe`: checks each route input against its Zod schema (ADR 0007).
- `config/settings.ts`: the Zod schema for settings, checked by `ConfigModule` at start-up.

## Public routes

| Route | Why it is public |
|---|---|
| `GET /health` | the host checks that the api is running |

The planned `POST /api/summaries` will also be public, with rate limits (see Planned work).

## Data (ADR 0002)

S3 is the only store. A finished summary is one JSON object in a private cache bucket, at
`summaries/<cache key>.json`, where the key is a SHA-256 hash of the book id, prompt and template
version, model id and version, and the settings that change the output. The app ignores an entry
after its expiry time (30 days by default), and an S3 lifecycle rule deletes old objects. The
skeleton has no cache code yet.

## Outside services

| Service | Used for | Called from | In the skeleton |
|---|---|---|---|
| Project Gutenberg mirror | each book's details file and text file | `summaries/adapters/` | yes; no route calls it yet |
| Model provider (not chosen) | summaries, behind one provider interface | an api adapter | not yet |
| Amazon S3 (cache bucket) | finished summaries | an api adapter | not yet |
| AWS S3, CloudFront, API Gateway, Lambda | hosting | none (infrastructure) | not yet |

## Settings

| Setting | Part | Default | Meaning |
|---|---|---|---|
| `PORT` | api | 3000 | port the api listens on (8080 inside Lambda, for the Web Adapter) |
| `GUTENBERG_MIRROR_URL` | api | `https://gutenberg.pglaf.org` | the copy of Project Gutenberg that books are fetched from (https only) |
| `GUTENBERG_MAX_BOOK_BYTES` | api | 4194304 | the largest book text that is fetched (102400 to 20971520) |
| `GUTENBERG_REQUEST_TIMEOUT_SECONDS` | api | 30 | the time limit for fetching one file (5 to 120) |

Settings are read in one place per part, and `api/.env.example` lists them with safe values.
Secrets never reach the web app. Planned settings (cache bucket, cache days, time limits, model
provider) are listed in [aws-infrastructure.md](aws-infrastructure.md).

## Planned work

Each item is a later change, in this order, and none is built in the skeleton:

1. Summary stream route in the api: `POST /api/summaries`, the event writer, keep-alive lines,
   stopping work when the client disconnects, and the time limits of ADR 0009.
2. S3 cache adapter: key, read with checks, write only finished summaries, logged failures.
3. Text preparation: cleaning the fetched text and splitting it where needed.
4. Model provider interface and the first hosted provider, with timeouts and one retry.
5. Web app: the Generate Summary form, busy state from the click, the stream reader and the
   result page.
6. Rate limits on the summary route (API Gateway throttling and an app limit).
7. Infrastructure as code (Terraform, with its own ADR and style rule).
8. In vidhi: change the NestJS rule on long work so a streamed request with real progress is
   allowed (ADR 0009).
