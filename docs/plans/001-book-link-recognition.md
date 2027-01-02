# Plan 001: Recognise a supported Project Gutenberg book link, technical design

Technical plan for [spec 001](../../specs/001-book-link-recognition.md).

## For the owner

### The problem

The api cannot yet tell a book link from any other text. Given `https://www.gutenberg.org/ebooks/1342` it does not know this is book 1342, and it has no way to refuse `https://example.com/book` before something fetches it.

### How it will work

1. Text over 2,048 characters is refused.
2. Spaces, tabs and line breaks around it are removed.
3. It must then start with `https://` or `http://`.
4. Node's built-in web address reader splits it into site, port, path and the rest.
5. A supported site and path give the book id. Anything else gives your one refusal message.

### What you see, risk and pay

Nothing on screen: no page or route calls the check yet. It is one small piece of code with tests, with no new dependency and no running cost. The main risk is accepting an odd spelling you did not expect. That cannot make the app fetch a reader's address, because only the book number leaves the check.

### Choices

- Odd spellings are read as a web browser reads them, as the spec assumes.
- **Not settled:** a line break or tab inside a link. As designed below, `/ebooks/1342`, a line break, then `2` is book 13422. This is asked as a question on the PR, and the plan is finished once it is answered.
- An invisible character at either end (such as a zero-width space) is refused, even after `?`, because only the four blank characters may be ignored.
- A bare `@` before the site, with no name or password, is accepted: there is no user name to refuse.
- An emoji counts as one character towards 2,048.

### Not tried

A throwaway copy of the design passed lint, type check and, on Node 24, sample links and a second scenario step file. Left untried:

- The project's test compiler, which would not load in the trial folder. If the new files upset it, the test setup needs adjusting.

## Build sheet

## How it works

```mermaid
flowchart TD
  A[link text] --> B{over 2,048 characters?}
  B -- yes --> R[throw UnsupportedBookLinkError]
  B -- no --> C[remove space, tab, LF, CR at both ends]
  C --> D{invisible character at an end,<br/>or no http or https start?}
  D -- yes --> R
  D -- no --> E[URL.parse]
  E --> F{parsed, no user name, password or port,<br/>supported site?}
  F -- no --> R
  F -- yes --> G{path matches?}
  G -- no --> R
  G -- yes --> H[book id]
```

The order matters. The length is checked first, so no later pattern runs on unbounded text. The start is checked on the text, before parsing, because the address reader would repair `https:www.gutenberg.org` into a supported link. The invisible character check also runs before parsing, because the reader silently drops control characters at the ends.

## Approaches

**A. The built-in `URL` reader, plus a few checks on the text before it (recommended).**
- You get: site, port, user name and path read the way browsers read them, in about 40 lines.
- It adds: three checks on the raw text (length, ends, start).
- What can go wrong: the reader is lenient, so some odd spellings are accepted (listed in Promise 4).
- Wrong when: the reader's own text must ever be fetched or stored as the book's address.

**B. One regular expression over the whole text.**
- You get: only exact spellings are accepted.
- It adds: a long pattern for scheme, site, port, path and extras.
- What can go wrong: a subtle mistake in the site part accepts another site.
- Wrong when: always for this spec: issue 4 asks for the address reader, and the spec assumes standard reading.

## The choice

Approach A: issue 4 asks for it and the spec's assumption about other spellings describes it. Given up: strictness about spellings that the reader turns into a supported link.

## Design

One module, `api/src/summaries/core/book-link.ts`, in the core layer of a new `summaries` feature. It has one job: turn link text into a book id or a refusal. It has no Nest decorator, module or service, because nothing calls it yet; a service that only passed the call on would add nothing. The summary route's service will import it.

The refusal is a thrown error class, as the TypeScript rule asks for an expected failure. It carries the three things the spec names, so the later route can copy them into its `error` event.

