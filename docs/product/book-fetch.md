# Fetching a book

How the api gets a book's text and details from Project Gutenberg, and what happens when it cannot.

## Users

Readers, without an account. No reader meets this directly until the summary route is built.

## Journeys

- **Get a book.** Given a book id, the api gets the book's details and text from a mirror of Project
  Gutenberg. A book it cannot offer or cannot fetch gives a failure that says whether a retry is
  worth it ([spec 002 journeys](../../specs/002-book-fetch.md#journeys)).

## Current criteria

| Id | Criterion | Source | Status |
|---|---|---|---|
| FETCH-1 | A book gives its id, title, author, page address on `www.gutenberg.org` and whole text. Authors are as Gutenberg writes them, joined with `; `, and a missing title or author is empty. | [spec 002 AC1, AC4, AC5](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-2 | The details file and then the text file are asked for once each from the mirror, `https://gutenberg.pglaf.org` unless set otherwise, under the name `Samiksha-AI/0.1` with the project's address. | [spec 002 AC2, AC3](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-3 | A book is `book-not-found` when a file does not exist or its details do not say `Public domain in the USA.` | [spec 002 AC6, AC7](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-4 | A details file that cannot be used, is over 1 MB or names authors in over 10,000 characters, a failed or unfinished fetch, or one over the time limit (30 seconds for each file unless set otherwise) is `content-unavailable`. | [spec 002 AC8, AC10, AC11](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-5 | A text over the size limit (4 MB unless set otherwise) is `book-too-large`, and reading stops at the limit. | [spec 002 AC9](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-6 | Up to 5 redirects for each file are followed, only to the mirror's host over `https`. No connection is made to a private network address. | [spec 002 AC12 to AC14](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-7 | Only `content-unavailable` offers a retry, and no failure carries network details or book text. | [spec 002 AC15](../../specs/002-book-fetch.md#acceptance-criteria) | planned |
| FETCH-8 | A wrong size, time or mirror setting stops start-up, and all wrong ones are named together. | [spec 002 AC16](../../specs/002-book-fetch.md#acceptance-criteria) | planned |

## History

No criterion has been replaced.
