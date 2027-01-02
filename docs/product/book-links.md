# Book links

Which links a reader can give to name a book, and what happens to the others.

## Users

Readers, without an account.

## Journeys

- **Name a book.** A reader gives a Project Gutenberg book link and the api reads the book id from
  it. A link that is not supported is refused with a working example, and nothing is fetched
  ([spec 001 journeys](../../specs/001-book-link-recognition.md#journeys)).

## Current criteria

| Id | Criterion | Source | Status |
|---|---|---|---|
| LINK-1 | A link on `gutenberg.org` or `www.gutenberg.org`, over `https` or `http`, with or without the standard port, gives the book id when its path is `/ebooks/<id>`, `/ebooks/<id>/`, `/ebooks/<id>.txt.utf-8`, `/cache/epub/<id>/pg<id>.txt` or `/cache/epub/<id>/pg<id>-images.html`. | [spec 001 AC1, AC2](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |
| LINK-2 | Extra text starting with `?` or `#`, surrounding spaces, tabs and line breaks, and upper or lower case in `https`, `http` and the site name make no difference. A space, tab, line break or invisible character inside the link, before the first `?` or `#`, gets the link refused. | [spec 001 AC2, AC3](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |
| LINK-3 | A book number is 1 to 9 digits, does not start with `0`, and is the same in both places of a `/cache/epub/` path. | [spec 001 AC4, AC5](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |
| LINK-4 | Every other link is refused: another site or path, no `https://` or `http://` at the start once those are removed, a non-breaking space before or after the link, a user name, a password, another port, or more than 2,048 characters. | [spec 001 AC6 to AC10](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |
| LINK-5 | Every refusal has the code `invalid-url`, is not worth retrying and says `This is not a supported Project Gutenberg book link. Use a link such as https://www.gutenberg.org/ebooks/1342.` | [spec 001 AC11](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |
| LINK-6 | Checking a link makes no network request. | [spec 001 AC12](../../specs/001-book-link-recognition.md#acceptance-criteria) | planned |

## History

No criterion has been replaced.
