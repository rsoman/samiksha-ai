import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Settings } from "../../config/settings.js";
import {
  BookNotFoundError,
  BookTooLargeError,
  ContentUnavailableError,
  type BookFetchError,
} from "../core/book-fetch-errors.js";
import type { BookDetails } from "../core/book.js";
import { BookMirror } from "./book-mirror.js";
import { readDetailsFile } from "./details-file.js";
import { MirrorDownloader, MirrorFailure } from "./mirror-downloader.js";

const MAXIMUM_DETAILS_BYTES = 1_048_576;

/** Which of a book's two files is meant. */
type BookFile = "details" | "text";

const ENDINGS: Readonly<Record<BookFile, string>> = { details: "rdf", text: "txt" };

/** Says which failure of the book fetch a failed download means. */
function fetchFailure(failure: MirrorFailure, file: BookFile): BookFetchError {
  switch (failure.kind) {
    case "missing":
      return new BookNotFoundError();
    case "too-large":
      // A details file that is too large is broken; only a large text means a large book.
      return file === "text" ? new BookTooLargeError() : new ContentUnavailableError();
    case "unavailable":
      return new ContentUnavailableError();
  }
}

/** The Project Gutenberg mirror. */
@Injectable()
export class GutenbergMirror extends BookMirror {
  /** Takes the downloader, the settings and the log. */
  constructor(
    private readonly downloader: MirrorDownloader,
    private readonly config: ConfigService<Settings, true>,
    private readonly logger: Logger,
  ) {
    super();
  }

  /** Gets and reads the details file of a book. */
  async readDetails(bookId: number): Promise<BookDetails> {
    const bytes = await this.download(bookId, "details", MAXIMUM_DETAILS_BYTES);
    const details = readDetailsFile(bytes, bookId);
    if (details === null) {
      this.warn(bookId, "details", "unusable details file");
      throw new ContentUnavailableError();
    }
    return details;
  }

  /** Gets the whole text of a book, keeping every character, a leading invisible mark included. */
  async readText(bookId: number): Promise<string> {
    const maximumBytes = this.config.get("GUTENBERG_MAX_BOOK_BYTES", { infer: true });
    const bytes = await this.download(bookId, "text", maximumBytes);
    return new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  }

  /** Gets one file of a book, logging why when it cannot. */
  private async download(bookId: number, file: BookFile, maximumBytes: number): Promise<Buffer> {
    const mirror = this.config.get("GUTENBERG_MIRROR_URL", { infer: true });
    const id = String(bookId);
    const url = new URL(`${mirror}/cache/epub/${id}/pg${id}.${ENDINGS[file]}`);
    try {
      return await this.downloader.download(url, maximumBytes);
    } catch (error) {
      if (!(error instanceof MirrorFailure)) {
        throw error;
      }
      this.warn(bookId, file, error.reason);
      throw fetchFailure(error, file);
    }
  }

  /** Writes one log line with the book, the file and the reason, never what the file holds. */
  private warn(bookId: number, file: BookFile, reason: string): void {
    this.logger.warn(`book ${String(bookId)} ${file}: ${reason}`);
  }
}
