import type { IncomingMessage } from "node:http";
import { pipeline, type Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Settings } from "../../config/settings.js";
import { HostResolver } from "./host-resolver.js";
import { HttpsClient } from "./https-client.js";
import { isPublicAddress } from "./public-address.js";

const MAXIMUM_REDIRECTS = 5;
const REDIRECT_STATUSES: ReadonlySet<number> = new Set([301, 302, 303, 307, 308]);
const MISSING_STATUSES: ReadonlySet<number> = new Set([404, 410]);
const REQUEST_HEADERS = {
  "user-agent": "Samiksha-AI/0.1 (+https://github.com/rsoman/samiksha-ai)",
  "accept-encoding": "gzip",
};

/** Why one file could not be downloaded. The reason is for the log only. */
export class MirrorFailure extends Error {
  override readonly name = "MirrorFailure";

  /** Takes what kind of failure it is and a short reason. */
  constructor(
    readonly kind: "missing" | "too-large" | "unavailable",
    readonly reason: string,
  ) {
    super(reason);
  }
}

/** Turns anything that went wrong into a download failure. */
function toFailure(error: unknown, signal: AbortSignal): MirrorFailure {
  if (error instanceof MirrorFailure) {
    return error;
  }
  if (signal.aborted) {
    return new MirrorFailure("unavailable", "time limit");
  }
  const { code, name } = error as NodeJS.ErrnoException;
  return new MirrorFailure("unavailable", code ?? name);
}

/** Gives a promise that only ever fails, at the moment the time is up. */
function whenTimeIsUp(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => {
      reject(new MirrorFailure("unavailable", "time limit"));
    });
  });
}

/** Gives the address a redirect leads to, only if it is https on the same host and port. */
function redirectTarget(current: URL, location: string | undefined): URL {
  const target = location ? URL.parse(location, current) : null;
  const isAllowed =
    target?.protocol === "https:" &&
    target.hostname === current.hostname &&
    target.port === current.port;
  if (!isAllowed) {
    throw new MirrorFailure("unavailable", "redirect refused");
  }
  return target;
}

/** Gives the value of one header, trimmed and in lower case. */
function headerOf(response: IncomingMessage, name: string): string | undefined {
  const value = response.headers[name];
  return typeof value === "string" ? value.trim().toLowerCase() : undefined;
}

/** Gives the answer's content unpacked, refusing one that cannot be checked for being whole. */
function contentOf(response: IncomingMessage): Readable {
  const transfer = headerOf(response, "transfer-encoding");
  if (transfer !== undefined && transfer !== "chunked") {
    throw new MirrorFailure("unavailable", "unknown encoding");
  }
  // Without chunks or a stated length, a file cut short would look complete.
  if (transfer === undefined && headerOf(response, "content-length") === undefined) {
    throw new MirrorFailure("unavailable", "no length");
  }
  const packing = headerOf(response, "content-encoding") ?? "identity";
  if (packing === "identity") {
    return response;
  }
  if (packing === "gzip" || packing === "x-gzip") {
    // A failure on either side reaches whoever reads the unpacked content.
    return pipeline(response, createGunzip(), () => undefined);
  }
  throw new MirrorFailure("unavailable", "unknown encoding");
}

/** Reads the whole content, stopping as soon as more than the limit has arrived. */
async function readContent(response: IncomingMessage, maximumBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of contentOf(response) as AsyncIterable<Buffer>) {
    total += chunk.length;
    if (total > maximumBytes) {
      throw new MirrorFailure("too-large", "size limit");
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** Downloads one file from the mirror within the safety rules. */
@Injectable()
export class MirrorDownloader {
  /** Takes the name lookup, the network client and the settings. */
  constructor(
    private readonly resolver: HostResolver,
    private readonly client: HttpsClient,
    private readonly config: ConfigService<Settings, true>,
  ) {}

  /** Gives the file's bytes, or throws a MirrorFailure. One time limit covers all of it. */
  async download(url: URL, maximumBytes: number): Promise<Buffer> {
    const seconds = this.config.get("GUTENBERG_REQUEST_TIMEOUT_SECONDS", { infer: true });
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, seconds * 1000);
    const { signal } = controller;
    try {
      // The race ends the fetch even when the network reports neither an answer nor an error.
      return await Promise.race([this.follow(url, maximumBytes, signal), whenTimeIsUp(signal)]);
    } catch (error) {
      throw toFailure(error, signal);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Asks for the file, following a limited number of redirects. */
  private async follow(url: URL, maximumBytes: number, signal: AbortSignal): Promise<Buffer> {
    let current = url;
    for (let redirects = 0; redirects <= MAXIMUM_REDIRECTS; redirects += 1) {
      const response = await this.request(current, signal);
      const status = response.statusCode ?? 0;
      try {
        if (status === 200) {
          return await readContent(response, maximumBytes);
        }
        if (!REDIRECT_STATUSES.has(status)) {
          const kind = MISSING_STATUSES.has(status) ? "missing" : "unavailable";
          throw new MirrorFailure(kind, `status ${String(status)}`);
        }
        current = redirectTarget(current, response.headers.location);
      } finally {
        response.destroy();
      }
    }
    throw new MirrorFailure("unavailable", "too many redirects");
  }

  /** Sends one request, only after every address of the host is found to be public. */
  private async request(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
    // An IPv6 address is written in square brackets in a web address, but not in a name lookup.
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = await this.resolver.resolve(host);
    // A lookup that ends after the time is up must not start a connection.
    signal.throwIfAborted();
    const isSafe =
      addresses.length > 0 && addresses.every(({ address }) => isPublicAddress(address));
    if (!isSafe) {
      throw new MirrorFailure("unavailable", "private address");
    }
    return this.client.get({ url, addresses, headers: REQUEST_HEADERS, signal });
  }
}
