# 002: Fetch a Gutenberg book's text and details safely

- **Status:** draft
- **Owner:** Claude-generated
- **Technical plan:** `docs/plans/002-book-fetch.md` (written by the engineer after the ACs are approved)
- **Plan review:** needed

## Goal

Given a book id, the api gets the book's plain text, title, author and page address from Project
Gutenberg, within limits and without ever being sent to an address it should not call. Every summary
needs the text and the details that attribute it.

The **book fetch** is the part of the api that takes a book id and answers with either the book or a
failure. The **mirror** is the copy of Project Gutenberg that the app fetches from. The **details
file** is the small file Gutenberg gives for one book, with its title, authors and rights statement.
The **text file** is the book's plain text. The **book page address** is
`https://www.gutenberg.org/ebooks/<id>`. A **redirect** is an answer that sends the app to another
address. A **private address** is a network address that is not on the public internet: private,
loopback, link-local, internal or reserved, in IPv4 or IPv6, however it is written. 1 MB is
1,048,576 bytes. A file's size is counted in bytes after any compression used to send it is undone.

## Out of scope

- Cleaning the text, and judging what it holds (an empty or odd text is returned as it is). That is
  the next issue.
- The words a reader sees for a failure. They are set with the summary route, where a reader first
  sees them (PRD 4.9). This spec fixes only each failure's code and whether a retry is offered.
- The summary route, its progress stages, and stopping a fetch when the reader leaves.
- Saving what was fetched (the cache) and limiting how often readers can ask.
- Reading the HTML book page, for any reason.
- Choosing among several mirrors, or falling back to another one.
- The book's language: offered and not taken (owner, answer 9).
- A criterion on how the tests are written: they use saved Gutenberg files and never call Gutenberg,
  which the project's testing rule already requires.

## Journeys

1. The api asks for book 1342. The book fetch gets its details file and then its text file from the
   mirror, and answers with id 1342, the title "Pride and Prejudice", the author "Austen, Jane", the
   book page address and the text.
2. The api asks for a book the mirror does not have. The book fetch answers `book-not-found`.
3. The mirror points the book fetch at a private address. The book fetch does not call it and
   answers `content-unavailable`.

## Assumptions

- The book id comes from the link check of spec 001, so it is not checked again.
- The setting that holds the mirror's address is named `GUTENBERG_MIRROR_URL`.
- The version number in the name the app gives the mirror stays `0.1` until a later change.
- Checked on 2027-01-02: `gutenberg.pglaf.org` served `/cache/epub/1342/pg1342.rdf` (18,170
  characters, with the title "Pride and Prejudice", the author "Austen, Jane" and the rights
  statement "Public domain in the USA.") and `/cache/epub/1342/pg1342.txt` (plain text), with no
  redirect. It answered "not found" (HTTP 404) for `/cache/epub/999999999/pg999999999.rdf`.
- Not tried: a book with a details file and no plain-text file. If the mirror answers something
  other than "not found" for the missing file, the reader gets `content-unavailable` instead of
  `book-not-found`.
- Not tried: whether every text file is written in UTF-8. If one is not, some of its characters
  come back wrong.
- Not tried: whether the mirror limits or blocks programs that fetch one file at a time; no stated
  rule was found either way. If it does, books cannot be fetched until the mirror setting is changed.

## Acceptance criteria

- **AC1** For a public-domain book whose two files are both there, the book fetch answers with the
  book id, the title as the details file writes it, the author, the book page address and the whole
  text of the text file with nothing removed or changed. The text file is read as UTF-8, and a byte
  order mark (an invisible first character) at its start is kept: removing it is cleaning. (issue #5,
  What should happen)
