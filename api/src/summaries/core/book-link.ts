/** Says that the link check is not written yet. */
class NotImplementedError extends Error {
  override readonly name = "NotImplementedError";
}

/** The one refusal of a link that is not a supported Project Gutenberg book link. */
export class UnsupportedBookLinkError extends Error {
  override readonly name = "UnsupportedBookLinkError";
}

/** Returns the book id a reader's link means, or throws the refusal. Not written yet. */
export function readBookId(linkText: string): number {
  throw new NotImplementedError(
    `NotImplementedError: no check yet for ${String(linkText.length)} characters`,
  );
}
