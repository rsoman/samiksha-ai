# 0007: Zod is the schema library for outside data and settings

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

The vidhi TypeScript rule says outside data (HTTP bodies, API responses, files, environment) is
parsed where it enters by a schema from one Standard Schema library the project names, and the
type comes from the schema. NestJS 12 has a built-in `StandardSchemaValidationPipe`, and
`@nestjs/config` takes a Standard Schema as `validationSchema`.

## Options considered

1. Zod: a widely used Standard Schema library; works with both NestJS pieces above.
2. Valibot or ArkType: smaller bundles, fewer people know them.

## Decision

Zod (owner, 2027-01-01). The api checks its settings with a Zod schema at start-up and runs one
global `StandardSchemaValidationPipe`. The web app adds Zod with its first API call, since it
reads no outside data yet.

## Consequences

- Every new `@Body`, `@Query` and `@Param` declares a Zod schema, with limits on lengths, ranges
  and sizes, and rejects unknown fields.
- A missing or wrong setting stops the api at start-up.
