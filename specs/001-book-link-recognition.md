# 001: Recognise a supported Project Gutenberg book link

- **Status:** draft
- **Owner:** Claude-generated
- **Technical plan:** `docs/plans/001-book-link-recognition.md` (written by the engineer after the ACs are approved)
- **Plan review:** needed

## Goal

The api can tell whether a link a reader gives is a supported Project Gutenberg book link, and if so
which book it means. Every other link is refused before anything is fetched, which is the first step
in keeping the app from fetching addresses a reader chooses.

A **book link** is the text a reader gives to say which book they mean. The **book id** is the number
Project Gutenberg gives a book. The **link check** is the part of the api that takes a book link and
answers with either a book id or a refusal. The **book number** is what a book link has where a path
in AC1 shows `<id>`; in a supported link it is the book id. **Blank characters** are
the space, the tab, the line feed and the carriage return (the last two are line breaks).

## Out of scope

- Fetching the book, its page or its text (a later issue).
- The summary request, its progress stages and its rule that a body with a link over 2,048
  characters is answered with HTTP 400 before any progress (`docs/system/summary-stream.md`). That
  later work adds the 400 and keeps this check's own length limit (owner, answer 5).
- The web form and what it shows the reader.
- Redirects and private network destinations. They matter when something is fetched.
- Book pages on mirrors or other sites.
- Accepting a link typed without `https://` or `http://`: offered and not taken (owner, answer 7).
- A different message for each reason a link is refused (owner, answer 1).
- Reading a book number with leading zeros as the book without them: refused instead (owner, answer 4
  as changed).

## Journeys

1. A reader gives `https://www.gutenberg.org/ebooks/1342`. The link check answers book id 1342.
2. A reader gives `https://example.com/book`. The link check answers with a refusal that says the
   link is not supported and shows a working example. Nothing is fetched.

## Assumptions

- Surrounding blank characters, and upper or lower case in `https`, `http` and the site name, are read the way
  web addresses are normally read (AC2, AC3).
- Other spellings that a standard reading of web addresses turns into a supported link (for example
  `/ebooks/a/../1342`) are judged by what they turn into. This is safe because the reader's link is
  never fetched (AC12). This never overrides how a link must start (AC8), or the refusal of a blank
  or invisible character inside a link (AC3).
- Checked on 2027-01-02: `https://www.gutenberg.org/ebooks/001342` answers "not found" (HTTP 404) and
  `https://www.gutenberg.org/ebooks/1342` answers with the book page (AC4).
- Checked on 2027-01-02: the book page `https://www.gutenberg.org/ebooks/1342` links to
  `/cache/epub/1342/pg1342-images.html` and `/ebooks/1342.txt.utf-8`.
- Not tried: opening `/cache/epub/1342/pg1342.txt` on Project Gutenberg. If wrong, that accepted form
  is one no reader meets; the book id it gives is still right.

## Acceptance criteria

