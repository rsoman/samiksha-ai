# The summary stream

The contract between the web app and the api for one summary (ADR 0009). It is designed, not
built: the skeleton has no summary route yet.

## Request

`POST /api/summaries` with `Content-Type: application/json`:

```json
{ "url": "https://www.gutenberg.org/ebooks/1342" }
```

- `url`: required text, at most 2,048 characters. Any other field is refused.
- A body that breaks these rules gets `400` with a JSON error, before any stream starts.
- Everything else, including a URL that is not a supported Gutenberg book, is reported inside the
  stream, so the page has one way to show progress and problems.

The browser sends it with `fetch` and reads `response.body` as a stream. It does not use
`EventSource`, which cannot send a POST body.

## Response

`200` with `Content-Type: text/event-stream` and `Cache-Control: no-store`. The body is a series
of server-sent-event blocks, each ended by an empty line:

```
event: stage
data: {"stage":"checking-cache","message":"Checking for a saved summary"}

: keep-alive

event: result
data: {"bookId":1342, ...}

```

- A line starting with `:` is a keep-alive comment, sent every 15 seconds. The page ignores it.
- `data` is always one line of JSON.
- The stream ends with exactly one final event, `result` or `error`, and then closes.

## Events

### `stage`

Sent when a step really starts, never ahead of time and never as a percentage.

| `stage` | Sent when |
|---|---|
| `verifying-url` | the api starts checking the URL |
| `checking-cache` | the api looks for a saved summary |
| `finding-book` | the api looks the book up on Project Gutenberg |
| `retrieving-content` | the api downloads the book text |
| `preparing-content` | the api cleans the text and splits it where needed |
| `analysing-book` | the api works through the book in parts (long books only) |
| `generating-summary` | the api asks the model for the summary |
| `saving-summary` | the api writes the finished summary to the cache |
| `completing-summary` | the api builds the final result |

A cache hit sends `verifying-url`, `checking-cache`, `completing-summary`, then `result`.
`message` is plain text for the reader; the page may show its own wording for each `stage`.

### `result`

```json
{
  "bookId": 1342,
  "title": "Pride and Prejudice",
  "author": "Jane Austen",
  "sourceUrl": "https://www.gutenberg.org/ebooks/1342",
  "summary": {
    "sections": [
      { "heading": "About the Book", "body": "..." }
    ]
  },
  "metadata": {
    "promptVersion": "1",
    "model": "provider/model@version",
    "generatedAt": "2027-01-01T12:00:00Z",
    "fromCache": false
  }
}
```

`author` is `null` when Gutenberg does not give one (the book fetch gives an empty author, and the
route sends it as `null`). Sections follow PRD section 4.5 and may be
left out when they add nothing. No storage detail (bucket, object key, cache key) is sent.

### `error`

```json
{ "code": "book-too-large", "message": "This book is longer than Samiksha can summarise.", "retryable": false }
```

| `code` | Meaning | `retryable` |
|---|---|---|
| `invalid-url` | not a recognised Project Gutenberg book URL | no |
| `book-not-found` | Gutenberg has no such book, or it is not marked public domain in the USA | no |
| `content-unavailable` | the book text could not be fetched | yes |
| `extraction-failed` | the text could not be prepared | no |
| `book-too-large` | the book is over the configured limits | no |
| `provider-unavailable` | the model provider failed or refused | yes |
| `timed-out` | the summary took longer than the time limit | yes |
| `generation-failed` | the model's answer was unusable | yes |
| `internal-error` | anything else; no detail is given | yes |

`message` is safe to show and never holds a secret, a stack trace or a storage detail.

## Rules for both sides

- The page enters its busy state at the click, before the request goes out, and blocks a second
  submit until the stream ends.
- A stream that closes without a final event, or an event that is not valid JSON of a known type,
  is shown as a lost connection that the reader can retry.
- When the client disconnects, the api stops its outside calls and writes nothing to the cache. A
  result is cached only after it passes output checks, and before `result` is sent; a failed cache
  write is logged and the result is still sent.
