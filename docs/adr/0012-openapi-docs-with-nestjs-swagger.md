# 0012: OpenAPI documentation with @nestjs/swagger, built from the Zod schemas

- **Status:** proposed
- **Date:** 2027-01-02
- **Supersedes:** none

## Context

Milestone 0.2.0 adds the first product route, `POST /api/summaries`, which answers with a
stream of server-sent events (ADR 0009, `docs/system/summary-stream.md`). Developers building the
web app and anyone testing the api need a discoverable description of the request, the headers
and each event (issue #17). The api has no OpenAPI or Swagger setup today.

Three facts shape the choice:

- Request bodies and settings are already described by Zod schemas (ADR 0007). A second set of
  schema classes would drift from the code.
- OpenAPI 3.0 cannot describe the separate events of a `text/event-stream` response. OpenAPI 3.2
  can, with `itemSchema`. Whether the current `@nestjs/swagger` can produce 3.2 is not confirmed.
- The api closes every route unless it is marked public (ADR 0003). A documentation page is a new
  public surface, and it is not confirmed whether pages added by `SwaggerModule.setup` pass
  through the global route guard.

## Options considered

1. `@nestjs/swagger`, with each schema generated from the existing Zod schema by Zod 4's built-in
   `z.toJSONSchema` and passed to the Swagger decorators as a raw schema object. One new library,
   one source of truth.
2. `@nestjs/swagger` with DTO classes and property decorators. The usual NestJS approach, but it
   repeats every Zod schema as a class.
3. A Zod-to-OpenAPI library (for example `nestjs-zod` or `@asteasolutions/zod-to-openapi`). Adds a
   second new dependency for what Zod 4 now does itself.
4. A hand-written OpenAPI file. No new library, but nothing keeps it in step with the code.

## Decision

Option 1 (proposed, awaiting the owner's approval):

- Add `@nestjs/swagger`, at the major version that matches `@nestjs/core`.
- Generate every documented schema from its Zod schema with `z.toJSONSchema`, including the
  request body and the `stage`, `result` and `error` event payloads. No DTO classes are added for
  documentation.
- Serve the OpenAPI document and the Swagger page only when the setting `API_DOCS_ENABLED` is
  `true`. It defaults to `false`, is meant for local use, and stays off in deployed environments.
- Describe the stream in this order of preference:
  1. If the installed `@nestjs/swagger` can emit OpenAPI 3.2, the `200` response uses
     `text/event-stream` with an `itemSchema` that is one of the three event payloads.
  2. Otherwise, the `200` response declares `text/event-stream`, the three event payloads are named
     schema components, and the route description explains the event framing, the keep-alive
     line and the single final event, with one example of each event.
- The description explains that clients read the response with `fetch` and `response.body` (a
  `ReadableStream`), and that `EventSource` cannot be used because it cannot send a POST body.
- `docs/system/summary-stream.md` stays the source of truth for the contract; the OpenAPI
  document describes the same contract and must not contradict it.

## Consequences

- One new runtime dependency, `@nestjs/swagger`, which includes the Swagger UI assets.
- `z.toJSONSchema` produces JSON Schema 2020-12, which matches OpenAPI 3.1 and later. If the
  library emits OpenAPI 3.0, some keywords (for example nullable values) may need adjusting; the
  first implementation confirms this.
- A test checks that the document lists the route, the body limits and all three event payloads,
  and that nothing is served when `API_DOCS_ENABLED` is `false`. Event examples are checked
  against the same Zod schemas, so they cannot drift.
- Because the page is off by default, the route guard does not need to cover it in deployed
  environments. When enabled, the page is listed in the public routes table of
  `docs/system/architecture.md`.
- Issue #17 follows this ADR. ADR number 0011 is held for the local Ollama provider decision
  (issue #7).