- **AC2** For one book the book fetch asks the mirror for the details file and then the text file,
  once each, at `<mirror>/cache/epub/<id>/pg<id>.rdf` and `<mirror>/cache/epub/<id>/pg<id>.txt`, where
  `<mirror>` is the mirror's address without any `/` at its end and `<id>` is the book id. It asks for
  nothing else apart from following redirects, and never asks a second time after a failure. The mirror's
  address is the setting `GUTENBERG_MIRROR_URL`, `https://gutenberg.pglaf.org` when not set. (issue
  #5, What should happen and decision 1; owner, answer 1)
- **AC3** Every request, redirects included, gives the program's name as exactly
  `Samiksha-AI/0.1 (+https://github.com/rsoman/samiksha-ai)`. (issue #5, What should happen; owner,
  answer 7)
- **AC4** The author is each author name exactly as the details file writes it, in the file's order,
  joined with `; `. Translators, editors and other helpers are left out. A file that names no author
  gives an empty author. (issue #5, What should happen; owner, answer 3)
- **AC5** For a readable details file that says public domain and has no title, the book fetch goes
  on to the text and answers with an empty title. (owner, answers 4 and 10)
- **AC6** For a readable details file without the rights statement `Public domain in the USA.`, the
  book fetch answers `book-not-found` and does not ask for the text file. (owner, answer 2)
- **AC7** When the mirror says a file does not exist (HTTP 404 or 410), the book fetch answers
  `book-not-found`. When that file is the details file, the text file is not asked for. (issue #5,
  What should happen)
- **AC8** The book fetch answers `content-unavailable` and does not ask for the text file when the
  details file cannot be used: it cannot be read as a details file, it describes another book, it
  is larger than 1 MB, or its author (AC4) would be longer than 10,000 characters, each `; `
  included (a rare character such as an emoji counts as two). It stops reading such a large file as
  soon as more than 1 MB has arrived. (owner, answers 4 and 10; the author limit: owner, answer 3
  on PR 50)
- **AC9** The book fetch accepts a text file of exactly the size limit and answers `book-too-large`
  for a larger one, stopping reading as soon as more than the limit has arrived. The limit is the
  setting `GUTENBERG_MAX_BOOK_BYTES`, 4,194,304 bytes when not set. (issue #5, What should happen,
  decision 2 and technical notes)
- **AC10** The book fetch answers `content-unavailable` when a file cannot be fetched: the mirror
  cannot be reached or its security certificate is not valid, the connection drops before the file is
  complete, or the answer is neither the file (HTTP 200), a redirect, nor "does not exist". (issue
  #5, What should happen)
- **AC11** The book fetch answers `content-unavailable` when one file, its redirects included, is
  not complete within the time limit, even if parts of it are still arriving. The limit is the
  setting `GUTENBERG_REQUEST_TIMEOUT_SECONDS`, 30 seconds when not set. (issue #5, decision 2 and
  technical notes; owner, answer 6)
- **AC12** The book fetch follows a redirect to the host and port of the mirror's address over
  `https`, up to 5 redirects for each file. At a sixth redirect for the same file it stops and
  answers `content-unavailable`. (owner, answers 5 and 11)
- **AC13** For a redirect to any other host or port, or to an address that does not use `https`,
  the book fetch makes no request to that target and answers `content-unavailable`. This includes
  `gutenberg.org` and `www.gutenberg.org` unless the mirror setting names them. (owner, answers 5
  and 11)
- **AC14** Before each request, the first one and every redirect, the book fetch checks the network
  addresses the host name stands for. If any of them is a private address, it makes no connection
  and answers `content-unavailable`. It connects only to an address it has checked. (issue #5, What
  should happen and technical notes; PRD 6.3)
- **AC15** Each failure carries one code and whether a retry is offered, and nothing about addresses
  or the network: `book-not-found` with no retry, `content-unavailable` with a retry,
  `book-too-large` with no retry. A failure carries no part of the book. (issue #5, What should
  happen; `docs/system/summary-stream.md`; owner, answer 5)
- **AC16** The api does not start when a fetch setting is wrong: `GUTENBERG_MAX_BOOK_BYTES` must be
  a whole number from 102400 to 20971520, `GUTENBERG_REQUEST_TIMEOUT_SECONDS` a whole number from 5
  to 120, and `GUTENBERG_MIRROR_URL` an `https` address with a host and no user name, password, `?`
  or `#`. A setting set to an empty value is wrong, not unset. The start-up message has one line for each wrong setting, all shown together, with the text
  in the Proof table. (issue #5, technical notes; owner, answer 1)

## Decisions

- One specification, although it has more than 12 criteria: a summary needs both the text and the
  details, and both share the same safety rules (owner, answer 8).
- The mirror replaces the issue's `www.gutenberg.org`, both as where files are fetched (owner,
  answer 1) and as where a redirect may lead (owner, answer 11). The book page address shown to
  readers stays on `www.gutenberg.org`.
- A details file that cannot be read stops the fetch, so that only books known to be public domain
  are fetched (owner, answer 10, which narrows answer 4).
- The summary route sends an empty author as `null`, and `book-not-found` also covers a book that is
  not marked public domain in the USA (AC4, AC6). The change that builds this spec updates
  [the summary stream](../docs/system/summary-stream.md) to say so.
- Owner, 2027-01-01: the two decisions in issue 5.
- Owner, 2027-01-02: answers 1 to 11 on issue 5.
- [The summary stream](../docs/system/summary-stream.md): the error codes.
- [ADR 0009](../docs/adr/0009-synchronous-streamed-summary-request.md) (status: proposed): the book
  is fetched inside the one summary request.

## Proof

A tester causes each case by running the book fetch for book 1342 against a stand-in mirror that
serves saved Gutenberg files, unless the row says otherwise. The tester can see every request made.
"Too large", "not found" and "unavailable" below mean the failures of AC15.

| AC | How to cause it | What is seen |
|---|---|---|
| AC1 | Serve the saved details file and text file of book 1342; then a text file that starts with a byte order mark (bytes `EF BB BF`) followed by `Title` | Id 1342, title `Pride and Prejudice`, author `Austen, Jane`, address `https://www.gutenberg.org/ebooks/1342`, and text equal to the saved text file character for character; then a text of the mark (U+FEFF) followed by `Title` |
| AC2 | Fetch with no mirror setting; then with it set to `https://mirror.example.org/pg`, and to `https://mirror.example.org/pg/`; then with a text request that answers HTTP 500 | Two requests, `https://gutenberg.pglaf.org/cache/epub/1342/pg1342.rdf` then `https://gutenberg.pglaf.org/cache/epub/1342/pg1342.txt`; then, with either mirror value, `https://mirror.example.org/pg/cache/epub/1342/pg1342.rdf` then `.../pg1342.txt`; then `content-unavailable` after one details request and one text request, with no third |
| AC3 | Let the details request be redirected once, then read the program name on all three requests | Each is `Samiksha-AI/0.1 (+https://github.com/rsoman/samiksha-ai)` |
| AC4 | Serve details files with one author; with two authors and a translator; with no author | `Austen, Jane`; the two author names in file order joined with `; ` and no translator; an empty author |
| AC5 | Serve a details file with the public-domain statement and no title | The book, with an empty title |
| AC6 | Serve a details file whose rights statement says the book is copyrighted; then one with no rights statement | `book-not-found` both times; the text file is never asked for |
| AC7 | Answer the details request with 404, then 410; then serve the details file and answer the text request with 404 | `book-not-found` each time; in the first two cases the text file is never asked for |
| AC8 | Serve, in place of the details file, an HTML error page; then the details file of book 84; then a details file that never ends; then the saved details file padded to 1,048,576 bytes, and to 1,048,577 bytes; then details files whose author would be 10,000 and 10,001 characters; then one under 1 MB that names a 500,000-character author once and points to it 14,000 times | `content-unavailable` for the first three, the text file is never asked for, and the endless one stops just past 1 MB; then the book; then `content-unavailable` with the text file never asked for; then the book; then `content-unavailable` twice with the text file never asked for |
| AC9 | With the limit set to 102400, serve a text of 102,400 bytes; then 102,401 bytes; then a text that never ends. Repeat the first two with no setting and 4,194,304 and 4,194,305 bytes | The book; `book-too-large`; `book-too-large` with reading stopped just past the limit; the book; `book-too-large` |
| AC10 | Refuse the connection; present an invalid certificate; drop the connection halfway through the text; answer HTTP 500, 403, 429 and 204 | `content-unavailable` each time |
| AC11 | With the limit set to 5 seconds, never answer; then send the text a few bytes each second for 10 seconds (the test controls the clock) | `content-unavailable` at 5 seconds both times |
| AC12 | Redirect the text request 5 times within the mirror over `https`; then 6 times | The book; `content-unavailable`, with no seventh request for that file |
| AC13 | Redirect to `https://example.com/x`, to `https://www.gutenberg.org/x`, to the mirror's host over `http`, and to the mirror's host on port 8443 | `content-unavailable` each time, and no request reaches the target |
| AC14 | Make the mirror's host name stand for, in turn, `127.0.0.1`, `10.0.0.1`, `169.254.169.254`, `::1`, `fd00::1` and `::ffff:127.0.0.1`, and for one public and one private address together; then make it stand for a public address at the check and a private one afterwards; repeat one private case on a redirect | `content-unavailable` with no connection made; in the changing case the private address is never connected to |
| AC15 | Cause one failure of each code | `book-not-found` with no retry; `content-unavailable` with a retry; `book-too-large` with no retry; no address, network detail or book text in any of them |
| AC16 | Start the api with `GUTENBERG_MAX_BOOK_BYTES=102399`, `GUTENBERG_REQUEST_TIMEOUT_SECONDS=121` and `GUTENBERG_MIRROR_URL=http://gutenberg.pglaf.org` all set. Then one setting at a time: `GUTENBERG_MAX_BOOK_BYTES` as 20971521, 102400.5, `abc` and empty; `GUTENBERG_REQUEST_TIMEOUT_SECONDS` as 4, 5.5, `abc` and empty; `GUTENBERG_MIRROR_URL` as `https://user@gutenberg.pglaf.org`, `https://user:secret@gutenberg.pglaf.org`, `https://gutenberg.pglaf.org/?a=1`, `https://gutenberg.pglaf.org/#a`, `https://`, `abc` and empty. Then the range ends 102400, 20971520, 5 and 120 | It does not start, and shows together `GUTENBERG_MAX_BOOK_BYTES must be a whole number from 102400 to 20971520. Change it, or remove it to use 4194304.` and `GUTENBERG_REQUEST_TIMEOUT_SECONDS must be a whole number from 5 to 120. Change it, or remove it to use 30.` and `GUTENBERG_MIRROR_URL must be an https address with no user name, password, ? or #. Change it, or remove it to use https://gutenberg.pglaf.org.` Each wrong value shows its setting's line; the range ends start |
