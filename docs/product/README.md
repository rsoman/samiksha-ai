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
| **book number** | What a book link has where its path names the book. The book id is this number without leading zeros. | The book id itself, which has no leading zeros. |
| **link check** | The part of the api that takes a book link and answers with either a book id or a refusal. | Fetching the book, or finding out whether Project Gutenberg has it. |

## Capabilities

| Capability | What it covers |
|---|---|
| [Book links](book-links.md) | Which links a reader can give, and what happens to the others. |
