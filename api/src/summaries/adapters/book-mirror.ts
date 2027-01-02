import type { BookDetails } from "../core/book.js";

/** Where books come from: the details of a book and its text. */
export abstract class BookMirror {
  /** Gets what the details file says about a book. */
  abstract readDetails(bookId: number): Promise<BookDetails>;

  /** Gets the whole text of a book. */
  abstract readText(bookId: number): Promise<string>;
}
