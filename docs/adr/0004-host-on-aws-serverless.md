# 0004: Host on AWS serverless services: S3, CloudFront, API Gateway and Lambda

- **Status:** proposed
- **Date:** 2027-01-01
- **Supersedes:** none. An earlier draft, never merged, put the database on Neon; ADR 0002 now
  keeps all data in S3.

## Context

The owner deploys on AWS, later with CI/CD and Terraform, as a low-traffic demo, and wants the
lowest cost. The PRD asks for one application deployment, not microservices (section 6.4), and
for timeouts that line up across browser, server and host (section 6.1).

## Options considered

1. Serverless: pages on S3 and CloudFront, the NestJS api on Lambda behind API Gateway, the cache
   in S3. Nothing runs when nobody uses it; each summary request must finish within 15 minutes.
2. Fargate behind a load balancer: no run limit, but an always-on load balancer costs about $16 a
   month before traffic, and the smallest always-on task about $7 (AWS pricing pages, 2027-01-01).
3. Google Cloud Run: similar cost, but not AWS.

## Decision

Option 1 (owner, 2027-01-01):

- The web app is built to static files in a private S3 bucket, served by CloudFront.
- The api is the NestJS app on Lambda (Node 24), reached through an API Gateway REST API on the
  same CloudFront domain under `/api/*` (ADR 0010).
- The summary cache is a second private S3 bucket (ADR 0002).
- There is one deployment of the api: no worker functions, queues, Step Functions or WebSockets.

## Cost assumptions (checked on the AWS pricing pages, 2027-01-01)

This is not a promise of zero cost. What each service gives free, and for how long:

| Service | Free allowance | How long | After that |
|---|---|---|---|
| New AWS account | up to $200 of credit, free plan | 6 months, or until the credit runs out | paid plan |
| Lambda | 1 million requests and 400,000 GB-seconds a month | ongoing monthly allowance | per request and per GB-second |
| CloudFront | 1 TB out and 10 million requests a month | ongoing since December 2021 | per GB and per request |
| API Gateway REST | 1 million calls a month | first 12 months, new customers only | $3.50 per million calls (US East); each 10 MB streamed counts as one call |
| S3 | no separate allowance for new accounts; covered by the credit | while the credit lasts | per GB stored and per request (usage based) |
| Data transfer out | first 100 GB a month, across services | ongoing | per GB |

At demo traffic the expected bill is small, because a summary is a few kilobytes and nothing runs
while idle (inferred, not measured). The model provider is billed separately and may cost the most.

## Consequences

- Every summary must finish within Lambda's 15 minutes (ADR 0009).
- The skeleton has no deploy files yet. Terraform comes in its own change, with its own ADR and
  style rule under the vidhi new-technology gate.
- Prices and free allowances change; they are checked again before the first deploy.