```ts
const MAXIMUM_LENGTH = 2048;
const BLANKS_AT_THE_ENDS = /^[ \t\n\r]+|[ \t\n\r]+$/g;
// Control, format and spacing characters, which a reader cannot see.
const INVISIBLE_AT_AN_END = /^[\p{C}\p{Z}]|[\p{C}\p{Z}]$/u;
const WEB_ADDRESS_START = /^https?:\/\//i;
const SUPPORTED_SITES: ReadonlySet<string> = new Set(["gutenberg.org", "www.gutenberg.org"]);
// A book number is 1 to 9 digits and does not start with 0. In the second pattern, \1 means
// "the same number again".
const BOOK_PATHS: readonly RegExp[] = [
  /^\/ebooks\/([1-9][0-9]{0,8})(?:\/|\.txt\.utf-8)?$/,
  /^\/cache\/epub\/([1-9][0-9]{0,8})\/pg\1(?:\.txt|-images\.html)$/,
];

export class UnsupportedBookLinkError extends Error {
  override readonly name = "UnsupportedBookLinkError";
  readonly code = "invalid-url";
  readonly retryable = false;
  constructor() {
    super(
      "This is not a supported Project Gutenberg book link. " +
        "Use a link such as https://www.gutenberg.org/ebooks/1342.",
    );
  }
}

export function readBookId(linkText: string): number;
```

`readBookId` is the only exported function. Inside the module:

| Function | Returns | Does |
|---|---|---|
| `readAddress(linkText)` | `URL` or `null` | `null` if `Array.from(linkText).length > MAXIMUM_LENGTH`; remove `BLANKS_AT_THE_ENDS`; `null` if `INVISIBLE_AT_AN_END` matches or `WEB_ADDRESS_START` does not; else `URL.parse(text)` |
| `isSupportedSite(address)` | `boolean` | `username`, `password` and `port` are all `""` and `hostname` is in `SUPPORTED_SITES` |
| `findBookNumber(path)` | `string` or `undefined` | the first captured group of the first pattern in `BOOK_PATHS` that matches |

`readBookId` calls them in that order, throws `new UnsupportedBookLinkError()` on `null`, `false` or `undefined`, and returns `Number(bookNumber)`. Every function and the class get a plain docstring.

No logic is repeated; the book number pattern is written twice, once in each path pattern, which keeps both readable as literals. A new path form or site is one line in `BOOK_PATHS` or `SUPPORTED_SITES`.

## What could break it

| Future change | What would break | How likely, and known from | Handled? |
|---|---|---|---|
| The summary route limits `url` with Zod `.max(2048)`, which counts an emoji as two | A link of under 2,048 characters holding emoji would get 400 from the route | Low: real links are plain letters and digits. Known from `summary-stream.md` | Accepted: that route's plan must pick its count |
| New path forms or mirror sites | Nothing: one line added | Possible; out of scope in spec 001 | Handled |
| A different message for each reason | The single error class would need a reason field | Low: owner answer 1 | Accepted |
| A new Node version reads odd spellings differently | An odd link changes answer | Low | Tests for Promise 4 catch it |
| A later step fetches or shows the reader's text | Lenient reading would then matter | Low: issue 4 decision 2 | Handled: only a number leaves the check |

## Reuse

- `URL.parse`, built into Node: no dependency.
- The existing ESLint layer zones already cover `src/*/core/**`, and the scenario setup with quickpickle is reused.
- `errors/error-filter.ts` is not changed: it handles errors of HTTP requests, and no route throws this one yet.
- Zod is not used for the check: a schema would only wrap the same function, and the route's schema comes with the route.

## Walkthrough of one case

**Accepted.** `  HTTPS://WWW.Gutenberg.ORG:443/ebooks/1342?ref=share` followed by a line feed. It is under 2,048 characters. The spaces and line feed are removed. No invisible character is at either end, and it starts with `https://` in some case. The reader gives site `www.gutenberg.org`, port empty (443 is standard for `https`), path `/ebooks/1342`. The first path pattern captures `1342`. Answer: 1342.

**Refused.** `https://www.gutenberg.org:80/ebooks/1342`. Length and start pass. The reader keeps port `80`, which is not standard for `https`, so `isSupportedSite` is false and `UnsupportedBookLinkError` is thrown. Nothing is fetched.

## Rules applied

