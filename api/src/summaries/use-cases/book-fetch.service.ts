import { Injectable } from "@nestjs/common";
import type { Book } from "../core/book.js";
import { NotImplementedError } from "../core/not-implemented.js";

/** Fetches one book: its details first, then its text. */
@Injectable()
export class BookFetchService {
  /** Not built yet. */
  fetch(bookId: number): Promise<Book> {
    return Promise.reject(new NotImplementedError(`BookFetchService.fetch ${String(bookId)}`));
  }
}
