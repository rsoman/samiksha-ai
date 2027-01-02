# Samiksha AI: what it does today

The description of the product per capability, in plain language. Specs are the changes that produce
it; this folder is the result. Each criterion keeps a stable id and names the spec AC it came from.
When a spec changes a criterion, the page is updated in the same PR and the old wording moves to the
page's History. A criterion is `planned` until the PR that delivers it merges; then it is `built`.
What the product should become is in [the PRD](../requirements/prd.md).

## Words used

| Word | Means | Never means |
|---|---|---|
| **book link** | The text a reader gives to say which book they mean. | An address the app fetches. |
| **book id** | The number Project Gutenberg gives a book. | A key of a saved summary. |
| **book number** | What a book link has where its path names the book. In a supported link it is the book id. | A book id before the link check has accepted the link. |
| **link check** | The part of the api that takes a book link and answers with either a book id or a refusal. | Fetching the book, or finding out whether Project Gutenberg has it. |
| **book fetch** | The part of the api that takes a book id and answers with either the book or a failure. | Cleaning the text, or saving it. |
| **mirror** | The copy of Project Gutenberg that the app fetches from. | The site readers are linked to. |
| **details file** | The small file Gutenberg gives for one book, with its title, authors and rights statement. | The book's text. |
| **text file** | A book's plain text, as Gutenberg gives it. | Cleaned or shortened text. |
| **book page address** | `https://www.gutenberg.org/ebooks/<id>`, the link a reader is shown. | An address the app fetches. |
| **redirect** | An answer that sends the app to another address. | A link a reader gives. |
| **private address** | A network address that is not on the public internet. | Any address on the mirror's host. |

## Capabilities

| Capability | What it covers |
|---|---|
| [Book links](book-links.md) | Which links a reader can give, and what happens to the others. |
| [Fetching a book](book-fetch.md) | Getting a book's text and details from Project Gutenberg, safely and within limits. |