- **TypeScript:** own error class for an expected failure; named exports and direct imports; no work on import (only constants); core code imports no framework or Node module. `URL` is used as a global: it only reads text, and issue 4 asks for it in the core layer. Outside data is parsed by a schema at the route, which does not exist yet.
- **NestJS:** the layer table puts rules and domain errors in plain TypeScript core; services would throw domain errors, not `HttpException`. The error filter's mapping of this error to an answer arrives with the route that can throw it.
- **Vue:** none applies: no web change.
- **Old breaches in touched code:** none seen in `vitest.config.ts`, `README.md` or `docs/system/architecture.md`.

## Parts

| Part | Its one job | Must not | Passes on | Differences |
|---|---|---|---|---|
| `readBookId` | link text to book id | fetch, log, store or return the text | a number, or `UnsupportedBookLinkError` | none between operating systems |
| `UnsupportedBookLinkError` | the one refusal | carry the reader's text or a reason | `code`, `retryable`, `message` | none |

## Promises

1. `readBookId` returns the book id as a number, or throws `UnsupportedBookLinkError`; no route, Nest module or service is added.
2. Length is counted in characters, an emoji as one, before any other work.
3. After the four blank characters are removed, a control, format, spacing or unassigned character at either end gets the link refused, also when it follows `?` or `#`.
4. These are accepted as the link they are read as: a tab or line break inside the link, `\` for `/` in the path, extra slashes after `https:`, full-width or percent-encoded letters in the site name, `/a/../` in the path and a bare `@`. A percent-encoded digit in the book number is refused.
5. The refusal holds nothing of the reader's text, and the check writes no log.
6. The architecture page and the README say that the link check exists and that no route calls it yet. Neither still says there is no product feature, and the planned Gutenberg adapter no longer lists checking the reader's link.

## Changes

- New `api/src/summaries/core/book-link.ts`: as under Design.
- `api/vitest.config.ts`: add `test/steps/book-link.steps.ts` to `setupFiles`.
- `docs/system/architecture.md`, three places:
  - Opening: replace "The skeleton holds no product feature." with "The one product feature built so far is the link check, which no route calls yet."
  - Under the api layers: add "Today `summaries/core/book-link.ts` is the link check: it turns a reader's link into a book id or a refusal."
  - Planned work item 3: replace "URL checks limited to Gutenberg hosts and book pages" with "addresses built from the book id that the link check gives, never from the reader's text, and fetching limited to Gutenberg hosts and book pages". The rest of the item stays.
- `README.md`: replace "This repository holds a skeleton with no product features yet:" with "This repository holds an early build, whose only product feature so far is a check of book links that no route calls yet:".
- No new dependency, setting, route or ADR.

## Tests

`api/test/book-link.feature` holds scenarios tagged `@spec-001` and `@ACn`, using the examples of the spec's proof table, with steps in `api/test/steps/book-link.steps.ts`. That file sets no world constructor (`api.steps.ts` already sets one). `api/test/book-link.test.ts` holds the tests for the promises. "Refused" checks the class, `code`, `retryable` and the whole message.

- AC1, Promise 1: each of the five paths gives 1342.
- AC2: the four site, scheme and port forms give 84.
- AC3: the query and fragment and the three blank forms give 1342; a non-breaking space before or after is refused.
- AC4: the seven leading zero cases are refused; 1340 is accepted.
- AC5: the five bad numbers are refused; 123456789 is accepted.
- AC6: the five other sites are refused.
- AC7: the six other paths are refused.
- AC8: the six texts without the start are refused.
- AC9: user name, user and password, port 8080 and port 80 on `https` are refused.
- AC10: 2,048 characters is accepted; 2,049, with padding or trailing spaces, is refused.
- AC11: the link with several faults throws one error with the code, mark and message.
- AC12: with `fetch`, `net.Socket.prototype.connect` and `dns.lookup` replaced by functions that throw, one accepted and one refused link answer as usual and none is called.
- Promise 2: a supported link with `?` and emoji, 2,048 characters long, is accepted; one character more is refused.
- Promise 3: a zero-width space after `?x`, a vertical tab before and a null character after are each refused.
- Promise 4: one case for each accepted spelling, and `/ebooks/%31342` refused.
- Promise 5: the error for a link holding `secret` has no property containing that word. No test for "writes no log": the module has no logger and imports nothing.
- Promise 6: no test, because it is a documentation change; the code review reads both pages.
