import { Injectable } from "@nestjs/common";
import type { BookDetails } from "../core/book.js";
import { NotImplementedError } from "../core/not-implemented.js";
import { BookMirror } from "./book-mirror.js";

/** The Project Gutenberg mirror. */
@Injectable()
export class GutenbergMirror extends BookMirror {
  /** Not built yet. */
  readDetails(bookId: number): Promise<BookDetails> {
    return Promise.reject(new NotImplementedError(`readDetails ${String(bookId)}`));
  }

  /** Not built yet. */
  readText(bookId: number): Promise<string> {
    return Promise.reject(new NotImplementedError(`readText ${String(bookId)}`));
  }
}
