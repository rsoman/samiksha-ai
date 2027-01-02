import type { IncomingMessage } from "node:http";
import { Logger, type INestApplicationContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test, type TestingModule } from "@nestjs/testing";
import { expect, vi } from "vitest";
import type { Book } from "../../src/summaries/core/book.js";
import type { ResolvedAddress } from "../../src/summaries/adapters/host-resolver.js";
import type { HttpsRequest } from "../../src/summaries/adapters/https-client.js";
import { StandInMirror } from "./stand-in-mirror.js";

/** An address on the public internet, which every known host name stands for. */
export const PUBLIC_ADDRESS = "93.184.216.34";

/** The three settings of the book fetch. One left out counts as not set. */
export interface FetchSettings {
  readonly GUTENBERG_MIRROR_URL?: string;
  readonly GUTENBERG_MAX_BOOK_BYTES?: string;
  readonly GUTENBERG_REQUEST_TIMEOUT_SECONDS?: string;
}

const SETTING_NAMES = [
  "GUTENBERG_MIRROR_URL",
  "GUTENBERG_MAX_BOOK_BYTES",
  "GUTENBERG_REQUEST_TIMEOUT_SECONDS",
] as const;

/** Things a test may change about the outside world. */
export interface FetchOptions {
  /** The port the client really connects to, when it is not the stand-in mirror's. */
  readonly port?: number;
  /** Set to false so that the client does not trust the stand-in's certificate. */
  readonly trusted?: boolean;
  /** The host names the stand-in's certificate is for, when not the usual ones. */
  readonly certificateNames?: readonly string[];
}

/** What the fetch ended with: the book, or the error it threw. */
export interface FetchAnswer {
  readonly book?: Book;
  readonly error?: unknown;
}

/** A fetch that is still running, or has ended. */
export interface RunningFetch {
  settled: boolean;
  readonly answer: Promise<FetchAnswer>;
}

/** Turns addresses into the form the name lookup gives them. */
export function resolved(...addresses: string[]): ResolvedAddress[] {
  return addresses.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
}

/** Sets the three settings for the next start, and removes those not given. */
function useSettings(settings: FetchSettings): void {
  for (const name of SETTING_NAMES) {
    vi.stubEnv(name, settings[name]);
  }
}

/** Loads the api afresh, so that it reads the settings as they are now. */
async function loadApi() {
  vi.resetModules();
  const [app, service, resolver, client, errors] = await Promise.all([
    import("../../src/app.module.js"),
    import("../../src/summaries/use-cases/book-fetch.service.js"),
    import("../../src/summaries/adapters/host-resolver.js"),
    import("../../src/summaries/adapters/https-client.js"),
    import("../../src/summaries/core/book-fetch-errors.js"),
  ]);
  return { ...app, ...service, ...resolver, ...client, ...errors };
}

/** Starts the api with the given settings, as the real one starts, and stops it again. */
export async function startWithSettings<T>(
  settings: FetchSettings,
  use: (app: INestApplicationContext) => T,
): Promise<T> {
  useSettings(settings);
  vi.resetModules();
  const { AppModule } = await import("../../src/app.module.js");
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  try {
    return use(module);
  } finally {
    await module.close();
  }
}

/** Starts the api and gives the value it read for one setting. */
export function readSetting(settings: FetchSettings, name: keyof FetchSettings): Promise<unknown> {
  return startWithSettings(settings, (app) => app.get(ConfigService).get<unknown>(name));
}

/**
 * The book fetch running for real against a stand-in mirror. Only the name lookup, the network
 * route to the mirror and the log output are replaced.
 */
export class FetchBench {
  /** The addresses each host name stands for. A test may change them. */
  readonly hosts = new Map<string, () => Promise<readonly ResolvedAddress[]>>();
  /** Every request the fetch tried to send, with the addresses it allowed. */
  readonly sent: { url: string; addresses: readonly ResolvedAddress[] }[] = [];
  readonly warnings: unknown[][] = [];

  /** Takes the mirror, the started module and the freshly loaded api. */
  private constructor(
    readonly mirror: StandInMirror,
    private readonly module: TestingModule,
    private readonly api: Awaited<ReturnType<typeof loadApi>>,
  ) {}

