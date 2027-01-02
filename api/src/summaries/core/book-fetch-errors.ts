import { NotImplementedError } from "./not-implemented.js";

/** A failure of the book fetch, with its code and whether a retry is offered. */
export abstract class BookFetchError extends Error {
  declare readonly code: "book-not-found" | "content-unavailable" | "book-too-large";
  declare readonly retryable: boolean;
}

/** The book does not exist, or may not be used. */
export class BookNotFoundError extends BookFetchError {
  /** Not built yet. */
  constructor() {
    super();
    throw new NotImplementedError("BookNotFoundError");
  }
}

/** The book could not be fetched this time. */
export class ContentUnavailableError extends BookFetchError {
  /** Not built yet. */
  constructor() {
    super();
    throw new NotImplementedError("ContentUnavailableError");
  }
}

/** The book's text is larger than the limit. */
export class BookTooLargeError extends BookFetchError {
  /** Not built yet. */
  constructor() {
    super();
    throw new NotImplementedError("BookTooLargeError");
  }
}
