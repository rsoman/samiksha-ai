# 0009: One streamed request per summary, instead of background jobs and polling

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

A summary takes minutes: the book is fetched, prepared and sent to a model, perhaps in several
parts. The PRD asks for processing feedback from the moment of the click, with real stages only
(section 3.1), and for one simple deployment (section 6.4). The owner wants the fewest moving
parts and the lowest cost, with about five minutes as the target time (2027-01-01).

## Options considered

1. One streamed request: the browser sends one POST, the api does all the work inside that
   request and streams each stage as it happens, then the result. No queue, worker or polling.
2. Background job and polling: the request returns at once, a worker does the work, the browser
   asks for progress. Survives closed tabs and long jobs, but needs a queue or a second function,
   a place to keep job state, and a polling loop.
3. WebSockets: two-way, but more setup than one-way progress needs.

## Decision

Option 1 (owner, 2027-01-01). The flow for one request:

1. The browser shows its busy state at the click, before any answer arrives, and sends one POST.
2. The api checks the URL, works out the cache key and reads the S3 cache.
3. On a hit, it streams the cached result. On a miss, it fetches and prepares the book, calls the
   model provider, checks the output, writes the finished summary to S3 and streams the result.
4. Each stage is sent only when that step really starts. The stream then ends.

The events are defined in `docs/system/summary-stream.md`.

## Time limits

| Layer | Limit (app values are proposed defaults) | Setting |
|---|---|---|
| Whole summary (app) | 10 minutes | app setting, well under Lambda's 15 |
| Model provider call | 5 minutes each | app setting, with the remaining time as a cap |
| Lambda | 15 minutes at most | function timeout set to 15 minutes |
| API Gateway REST stream | 15 minutes at most; 5 minutes without data (regional) | fixed by AWS |
| CloudFront | 30 seconds without data (default response timeout) | a keep-alive line every 15 seconds keeps it open |
| Browser | no fixed limit for `fetch` | the page stops waiting after the app's limit plus a margin |

## Consequences

- A closed tab does not stop the work by itself: Lambda can keep running after the client goes.
  The api watches for the client closing and then stops its outside calls and does not write the
  cache. This is unconfirmed through Lambda Web Adapter until the first deploy.
- A failed or cut-off summary is never cached. The reader can retry; a retry starts from the
  beginning and may cost a second model call. The api does not retry model calls on its own,
  except once for a temporary provider error within the time limit (proposed default).
- Two readers asking for the same new book both generate it (ADR 0002).
- This breaks the current vidhi NestJS rule that work taking seconds goes to a job. The owner
  chose to change that rule in vidhi to allow a streamed request that reports real progress;
  until that change is merged, this ADR is the record of the exception.
- Background jobs come back when a summary can take longer than about 12 minutes, when readers
  need to close the tab and come back for the result, or when several models run in a chain that
  one invocation cannot hold.
