# 0010: API Gateway REST streaming, Lambda Web Adapter, behind the site's CloudFront

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none

## Context

ADR 0009 needs a response that reaches the browser piece by piece for up to ten minutes. Facts
checked in the AWS documentation on 2027-01-01:

- API Gateway REST APIs stream responses since November 2025: the integration's transfer mode is
  `STREAM`, the Lambda proxy integration calls `InvokeWithResponseStream`, a stream lasts at most
  15 minutes, and it closes after 5 minutes without data on a regional endpoint (30 seconds on an
  edge-optimized one). Caching, content encoding and response mapping are not available with
  streaming. Past 10 MB a stream is slowed to 2 MB/s.
- CloudFront's response timeout (30 seconds by default) also applies between packets.
- A normal NestJS-on-Lambda adapter returns the whole answer at the end.

## Options considered

1. AWS Lambda Web Adapter: runs the Nest HTTP server unchanged inside Lambda and passes its
   response through as a stream (`AWS_LWA_INVOKE_MODE=response_stream`). One entry point.
2. A small hand-written streaming handler: documented by AWS, no extension, but a second entry
   point beside the Nest route.
3. An existing Nest-on-Lambda adapter library: the common ones hold the whole answer (as far as
   known), which breaks streaming.

Browser path: through the site's CloudFront under `/api/*`, or straight to the API Gateway
address with CORS.

## Decision

Lambda Web Adapter (owner, 2027-01-01), on a regional REST API with transfer mode `STREAM`,
behind the same CloudFront distribution as the pages under `/api/*` with caching off (owner,
2027-01-01). The api sends a keep-alive comment every 15 seconds so CloudFront never waits 30.

## Consequences

- The Nest app stays the same in Lambda and locally: the summary route writes the stream through
  Express, fed by a use case that knows nothing about HTTP.
- No CORS setup; the page calls `/api/...` on its own domain.
- Unconfirmed until a deployed test: a maintainer of the adapter said in December 2025 that it
  works with API Gateway streaming, and an AWS community article shows it with a REST API, but we
  have not run it. If it fails, option 2 is the fall-back, not buffering or polling.
- The adapter is an AWS open-source Lambda extension added at deploy time (a layer); it needs no
  change to the app's packages.