- **AC1** The link check accepts a book link whose path is `/ebooks/<id>`, `/ebooks/<id>/`,
  `/ebooks/<id>.txt.utf-8`, `/cache/epub/<id>/pg<id>.txt` or `/cache/epub/<id>/pg<id>-images.html`,
  and answers with the book id. (issue #4, What should happen; owner, answer 6)
- **AC2** The link check accepts `gutenberg.org` and `www.gutenberg.org` over `https` or `http`, in
  upper or lower case, with or without the standard port written out (443 for `https`, 80 for
  `http`). (issue #4, What should happen and technical notes; owner, answer 3)
- **AC3** The link check gives the same answer for a supported link when it has extra text starting
  with `?` or `#`, or blank characters before or after it. No other character is ignored before or
  after a link, so a non-breaking space there gets the link refused. Once the blank characters
  before and after the link are removed, a blank character, any other kind of space or an invisible
  character (such as a zero-width space) before the first `?` or `#` also gets the link refused.
  (owner, answer 2; issue #4, technical notes; owner, answer 1 on PR 38)
- **AC4** The link check refuses a link whose book number starts with `0`, so `001342` is not book
  1342 and `0` is not a book, also when only one of the two numbers in a `/cache/epub/` path starts
  with `0`. (owner, answer 4 as changed)
- **AC5** The link check refuses a link whose book number is missing, is not made of digits only, has
  more than 9 digits, or differs between the two places in a `/cache/epub/` path. (issue #4, What
  should happen; owner, answer 4 as changed)
- **AC6** The link check refuses a link to any site other than `gutenberg.org` and
  `www.gutenberg.org`. (issue #4, What should happen and decision 1)
- **AC7** The link check refuses a link to a supported site whose path is not one of the five in AC1.
  (issue #4, What should happen; owner, answer 6)
- **AC8** The link check refuses text that, once blank characters before and after it are removed,
  does not start with `https://` or `http://` (in upper or lower case), including empty text. (issue #4, What should happen; owner, answer 7)
- **AC9** The link check refuses a link that carries a user name, a password or a port other than the
  standard one for its `https` or `http`. (owner, answer 3)
- **AC10** The link check refuses a link of more than 2,048 characters, counted on the text as given,
  blank characters included, and does not refuse a link of exactly 2,048 characters for its length. (issue #4, What should
  happen; owner, answer 5)
- **AC11** Every refusal, whatever the reason and however many faults the link has, is one result with
  the code `invalid-url`, marked as not worth retrying, and the message `This is not a supported
  Project Gutenberg book link. Use a link such as https://www.gutenberg.org/ebooks/1342.` (issue #4,
  decision 3; owner, answer 1; the `error` event in `docs/system/summary-stream.md`)
- **AC12** The link check makes no network request, for an accepted link and for a refused one.
  (issue #4, What should happen and decision 2; PRD 4.1)

## Decisions

- [ADR 0009](../docs/adr/0009-synchronous-streamed-summary-request.md) (status: proposed): the api
  checks the link inside the one summary request.
- [The summary stream](../docs/system/summary-stream.md): the error codes.
- Owner, 2027-01-01: the three decisions in issue 4.
- Owner, 2027-01-02: answers 1 to 7 on issue 4.
- Owner, 2027-01-02: answer 4 changed on issue 4. A book number with leading zeros is refused, not
  read without them. Surrounding spaces, tabs and line breaks stay ignored.
- Owner, 2027-01-02: answer 1 on PR 38. A link with a line break, tab or invisible character before
  its first `?` or `#` is refused, not read without it.

## Proof

Unless a row says otherwise, a tester causes the case by giving the text to the link check and reads
its answer. "Refused" means the result in AC11, with its code, its not worth retrying mark and its
full message.

| AC | How to cause it | What is seen |
|---|---|---|
| AC1 | Give `https://www.gutenberg.org` followed by each of `/ebooks/1342`, `/ebooks/1342/`, `/ebooks/1342.txt.utf-8`, `/cache/epub/1342/pg1342.txt`, `/cache/epub/1342/pg1342-images.html` | Book id 1342 for each |
| AC2 | Give `/ebooks/84` on `http://gutenberg.org`, `https://www.gutenberg.org:443`, `http://www.gutenberg.org:80` and `HTTPS://WWW.Gutenberg.ORG` | Book id 84 for each |
| AC3 | Give `https://www.gutenberg.org/ebooks/1342?ref=share#bibrec`, and `https://www.gutenberg.org/ebooks/1342` with, in turn, two spaces before and after, a tab before and after, and a line break (line feed, then carriage return and line feed) after; then with a non-breaking space before it, and with one after it. Then give `https://www.gutenberg.org/ebooks/1342` followed by, in turn, a line feed and `2`, a tab and `2`, and a line feed and `?ref=share`; then `/ebooks/1342` on `https://www.gutenberg.org` with a soft hyphen typed inside `gutenberg`; then `https://www.gutenberg.org/ebooks/1342?ref=a` followed by a line feed and `2` | Book id 1342 for the first four; the two with a non-breaking space are refused; the next four are refused; then book id 1342 |
| AC4 | Give, on `https://www.gutenberg.org`, `/ebooks/001342`, `/ebooks/0000000001342`, `/ebooks/0`, `/ebooks/000`, `/cache/epub/001342/pg001342.txt`, `/cache/epub/001342/pg1342.txt` and `/cache/epub/1342/pg001342.txt`; then `/ebooks/1340` | The first seven are refused; then book id 1340 |
| AC5 | Give, on `https://www.gutenberg.org`, `/ebooks/`, `/ebooks/abc`, `/ebooks/12a`, `/ebooks/1234567890` and `/cache/epub/1342/pg84.txt`; then `/ebooks/123456789` | The first five are refused; then book id 123456789 |
| AC6 | Give `/ebooks/1342` on `https://example.com`, `https://gutenberg.org.example.com`, `https://mirror.gutenberg.org`, `https://www.gutenberg.org.` and `https://127.0.0.1` | Each refused |
| AC7 | Give, on `https://www.gutenberg.org`, `/`, `/about/`, `/ebooks/1342/extra`, `/EBOOKS/1342`, `/ebooks/1342.epub3.images` and `/cache/epub/1342/pg1342.txt/` | Each refused |
| AC8 | Give empty text, `pride and prejudice`, `www.gutenberg.org/ebooks/1342`, `https:www.gutenberg.org/ebooks/1342`, `ftp://www.gutenberg.org/ebooks/1342` and `file:///ebooks/1342` | Each refused |
| AC9 | Give `https://someone@www.gutenberg.org/ebooks/1342`, `https://someone:secret@www.gutenberg.org/ebooks/1342`, `https://www.gutenberg.org:8080/ebooks/1342` and `https://www.gutenberg.org:80/ebooks/1342` | Each refused |
| AC10 | Give `https://www.gutenberg.org/ebooks/1342?` padded with the letter `a` to 2,048 characters, then to 2,049; then `https://www.gutenberg.org/ebooks/1342` followed by spaces up to 2,049 characters | 2,048 gives book id 1342; both texts of 2,049 are refused |
| AC11 | Give `ftp://someone@example.com:21/book`, which has several faults | One result: code `invalid-url`, not worth retrying, message `This is not a supported Project Gutenberg book link. Use a link such as https://www.gutenberg.org/ebooks/1342.` |
| AC12 | Make any outgoing network request fail the test, then give one accepted and one refused link | Both get their normal answers and no request is attempted |
