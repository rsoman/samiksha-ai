import { Injectable } from "@nestjs/common";
import { NotImplementedError } from "../core/not-implemented.js";

/** Downloads one file from the mirror within the safety rules. */
@Injectable()
export class MirrorDownloader {
  /** Not built yet. */
  download(url: URL, maximumBytes: number): Promise<Buffer> {
    return Promise.reject(new NotImplementedError(`download ${url.href} ${String(maximumBytes)}`));
  }
}
