# 0003: No sign-in; every route is closed unless the code marks it public

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

The PRD puts user accounts, registration and authentication out of scope (section 2.2): readers
use Samiksha without an account. The vidhi NestJS and security rules say sign-in is checked once,
at the edge, and that every route is protected unless the code marks it public, so one search
lists the public routes.

## Options considered

1. No sign-in, with a global guard that refuses any route not marked public: matches the PRD and
   the rules; each new reader-facing route needs the mark.
2. No sign-in and no guard: simplest, but breaks the vidhi rule.
3. A real sign-in now (for example an admin key): ready for operator routes, but work the PRD
   puts out of scope.

## Decision

Option 1 (owner, 2027-01-01). A global guard runs before every route. A route or controller
carrying the `PublicRoute()` mark is let through; any other route answers 401. Today the only
public route is `GET /health`.

## Consequences

- Forgetting the mark on a new route fails closed (401), not open.
- The public routes are found by searching for `PublicRoute(`. The architecture page lists them.
- Rate limiting, which the PRD asks for (section 6.3), is separate from sign-in and comes with
  the first reader-facing route.
