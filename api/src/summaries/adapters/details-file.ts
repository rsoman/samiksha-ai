import type { BookDetails } from "../core/book.js";
import { NotImplementedError } from "../core/not-implemented.js";

/** Reads a details file, or gives null when it cannot be used. Not built yet. */
export function readDetailsFile(bytes: Uint8Array, bookId: number): BookDetails | null {
  throw new NotImplementedError(`readDetailsFile ${String(bookId)}, ${String(bytes.length)} bytes`);
}
