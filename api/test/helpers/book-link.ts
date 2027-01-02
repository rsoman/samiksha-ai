import { expect } from "vitest";
import { readBookId, UnsupportedBookLinkError } from "../../src/summaries/core/book-link.js";

/** What the link check did with one text: the book id it gave, or the error it threw. */
export interface LinkAnswer {
  readonly bookId?: number;
  readonly error?: unknown;
}

/** Gives a text to the link check and keeps its answer, so that a test can look at it. */
export function checkLink(linkText: string): LinkAnswer {
  try {
    return { bookId: readBookId(linkText) };
  } catch (error) {
    return { error };
  }
}

/** Fails the test unless the answer is the one refusal, with its code, mark and message. */
export function expectRefusal(answer: LinkAnswer): void {
  expect(answer.bookId).toBeUndefined();
  expect(answer.error).toBeInstanceOf(UnsupportedBookLinkError);
  expect(answer.error).toMatchObject({
    code: "invalid-url",
    retryable: false,
    message:
      "This is not a supported Project Gutenberg book link. " +
      "Use a link such as https://www.gutenberg.org/ebooks/1342.",
  });
}
