# Plan 002: Fetch a Gutenberg book's text and details safely, technical design

Technical plan for [spec 002](../../specs/002-book-fetch.md).

## For the owner

### The problem

The api knows a link means book 1342, but cannot get the text, title or author of Pride and Prejudice. Fetching carelessly could also let an outsider steer the app into your network.

### How it will work

1. The app checks that the mirror's name stands only for public network addresses.
2. It gets the details file and checks the book is public domain in the USA.
3. It gets the text file, stopping at the size and time limits.
4. Every redirect is checked the same way before it is followed.

### What you see, risk and pay

Nothing on screen yet. No running cost. Three optional settings. Main risk: the real mirror differs from what the tests imitate, so books fail although tests pass.

### Choices

- Node's own secure web client, so the app can connect only to addresses it has checked.
- One new package, `saxes`, reads the details file strictly. A test-only package, `selfsigned`, makes a throwaway certificate.
- Each failed fetch writes one log line with the reason, so you can find the cause. The reader's failure carries none of it.
- An answer that does not show where it ends, or is packed in a way the app does not undo, is refused.
- A details file nested over 64 levels, or with an author line over 10,000 characters (hundreds of names), is refused: a crafted one could freeze or crash the app. The author limit is your answer 3; AC8 now says it, so you approve the spec again.
- Each start-up sentence has the setting's name before it, and the first line starts `Config validation error:`.

### Not tried

This run cannot reach the mirror.

- The layout of the real details file. If it differs, books are refused until the reader of that file is fixed. Tests use files written from memory of the format; you can commit the two real files for book 1342 to `api/test/fixtures/` instead.
- That the mirror states a length or sends in chunks, and compresses only with gzip. Otherwise every fetch fails until the rule is changed.
- The tests' controlled clock with real local connections. If it fails, the time limit tests wait for real seconds.
- Node 24, which the project runs: trials used Node 26.

## Build sheet

## How it works

```mermaid
flowchart TD
  S[BookFetchService.fetch id] --> D[mirror.readDetails]
  D --> P{public domain?}
  P -- no --> NF[BookNotFoundError]
  P -- yes --> T[mirror.readText]
  T --> B[Book]
  subgraph one file, one time limit around all of it
    U[address] --> L[resolve host name]
    L --> A{every address public?}
    A -- no --> X[unavailable]
    A -- yes --> G[GET, connecting only to those addresses]
    G --> C{status}
    C -- 200 --> R[read body, counting bytes]
    C -- 404, 410 --> M[missing]
    C -- redirect --> H{https, mirror host and port,<br/>at most 5?}
    H -- yes --> U
    H -- no --> X
    C -- other --> X
    R -- over the limit --> O[too large]
  end
```

## Approaches

**A. Node's `https` with a pinned name lookup (recommended).**
- You get: redirects, limits and address checks in the app's own code; the connection uses exactly the checked addresses, and the certificate is still checked against the host name.
- It adds: about 100 lines for redirects and body reading.
- What can go wrong: a mistake in that code; each rule has a test.
- Wrong when: the app must reach the mirror through a web proxy.

**B. `fetch` with a custom `undici` dispatcher.**
- You get: a shorter request call and built-in decompression.
- It adds: the `undici` package, only to pin the addresses.
- What can go wrong: a default (redirect following, connection reuse, decompression) bypasses a check or a limit.
- Wrong when: always here: the parts `fetch` would save are the parts the spec wants to control.

Checking the address and then calling plain `fetch` is not an option: the name is looked up again when connecting, so AC14 is not met.

## The choice

Approach A. Given up: proxy support and connection reuse. Two files per summary need neither.

## Design

All in `api/src/summaries/`.

