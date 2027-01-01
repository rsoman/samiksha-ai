# 0001: A Vue 3 web app and a NestJS api, as two apps in one repository

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

Samiksha AI needs a responsive page where a reader pastes a Project Gutenberg link, and a server
that fetches the book, calls a model and keeps a cache (PRD sections 2.1 and 6.4). The owner chose
the stack: Vue 3 with TypeScript for the web, NestJS with TypeScript for the api. The vidhi rules
for TypeScript, Vue and NestJS apply.

## Options considered

1. Two apps, `web/` and `api/`, each with its own `package.json` and lockfile: each installs,
   tests and deploys alone; shared code needs a package later.
2. One npm workspace with shared packages: less repeated setup, but more tooling before any
   feature needs it.

## Decision

Two apps in one repository, `web/` and `api/`, each with its own `package.json`, lockfile and
tests (`web/tests/`, `api/test/`). Nothing is shared between them yet.

## Consequences

- CI runs one job per app, and a change to one app does not reinstall the other.
- If the two apps need the same types later (for example the summary shape), that is a new ADR
  for a shared package.
