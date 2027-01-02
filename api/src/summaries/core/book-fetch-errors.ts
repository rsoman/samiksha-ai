/** A failure of the book fetch, with its code and whether a retry is offered. */
export abstract class BookFetchError extends Error {
  abstract readonly code: "book-not-found" | "content-unavailable" | "book-too-large";
  abstract readonly retryable: boolean;
}

/** The book does not exist, or may not be used. */
export class BookNotFoundError extends BookFetchError {
  override readonly name = "BookNotFoundError";
  readonly code = "book-not-found";
  readonly retryable = false;

  /** Takes nothing, so the failure holds no address and no part of the book. */
  constructor() {
    super("The book was not found.");
  }
}

/** The book could not be fetched this time. */
export class ContentUnavailableError extends BookFetchError {
  override readonly name = "ContentUnavailableError";
  readonly code = "content-unavailable";
  readonly retryable = true;

  /** Takes nothing, so the failure holds no address and no part of the book. */
  constructor() {
    super("The book could not be fetched.");
  }
}

/** The book's text is larger than the limit. */
export class BookTooLargeError extends BookFetchError {
  override readonly name = "BookTooLargeError";
  readonly code = "book-too-large";
  readonly retryable = false;

  /** Takes nothing, so the failure holds no address and no part of the book. */
  constructor() {
    super("The book is too large.");
  }
}