| File | Layer | Holds |
|---|---|---|
| `core/book.ts` | core | `bookDetailsSchema`, `BookDetails`, `Book`, `isPublicDomain`, `bookPageUrl` |
| `core/book-fetch-errors.ts` | core | `BookFetchError` and its three kinds |
| `use-cases/book-fetch.service.ts` | use case | `BookFetchService` |
| `adapters/book-mirror.ts` | adapter | `abstract class BookMirror` |
| `adapters/gutenberg-mirror.ts` | adapter | `GutenbergMirror`: which two files, what each failure means |
| `adapters/details-file.ts` | adapter | `readDetailsFile` |
| `adapters/mirror-downloader.ts` | adapter | `MirrorDownloader`, `MirrorFailure`: one file, safely |
| `adapters/public-address.ts` | adapter | `isPublicAddress` (uses `node:net`, so not core) |
| `adapters/host-resolver.ts` | adapter | `HostResolver`, `DnsHostResolver` |
| `adapters/https-client.ts` | adapter | `HttpsClient`, `NodeHttpsClient` |
| `summaries.module.ts` | module | wiring |

### Types

```ts
// core/book.ts
export const bookDetailsSchema = z.object({
  title: z.string(),
  author: z.string(),
  rights: z.array(z.string()).readonly(),
});
export type BookDetails = Readonly<z.infer<typeof bookDetailsSchema>>;
export interface Book {
  readonly id: number; readonly title: string; readonly author: string;
  readonly pageUrl: string; readonly text: string;
}
isPublicDomain(details): boolean  // details.rights.includes("Public domain in the USA.")
bookPageUrl(bookId): string       // https://www.gutenberg.org/ebooks/<id>
```

`BookFetchError extends Error` is abstract, with `readonly code` and `readonly retryable`. Its constructor takes nothing from outside, so no `cause`. The kinds: `BookNotFoundError` (`book-not-found`, false), `ContentUnavailableError` (`content-unavailable`, true), `BookTooLargeError` (`book-too-large`, false). Each message is one fixed sentence saying only its code's meaning; readers' words come with the route.

### Service and mirror

`BookFetchService.fetch(bookId: number): Promise<Book>`: `readDetails`; if `!isPublicDomain` throw `BookNotFoundError`; `readText`; return the book.

`BookMirror` has `readDetails(bookId): Promise<BookDetails>` and `readText(bookId): Promise<string>`.

`GutenbergMirror` builds `<mirror>/cache/epub/<id>/pg<id>.rdf` or `.txt` and calls `downloader.download(url, maximumBytes)`: 1,048,576 for details, `GUTENBERG_MAX_BOOK_BYTES` for text. Mapping of `MirrorFailure.kind`:

| kind | details file | text file |
|---|---|---|
| `missing` | `BookNotFoundError` | `BookNotFoundError` |
| `too-large` | `ContentUnavailableError` | `BookTooLargeError` |
| `unavailable` | `ContentUnavailableError` | `ContentUnavailableError` |

Details that `readDetailsFile` returns `null` for give `ContentUnavailableError`, logged with the reason `unusable details file`. Text is decoded with `new TextDecoder("utf-8", { ignoreBOM: true })`. Before throwing, it calls `logger.warn` once with the book id, `details` or `text`, and the failure's `reason`.

### Downloader

`MirrorFailure extends Error` has `kind` (`missing`, `too-large`, `unavailable`) and `reason`, a short string (`status 500`, `private address`, `time limit`, `too many redirects`, `redirect refused`, `no length`, `unknown encoding`, or the Node error code or name).

`download(url, maximumBytes): Promise<Buffer>`:

1. Make an `AbortController` and `setTimeout(abort, seconds * 1000)`; clear it in `finally`. (`AbortSignal.timeout` cannot be driven by a test clock.)
2. Return `Promise.race` of `follow(url, maximumBytes, signal)` and a promise that rejects when the signal aborts. The limit covers the whole file, so it ends the fetch even when Node reports neither an answer nor an error (a `101` upgrade answer does that).
3. Any error that is not a `MirrorFailure` becomes `unavailable`, with reason `time limit` when the signal is aborted.

`follow` loops for redirect counts 0 to 5: `request(current)`.

- 200: return `readBody`.
- Otherwise destroy the response. 404 or 410: `missing`. 301, 302, 303, 307 or 308: `current = redirectTarget(current, location)`. Anything else: `unavailable`.
- After the loop: `unavailable`, `too many redirects`.

`request(url)`: take `url.hostname` without `[ ]`; `resolver.resolve(host)`; `signal.throwIfAborted()`, so a lookup that ends late starts no connection; refuse an empty list or any address that is not public; `client.get({ url, addresses, headers, signal })`. The signal also closes an open request and its body.