  /** Starts the mirror and the book fetch with the given settings. */
  static async start(
    settings: FetchSettings = {},
    options: FetchOptions = {},
  ): Promise<FetchBench> {
    const mirror = await StandInMirror.start(options.certificateNames);
    useSettings(settings);
    const api = await loadApi();
    // The stand-ins below are needed to build the bench, and then record into it.
    const current: { bench?: FetchBench } = {};
    const certificate = options.trusted === false ? undefined : mirror.certificate;
    const realClient = new api.NodeHttpsClient(certificate);
    const resolver = {
      /** Answers from the test's table of host names. */
      resolve: (host: string) =>
        current.bench?.hosts.get(host)?.() ?? Promise.reject(new Error(`Unknown host ${host}`)),
    };
    const client = {
      /** Records the request, then sends it to the stand-in mirror through the real client. */
      get: (request: HttpsRequest): Promise<IncomingMessage> => {
        current.bench?.sent.push({ url: request.url.href, addresses: request.addresses });
        const url = new URL(request.url);
        url.port = String(options.port ?? mirror.port);
        return realClient.get({ ...request, url, addresses: resolved("127.0.0.1") });
      },
    };
    /** Keeps the warnings and drops everything else the app logs. */
    const logger = {
      warn: (...line: unknown[]) => current.bench?.warnings.push(line),
      log: () => undefined,
      error: () => undefined,
      debug: () => undefined,
      verbose: () => undefined,
    };
    const module = await Test.createTestingModule({ imports: [api.AppModule] })
      .overrideProvider(api.HostResolver)
      .useValue(resolver)
      .overrideProvider(api.HttpsClient)
      .useValue(client)
      .overrideProvider(Logger)
      .useValue(logger)
      .compile();
    const bench = new FetchBench(mirror, module, api);
    const knownHosts = [
      "gutenberg.pglaf.org",
      "mirror.example.org",
      "example.com",
      "www.gutenberg.org",
    ];
    for (const host of knownHosts) {
      bench.standsFor(host, PUBLIC_ADDRESS);
    }
    current.bench = bench;
    return bench;
  }

  /** Makes a host name stand for the given addresses. */
  standsFor(host: string, ...addresses: string[]): void {
    this.hosts.set(host, () => Promise.resolve(resolved(...addresses)));
  }

  /** Starts a fetch and notes when it ends. */
  begin(bookId = 1342): RunningFetch {
    const service = this.module.get(this.api.BookFetchService);
    const running: RunningFetch = {
      settled: false,
      answer: service
        .fetch(bookId)
        .then(
          (book): FetchAnswer => ({ book }),
          (error: unknown): FetchAnswer => ({ error }),
        )
        .finally(() => {
          running.settled = true;
        }),
    };
    return running;
  }

  /** Fetches a book and gives what it ended with. */
  fetch(bookId = 1342): Promise<FetchAnswer> {
    return this.begin(bookId).answer;
  }

  /** The addresses of the requests the fetch tried to send. */
  get sentUrls(): string[] {
    return this.sent.map((request) => request.url);
  }

  /** Fails the test unless the answer is the failure with this code and its retry mark. */
  expectFailure(answer: FetchAnswer, code: string): void {
    const kinds = {
      "book-not-found": { kind: this.api.BookNotFoundError, retryable: false },
      "content-unavailable": { kind: this.api.ContentUnavailableError, retryable: true },
      "book-too-large": { kind: this.api.BookTooLargeError, retryable: false },
    };
    const expected = kinds[code as keyof typeof kinds];
    expect(answer.book).toBeUndefined();
    expect(answer.error).toBeInstanceOf(expected.kind);
    expect(answer.error).toMatchObject({ code, retryable: expected.retryable });
  }

  /** Stops the api and the mirror. */
  async close(): Promise<void> {
    await this.module.close();
    await this.mirror.close();
  }
}

/** Lets waiting network and promise work run. It does not use the test's controlled clock. */
export async function settle(turns = 20): Promise<void> {
  for (let turn = 0; turn < turns; turn += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

/** Waits, in real time, until something is true, and fails if it never is. */
export async function waitUntil(isTrue: () => boolean): Promise<void> {
  const giveUpAt = performance.now() + 3000;
  while (!isTrue() && performance.now() < giveUpAt) {
    await settle(1);
  }
  expect(isTrue()).toBe(true);
}
