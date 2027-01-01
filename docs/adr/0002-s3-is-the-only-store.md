# 0002: Amazon S3 is the only store, and holds the summary cache

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none. An earlier draft of this record, never merged, chose PostgreSQL on
  Neon. That choice is withdrawn: Samiksha uses no database.

## Context

The only data the MVP keeps is a finished summary, reused for a configurable 30 days for the same
book and generation settings (PRD section 4.8). There are no accounts, history or other records
(PRD section 2.2). The owner wants the fewest services and the lowest cost (2027-01-01).

## Options considered

1. Amazon S3 only: no server to run, pay per object and request, lifecycle rules delete old
   objects. No queries and no locking.
2. PostgreSQL (Neon or RDS): queries, keys and transactions, but a database to run and pay for,
   for one kind of record.
3. DynamoDB or Redis: built-in expiry, but one more service. The owner ruled out any database.

## Decision

Amazon S3 is the only store (owner, 2027-01-01). Finished summaries are JSON objects in a private
cache bucket. PostgreSQL, Neon, Redis and any other database are not used.

**Cache key.** A SHA-256 hash of a canonical JSON object with the Gutenberg book id, the prompt
and template version, the model id and version, and the generation settings that change the
output. The submitted URL is never part of the key, so two links to the same book share one entry.
Object path: `summaries/<cache key>.json`.

**Cache object.** Cache schema version, book id, title, author (when known), Gutenberg page URL,
summary text, prompt and template version, model id and version, generation settings, generated
time and expiry time. The summary fields match the stream's `result` event, so a cached entry is
sent as it is.

**Reading.** Work out the key, read the object, check it against its schema, the cache schema
version and the expiry time. Only a valid, unexpired entry is used. A missing, expired or invalid
entry, or a failed read, means the summary is generated again; a failed read is logged.

**Writing.** Only a complete summary that passed output checks is written, with one `PutObject`
of the whole object. S3 updates one key atomically (its consistency model), so a reader sees either the old
or the new object, never a partial one. A failed write is logged, the reader still gets the summary,
and nothing reports the cache as saved.

**Expiry.** The app checks the expiry time in the object (30 days by default, a setting). S3 does
not read that field, so a lifecycle rule on `summaries/` also deletes objects a day after the
longest expected lifetime. When the lifetime setting changes, the lifecycle rule changes with it.

## Consequences

- Two readers who ask for the same uncached book at the same time both generate it, and both pay
  for a model call; the last write wins, and both objects are valid. This is accepted for the MVP.
  If it costs too much, a later change can add a short-lived claim object written with
  `If-None-Match: *`, which S3 refuses when the object already exists.
- A database comes back only with a need S3 cannot meet, such as accounts, reading lists, queries
  across summaries, or reliable locking between requests.
- Bucket, IAM and lifecycle settings are in `docs/system/aws-infrastructure.md`.