Headers: `user-agent: Samiksha-AI/0.1 (+https://github.com/rsoman/samiksha-ai)` and `accept-encoding: gzip` (a smaller download inside the time limit).

`redirectTarget(current, location)`: `URL.parse(location ?? "", current)`, refusing a missing or empty location, a protocol other than `https:`, or a `hostname` or `port` that differs from the mirror's.

`readBody`, with header values compared trimmed and in lower case:

- `transfer-encoding`, when present, must be exactly `chunked`. Node undoes only the chunking, so any other value (`gzip, chunked`) would leave packed bytes: `unknown encoding`.
- Without `transfer-encoding` there must be a `content-length`, else `no length`.
- `content-encoding` absent or `identity`: read the response. `gzip` or `x-gzip`: read `pipeline(response, createGunzip(), () => {})` (`node:stream`). Anything else, a list included: `unknown encoding`.
- `for await` the chunks, add their lengths, throw `too-large` as soon as the total passes `maximumBytes`, else `Buffer.concat`. Leaving the loop destroys the stream and the connection.

### Address rule

`isPublicAddress(address)` uses `node:net` `BlockList`:

- IPv4: not in 0.0.0.0/8, 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.0.0.0/24, 192.0.2.0/24, 192.88.99.0/24, 192.168.0.0/16, 198.18.0.0/15, 198.51.100.0/24, 203.0.113.0/24, 224.0.0.0/4, 240.0.0.0/4.
- IPv6: inside 2000::/3 and not in 2001::/23, 2001:db8::/32, 2002::/16, 3fff::/20. Loopback, unique local, link-local, mapped and translated forms are all outside 2000::/3.
- Anything `isIP` does not recognise: false.

### Client and resolver

`HttpsClient.get(request: { url, addresses, headers, signal }): Promise<IncomingMessage>`. `NodeHttpsClient(certificateAuthority?: string)` calls `https.request` with `host`, `port: url.port || 443`, `path: url.pathname + url.search`, `headers`, `signal`, `agent: false`, `ca` only when given, and a `lookup` that answers only with `addresses` (the array form when `options.all`). It resolves on `response`, rejects on `error`, and keeps the `error` listener.

`HostResolver.resolve(host): Promise<readonly { address: string; family: number }[]>`. `DnsHostResolver` calls `dns.promises.lookup(host, { all: true })`.

### Details file

`readDetailsFile(bytes, bookId): BookDetails | null`:

1. Decode as UTF-8 with `fatal: true`.
2. Read with `new SaxesParser({ xmlns: true })` into a small tree (namespace, local name, attributes, children, text including CDATA). Any parser error: `null`. An element nested deeper than 64 stops the parser there (the open-tag handler throws): `null`. The parser's work grows with the square of the depth, and it runs outside the time limit.
3. The root must be `rdf:RDF`, with exactly one `pgterms:ebook` child, whose `rdf:about` is `ebooks/<id>`.
4. `rights`: the text of each `dcterms:rights` child of the ebook. `title`: the first `dcterms:title` child, else `""`.
5. `author`: the one read fills a map from each `pgterms:agent`'s `rdf:about` to its first `pgterms:name` (the name, not the element; the first agent with an address wins). For each `dcterms:creator` child in order, take the name of its nested `pgterms:agent`, else the mapped name for its `rdf:resource`; nothing is searched per creator. Skip a creator with no name or an empty one. Add up the length as the names are taken (2 more for each `; `) and return `null` as soon as it passes `MAXIMUM_AUTHOR_CHARACTERS` (10,000, as `string.length` counts). Join with `; ` only after that, so a longer line is never built.
6. Return `bookDetailsSchema.parse(...)`.

The rule for what comes out: each piece of text in the file is used at most once, so no output can be larger than the file, with one exception, a name reached by reference, which can repeat. The author line is therefore the one output with a limit of its own.

Text is kept exactly as written, with no trimming. Namespaces: `rdf` `http://www.w3.org/1999/02/22-rdf-syntax-ns#`, `dcterms` `http://purl.org/dc/terms/`, `pgterms` `http://www.gutenberg.org/2009/pgterms/`.

### Settings and wiring

In `config/settings.ts`, two helpers return a Zod schema from text:

