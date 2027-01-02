# AWS infrastructure

What the first deploy needs (ADR 0002, 0004, 0009, 0010). Nothing here is deployed or written as
code yet; Terraform comes in its own change. Facts were checked in the AWS documentation on
2027-01-01; the remaining values are proposed defaults.

## Resources

| Resource | Settings |
|---|---|
| S3 site bucket | private, Block Public Access on, default encryption (SSE-S3), read only by CloudFront through origin access control |
| S3 cache bucket | private, Block Public Access on, default encryption (SSE-S3), object ownership "bucket owner enforced", bucket policy that refuses requests without TLS, lifecycle rule below |
| CloudFront distribution | default behaviour: site bucket, cached; behaviour `/api/*`: API Gateway origin, caching disabled, all methods, viewer headers except Host passed on, response timeout 30 seconds (default), no response completion timeout or one of at least 11 minutes |
| API Gateway REST API | regional endpoint; `/api/{proxy+}` as a Lambda proxy integration with response transfer mode `STREAM` (uses `InvokeWithResponseStream`); stage throttling for abuse and cost control |
| Lambda function | Node 24, timeout 900 seconds, Lambda Web Adapter layer, runs `node dist/main.js` |
| CloudWatch log group | for the function, with a short retention (for example 14 days) to limit cost |

## Lambda settings

| Variable | Value | Why |
|---|---|---|
| `AWS_LAMBDA_EXEC_WRAPPER` | `/opt/bootstrap` | starts the Web Adapter |
| `AWS_LWA_INVOKE_MODE` | `response_stream` | the adapter streams instead of holding the answer |
| `PORT` | `8080` | the port the adapter forwards to |
| `GUTENBERG_MIRROR_URL` | `https://gutenberg.pglaf.org` | optional: where books are fetched from |
| `GUTENBERG_MAX_BOOK_BYTES` | `4194304` | optional: the largest book text fetched |
| `GUTENBERG_REQUEST_TIMEOUT_SECONDS` | `30` | optional: time limit for fetching one file |
| `SUMMARY_CACHE_BUCKET` | cache bucket name | planned: where summaries are kept |
| `SUMMARY_CACHE_DAYS` | `30` | planned: how long a summary is reused |
| `SUMMARY_TIME_LIMIT_SECONDS` | `600` | planned: whole-summary limit, under Lambda's 900 |
| model provider settings | provider, model and version | planned; the provider key is read from AWS Systems Manager Parameter Store, never from code |

The adapter layer's ARN comes from the adapter's own documentation at deploy time. No AWS
credentials are stored anywhere: Lambda uses its role.

## Lifecycle rule on the cache bucket

- Prefix `summaries/`: expire current objects 31 days after creation (the cache lifetime plus one
  day). The app already ignores entries past their `expiresAt`; this rule only deletes them.
- Abort incomplete multipart uploads after 1 day.
- When `SUMMARY_CACHE_DAYS` changes, change the expiry days to match.

## IAM

Lambda execution role, least privilege:

| Action | Resource | Why |
|---|---|---|
| `s3:GetObject`, `s3:PutObject` | `arn:aws:s3:::<cache bucket>/summaries/*` | read and write summaries |
| `s3:ListBucket` with prefix `summaries/` | `arn:aws:s3:::<cache bucket>` | a missing object then reads as "not found" instead of "access denied" |
| `ssm:GetParameter` | the provider key parameter | read the key at start-up |
| `kms:Decrypt` | the key that protects that parameter | only if it is a customer-managed key |
| `logs:CreateLogStream`, `logs:PutLogEvents` | the function's log group | logs |

API Gateway gets permission to invoke the function (a resource policy on the function). Check at
deploy time which permission the streaming invoke needs. The site bucket allows only the
CloudFront distribution to read it. The Lambda role cannot delete from the cache bucket; only the
lifecycle rule removes summaries.

## Time limits

| Layer | Limit |
|---|---|
| Browser | waits for the stream; gives up after the app's limit plus a margin |
| CloudFront | 30 seconds without data; the api's keep-alive every 15 seconds keeps it open |
| API Gateway REST stream | 15 minutes at most; 5 minutes without data on a regional endpoint |
| Lambda | 15 minutes at most; set to 900 seconds |
| Whole summary (app) | 10 minutes (proposed default) |
| Model provider call | 5 minutes each, capped by the time left (proposed default) |

If the browser disconnects, Lambda may keep running unless the app stops it, so the app stops its
outside calls when the client closes. Whether that close reaches the app through the Web Adapter
is confirmed only by the first deployed test.

## Not verified

No part of this has been deployed. Streaming end to end (browser, CloudFront, API Gateway, Web
Adapter, Nest) has not been tested on AWS.
