import { Injectable } from "@nestjs/common";
import { BookMirror } from "../adapters/book-mirror.js";
import { BookNotFoundError } from "../core/book-fetch-errors.js";
import { bookPageUrl, isPublicDomain, type Book } from "../core/book.js";

/** Fetches one book: its details first, then its text. */
@Injectable()
export class BookFetchService {
  /** Takes the place books come from. */
  constructor(private readonly mirror: BookMirror) {}

  /** Gives the book, or throws the failure. The text is only asked for if the book may be used. */
  async fetch(bookId: number): Promise<Book> {
    const details = await this.mirror.readDetails(bookId);
    if (!isPublicDomain(details)) {
      throw new BookNotFoundError();
    }
    const text = await this.mirror.readText(bookId);
    const { title, author } = details;
    return { id: bookId, title, author, pageUrl: bookPageUrl(bookId), text };
  }
}