- `wholeNumberSetting(name, minimum, maximum, unset)`: `z.string().refine(digits only and in range, { error }).transform(Number).default(unset)`.
- `mirrorSetting`: refine: starts with `https://` (any case), `URL.parse` gives a host, no user name or password, and the text has no `?` or `#`. Transform: `url.origin + url.pathname` without `/` at the end. Default `https://gutenberg.pglaf.org`.

The three messages are the spec's, word for word. `AppModule` keeps `validationSchema`.

`SummariesModule` provides `Logger`, `BookFetchService`, `MirrorDownloader`, `{ provide: BookMirror, useClass: GutenbergMirror }`, `{ provide: HostResolver, useClass: DnsHostResolver }` and `{ provide: HttpsClient, useFactory: () => new NodeHttpsClient() }`. It exports `BookFetchService`. `AppModule` imports it.

Each part has one job. The two files share one download path, so no safety rule is written twice. Another source of books is a new `BookMirror`; a new setting or rule changes one file. `HostResolver` and `HttpsClient` exist so tests can replace the two outside systems (name lookup and network) while everything else runs for real.

## Redesigned parts

- P6: the author line joined with no limit of its own (only the file's size was limited) is replaced by a length added up before joining, refused past 10,000 characters.

## What could break it

| Future change | What would break | How likely, and known from | Handled? |
|---|---|---|---|
| The mirror changes the details file's layout | Books are refused or lose their author | Low; format not checked in this run | The log names the file; one file to change |
| The mirror limits automated clients | Fetches fail | Unknown; spec assumption | Accepted: the mirror is a setting |
| A missing text file is not answered with 404 | Reader gets "unavailable", not "not found" | Unknown; spec assumption | Accepted by the spec |
| The host is IPv6-only and translates addresses (NAT64) | Every fetch is refused | Low: ADR 0004's Lambda default has IPv4 | Accepted: translated addresses are reserved ones |
| Outside calls must go through a proxy | Nothing connects | Low: no such plan in the ADRs | Accepted |
| The route must stop a fetch when the reader leaves | `fetch` takes no signal | Certain, out of scope (spec) | An added parameter, joined to the timer's signal |
| A real book's author line passes 10,000 characters | That book is `content-unavailable` | Very low: translators and editors are not counted, and hundreds of authors would be needed | The log names the file; the limit is one number |
| Real details files nest deeper than 64 | Every book is refused | Very low: about six levels, from memory of the format | The limit is one number in one file |
| New reserved address ranges | One might be treated as public | Low for IPv4; new IPv6 ranges inside 2000::/3 are rare | Accepted: a list in one file |
| Many fetches at once with a 20 MB limit | Memory runs short | Low: one request per Lambda instance | Accepted |

## Reuse

- `readBookId` supplies the id; it is not checked again.
- The Zod settings schema, `ConfigModule`, the Nest `Logger`, the lint layer zones, quickpickle and `test/helpers/start-api.ts`.
- `UnsupportedBookLinkError` is not made a `BookFetchError`: it belongs to the link check, and no caller handles both yet.
- `error-filter.ts` is unchanged: no route throws these errors yet.
- Node's `https`, `dns`, `net.BlockList`, `zlib` and `stream` instead of packages. XML has no built-in reader, hence `saxes`; a pattern match over XML would be fooled by comments, prefixes and entities.

## Walkthrough of one case

**Book 1342.** The service calls `readDetails(1342)`. The downloader resolves `gutenberg.pglaf.org`, finds only public addresses, and connects to them. The answer is 200 with a length, under 1 MB. The reader finds one ebook, `ebooks/1342`, rights `Public domain in the USA.`, title `Pride and Prejudice`, creator `Austen, Jane`. The service asks for the text, which the downloader gets the same way with a fresh time limit. The result has id 1342, the title, the author, `https://www.gutenberg.org/ebooks/1342` and the text.

**A hostile redirect.** The text request is answered 302 to `https://example.com/x`. `redirectTarget` sees another host and throws `unavailable` before any lookup or connection. The mirror logs `book 1342 text: redirect refused` and throws `ContentUnavailableError`, which holds its code and retry mark only.

## Rules applied

- **TypeScript:** settings and details go through Zod schemas, with types taken from them; each expected failure has its own class, told apart with `instanceof` or a literal `kind`, never by message; environment read only in the config module; core imports no Node API; named exports, no `index.ts`.
- **NestJS:** abstract classes as tokens; the service depends on `BookMirror`, not on `GutenbergMirror`; the module exports only the service; every outside call has a time limit; `validationSchema` stays; domain errors, not `HttpException`.
- **Vue:** none applies: no web change.
- **Old breaches in touched code:** none seen.

## Parts

| Part | Its one job | Must not | Passes on | Differences |
|---|---|---|---|---|
| `BookFetchService` | order the fetch and apply the rights rule | know addresses or HTTP | `Book` or a `BookFetchError` | none |
| `BookMirror` / `GutenbergMirror` | name the two files and translate failures | connect itself | `BookDetails`, text | none |
| `readDetailsFile` | details bytes to `BookDetails` | fetch, log, or build an author line over the limit | details or `null` | none |
| `MirrorDownloader` | one file within the safety rules | know what the file means | bytes or `MirrorFailure` | none |
| `isPublicAddress` | say whether an address is public | look names up | true or false | IPv4 and IPv6 rules |
| `HostResolver` | name to addresses | judge them | addresses | the operating system's lookup, including its order |
| `HttpsClient` | one GET to the given addresses | follow redirects, reuse connections, use a proxy | the response | none |
| `BookFetchError` kinds | the failure a caller sees | carry cause, address or text | `code`, `retryable` | none |
| `settings.ts` | check the three settings | be read from elsewhere | typed values | none |
| `SummariesModule` | wire the parts | hold rules | `BookFetchService` | none |

## Promises

1. `BookFetchService.fetch(bookId)` returns a `Book` or throws one of the three failures. No route is added; `AppModule` loads the module.
2. Redirects are statuses 301, 302, 303, 307 and 308. A relative target is read against the current address. A missing or unreadable target is `content-unavailable`.
3. Public means the address rule above. A name with no address is `content-unavailable`. Mapped and translated IPv6 forms are refused even when they carry a public IPv4 address.
4. Each request opens a new connection to checked addresses only, never an earlier request's, trying the next address when one does not answer. No proxy variable is used.
5. Gzip is asked for. An answer is read only when its transfer encoding is absent or exactly `chunked` and its content encoding is absent, `identity` or gzip; without chunks it must state a length. Anything else is `content-unavailable`.
6. A details file is usable only if it is UTF-8, well-formed, nested at most 64 deep, defines no entity of its own that it uses, and describes exactly one book, the one asked for. The rights text must match exactly. An author given by reference is found. The author line, `; ` included, is at most 10,000 characters.
7. A number setting is digits only. The mirror setting starts with `https://` and is kept without a final `/`. Each start-up line is the setting's name, a colon and the spec's sentence; the first line of the message has `Config validation error: ` before that.
8. Each failed download or unusable details file writes one warning with the book id, the file and the reason, never file content.
9. The time limit covers all the work of fetching one file, from the name lookup to the last byte, and ends it however the mirror or Node behaves.
10. The summary stream page, the architecture page, the AWS page, the README and `.env.example` are true after the change.

## Changes

- New files as under Design. `app.module.ts` imports `SummariesModule`. `config/settings.ts` gains the three settings.
- `api/package.json` and lockfile: `saxes` (strict XML reader for the details file); dev `selfsigned` (throwaway certificate for the stand-in mirror, so no key is committed).
- `api/vitest.config.ts`: add `test/steps/book-fetch.steps.ts` to `setupFiles`.
- `api/.env.example`: the three settings with their default values (an empty value stops start-up).
- `docs/system/summary-stream.md`: an empty author is sent as `null`; `book-not-found` means Gutenberg has no such book, or it is not marked public domain in the USA.
- `docs/system/architecture.md`: the opening says the link check and book fetch are built and no route calls them; the diagram and outside services table say the book is fetched from the mirror by `summaries/adapters/`; the api layers paragraph names the book fetch; the settings table gains the three; Planned work item 3 keeps only text preparation.
- `docs/system/aws-infrastructure.md`: add the three settings to the Lambda settings table, as optional.
- `README.md`: the product features sentence names the book fetch too.
- No ADR: ADR 0009 and 0007 already cover the request and Zod.

## Tests

`api/test/book-fetch.feature` (`@spec-002`, `@ACn`) with `test/steps/book-fetch.steps.ts` (no new world constructor), and unit tests in `api/test/book-fetch.test.ts`. They build `SummariesModule` with `Test.createTestingModule`.

Helpers: `test/helpers/stand-in-mirror.ts` is a local HTTPS server with a `selfsigned` certificate, serving files from `test/fixtures/` and recording requests. A fake `HostResolver` answers from a table and throws for unknown names. A test `HttpsClient` records each URL and address list, then calls the real `NodeHttpsClient` with address 127.0.0.1, the server's port and its certificate, so redirects, limits and broken connections run through real code. The time tests use `vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] })`. Settings are set with `vi.stubEnv` before `app.module.ts` is imported afresh (`vi.resetModules`).

- AC1: the saved 1342 files give the five values and the exact text; a text starting `EF BB BF` keeps U+FEFF.
- AC2: the recorded requests for the default, `/pg` and `/pg/` mirrors; a 500 on the text gives two requests only.
- AC3: one redirect, three requests, the exact name on each.
- AC4: one author; two and a translator; none.
- AC5: no title gives `""`.
- AC6: copyrighted and no rights statement give not found, one request.
- AC7: 404 and 410 on details, 404 on text.
- AC8: HTML page, book 84's file, an endless file (server sees the connection closed), 1,048,576 and 1,048,577 bytes; author lines of exactly 10,000 and 10,001 characters; a 500,000-character name pointed to 14,000 times (under 1 MB). Each refusal asks for no text file.
- AC9: both limits at and one over; an endless text.
- AC10: closed port, untrusted certificate, cut halfway, 500, 403, 429, 204.
- AC11: never answers, drips bytes, and answers `101 Switching Protocols` with an `Upgrade` header and stays open; each fails at 5 seconds and not before.
- AC12: 5 redirects succeed; 6 fail with six requests for that file.
- AC13: the four targets; none is requested.
- AC14: each private address, a public and private pair, and one on a redirect: no request recorded. A resolver that turns private after its first answer: the client received only the public one.
- AC15: one of each: code, retry mark, and no property holding the address or a word of the text.
- AC16: every value of the proof row; the three lines together; the four range ends start.
- Promise 1: covered by AC1 and AC6, plus starting the whole api with `startApi` and getting the service from it.
- Promise 2: each status, a relative target, a missing and an unreadable one.
- Promise 3: `isPublicAddress` on one address in each range, its public neighbours, `::ffff:8.8.8.8`, `64:ff9b::808:808`, and non-addresses; an empty lookup.
- Promise 4: `NodeHttpsClient` reaches the local server under the name `mirror.invalid` with only the given addresses, moves past a dead first one, and ignores `HTTPS_PROXY`. Two requests in a row make two connections at the stand-in server, which keeps connections open; so does one fetch of a book (details and text).
- Promise 5: gzip read and counted after decompression, and `chunked` in any letter case read; cut gzip, `br`, `Transfer-Encoding: gzip, chunked` (also sent as two headers), `chunked, gzip`, two gzip content encodings and a close-delimited answer fail.
- Promise 6: invalid UTF-8, broken XML, a used custom entity, two ebooks, rights with extra text, an author by reference; an otherwise valid file is read with an element 64 deep and refused with one 65 deep, and 100,000 unclosed nested elements are refused within the test's time limit (a depth check made after parsing would not be).
- Promise 6, author line: 10,000 is read and 10,001 refused, for one long name, for many nested agents and for one agent pointed to many times; many pointers to an agent with an empty name give an empty author.
- Promise 7: `0x19000`, `2e5` and `" 200000"` refused; `https:host` and a leading space refused; a final `/` removed; the whole start-up message with three wrong settings, prefix included, and with one.
- Promise 8: a logger fake (outside output) receives one warning with id, file and reason and no book text.
- Promise 9: a resolver that never answers fails at the limit, and one that answers after it leads to no request; a `101` upgrade answer ends at the limit as `content-unavailable`.
- Promise 10: no test, because it is documentation; the code review reads the pages.
