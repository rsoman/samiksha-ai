import dns from "node:dns";
import { gzipSync } from "node:zlib";
import { Test } from "@nestjs/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { settingsSchema } from "../src/config/settings.js";
import { readDetailsFile } from "../src/summaries/adapters/details-file.js";
import { DnsHostResolver } from "../src/summaries/adapters/host-resolver.js";
import { NodeHttpsClient } from "../src/summaries/adapters/https-client.js";
import { isPublicAddress } from "../src/summaries/adapters/public-address.js";
import {
  FetchBench,
  resolved,
  settle,
  waitUntil,
  type FetchSettings,
} from "./helpers/book-fetch.js";
import {
  creator,
  creatorReference,
  detailsFile,
  repeatedAuthorDetailsFile,
} from "./helpers/details-file.js";
import {
  DETAILS_PATH,
  StandInMirror,
  TEXT_PATH,
  chunked,
  file,
  gzipped,
  held,
  raw,
  redirect,
  redirectedTimes,
  savedFile,
  silent,
  type Answer,
} from "./helpers/stand-in-mirror.js";

const benches: FetchBench[] = [];
const mirrors: StandInMirror[] = [];

/** Starts the book fetch and remembers it, so that it is stopped after the test. */
async function startBench(settings: FetchSettings = {}): Promise<FetchBench> {
  const bench = await FetchBench.start(settings);
  benches.push(bench);
  return bench;
}

/** Fetches book 1342 with the text file answered as given. */
async function fetchWithText(textAnswer: Answer, settings: FetchSettings = {}) {
  const bench = await startBench(settings);
  bench.mirror.serve(TEXT_PATH, textAnswer);
  return { bench, answer: await bench.fetch() };
}

/** The first half of a packed text, which cannot be unpacked. */
function halfAPackedText(): Buffer {
  const whole = gzipSync("a text that is cut before its end ".repeat(100));
  return whole.subarray(0, whole.length / 2);
}

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await Promise.all(benches.splice(0).map((bench) => bench.close()));
  await Promise.all(mirrors.splice(0).map((mirror) => mirror.close()));
  vi.unstubAllEnvs();
});

describe("the book fetch as part of the api", () => {
  it("is offered by the started api and refuses a mirror on a private address", async () => {
    vi.stubEnv("GUTENBERG_MIRROR_URL", "https://127.0.0.1:9");
    vi.resetModules();
    const { AppModule } = await import("../src/app.module.js");
    const { BookFetchService } = await import("../src/summaries/use-cases/book-fetch.service.js");
    const { ContentUnavailableError } = await import("../src/summaries/core/book-fetch-errors.js");
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const service = module.get(BookFetchService);
    await expect(service.fetch(1342)).rejects.toBeInstanceOf(ContentUnavailableError);
    await module.close();
  });
});

describe("redirects", () => {
  it.each([301, 302, 303, 307, 308])("follows a redirect with status %i", async (code) => {
    const bench = await startBench();
    bench.mirror.serve(TEXT_PATH, redirect("/moved.txt", code));
    bench.mirror.serve("/moved.txt", file("moved text"));
    const answer = await bench.fetch();
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("moved text");
  });

  it("reads a relative target against the current address", async () => {
    const bench = await startBench();
    bench.mirror.serve(TEXT_PATH, redirect("other.txt"));
    bench.mirror.serve("/cache/epub/1342/other.txt", file("neighbour"));
    const answer = await bench.fetch();
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("neighbour");
  });

  it.each([
    ["a missing", undefined],
    ["an empty", ""],
    ["an unreadable", "https://["],
  ])("gives content-unavailable for %s target", async (_kind, location) => {
    const { bench, answer } = await fetchWithText(redirect(location));
    bench.expectFailure(answer, "content-unavailable");
  });
});

describe("redirects with another mirror set", () => {
  const settings = { GUTENBERG_MIRROR_URL: "https://mirror.example.org/pg" };

  it("follows a redirect within that mirror", async () => {
    const bench = await startBench(settings);
    bench.mirror.serve(TEXT_PATH, redirect("https://mirror.example.org/moved.txt"));
    bench.mirror.serve("/moved.txt", file("moved text"));
    const answer = await bench.fetch();
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("moved text");
  });

  it("does not follow a redirect to the default mirror", async () => {
    const target = redirect("https://gutenberg.pglaf.org/moved.txt");
    const { bench, answer } = await fetchWithText(target, settings);
    bench.expectFailure(answer, "content-unavailable");
    expect(bench.sentUrls).toEqual([
      "https://mirror.example.org/pg/cache/epub/1342/pg1342.rdf",
      "https://mirror.example.org/pg/cache/epub/1342/pg1342.txt",
    ]);
  });
});

describe("the redirect limit for each file", () => {
  /** Starts the book fetch with each file redirected the given number of times. */
  async function fetchRedirected(detailsTimes: number, textTimes: number) {
    const bench = await startBench();
    const details = redirectedTimes(detailsTimes, savedFile("pg1342.rdf"), DETAILS_PATH);
    bench.mirror.serve(DETAILS_PATH, details);
    bench.mirror.serve(TEXT_PATH, redirectedTimes(textTimes, savedFile("pg1342.txt")));
    return { bench, answer: await bench.fetch() };
  }

  it("counts the redirects of each file apart", async () => {
    const { answer } = await fetchRedirected(3, 3);
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe(savedFile("pg1342.txt").toString("utf-8"));
  });

  it("stops at a sixth redirect of the details file", async () => {
    const { bench, answer } = await fetchRedirected(6, 0);
    bench.expectFailure(answer, "content-unavailable");
    expect(bench.mirror.requests).toHaveLength(6);
  });
});

describe("the name lookup", () => {
  it("gives every address the operating system knows for the host", async () => {
    const known = resolved("93.184.216.34", "10.0.0.1");
    /** Like the real lookup, gives only the first address unless all are asked for. */
    const lookup = (_host: string, options?: { all?: boolean }) =>
      Promise.resolve(options?.all === true ? known : known[0]);
    vi.spyOn(dns.promises, "lookup").mockImplementation(lookup as never);
    await expect(new DnsHostResolver().resolve("gutenberg.pglaf.org")).resolves.toEqual(known);
  });
});

describe("public addresses", () => {
  it.each([
    "0.0.0.1",
    "10.0.0.1",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "172.31.255.255",
    "192.0.0.1",
    "192.0.2.1",
    "192.88.99.1",
    "192.168.1.1",
    "198.18.0.1",
    "198.51.100.1",
    "203.0.113.1",
    "224.0.0.1",
    "240.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "0:0:0:0:0:0:0:1",
    "fc00::1",
    "fd00::1",
    "fe80::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:8.8.8.8",
    "64:ff9b::808:808",
    "2001::1",
    "2001:db8::1",
    "2002::1",
    "3fff::1",
  ])("treats %s as not public", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each([
    "1.0.0.0",
    "9.255.255.255",
    "11.0.0.0",
    "100.63.255.255",
    "100.128.0.0",
    "126.255.255.255",
    "128.0.0.0",
    "169.253.255.255",
    "169.255.0.0",
    "172.15.255.255",
    "172.32.0.0",
    "192.0.1.1",
    "192.0.3.1",
    "192.88.98.1",
    "192.88.100.1",
    "192.167.255.255",
    "192.169.0.0",
    "198.17.255.255",
    "198.20.0.0",
    "198.51.99.1",
    "198.51.101.1",
    "203.0.112.1",
    "203.0.114.1",
    "223.255.255.255",
    "2001:200::1",
    "2001:db9::1",
    "2003::1",
    "2606:4700::1111",
    "3fff:1000::1",
  ])("treats %s as public", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each(["", "localhost", "999.1.1.1", "127.1"])("treats %j as not public", (text) => {
    expect(isPublicAddress(text)).toBe(false);
  });

  it("refuses a name that has no address", async () => {
    const bench = await startBench();
    bench.standsFor("gutenberg.pglaf.org");
    const answer = await bench.fetch();
    bench.expectFailure(answer, "content-unavailable");
    expect(bench.sentUrls).toEqual([]);
  });
});

describe("the https client", () => {
  /** Starts a stand-in mirror that is stopped after the test. */
  async function startMirror(): Promise<StandInMirror> {
    const mirror = await StandInMirror.start();
    mirrors.push(mirror);
    return mirror;
  }

  /** Sends one request to a stand-in mirror under a name that no lookup knows. */
  async function getFromMirror(
    mirror: StandInMirror,
    addresses: string[],
  ): Promise<number | undefined> {
    const client = new NodeHttpsClient(mirror.certificate);
    const response = await client.get({
      url: new URL(`https://mirror.invalid:${String(mirror.port)}${TEXT_PATH}`),
      addresses: resolved(...addresses),
      headers: {},
      signal: new AbortController().signal,
    });
    response.resume();
    await new Promise((resolve) => response.on("end", resolve));
    return response.statusCode;
  }

  it("connects only to the given addresses and uses no proxy", async () => {
    vi.stubEnv("HTTPS_PROXY", "http://127.0.0.1:1");
    const mirror = await startMirror();
    await expect(getFromMirror(mirror, ["127.0.0.1"])).resolves.toBe(200);
  });

  it("moves on to the next address when the first does not answer", async () => {
    const mirror = await startMirror();
    // Nothing listens on the first address.
    await expect(getFromMirror(mirror, ["127.0.0.2", "127.0.0.1"])).resolves.toBe(200);
  });

  it("opens a new connection for each request", async () => {
    const mirror = await startMirror();
    await getFromMirror(mirror, ["127.0.0.1"]);
    await getFromMirror(mirror, ["127.0.0.1"]);
    expect(mirror.connections).toBe(2);
  });

  it("opens one connection for each of the two files of a book", async () => {
    const bench = await startBench();
    const answer = await bench.fetch();
    expect(answer.error).toBeUndefined();
    expect(bench.mirror.connections).toBe(2);
  });
});

describe("packed and chunked answers", () => {
  it.each(["gzip", "x-gzip"])("unpacks a text labelled %s", async (label) => {
    const { answer } = await fetchWithText(gzipped("packed text", label));
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("packed text");
  });

  it("reads a text labelled identity", async () => {
    const { answer } = await fetchWithText(file("as it is", { "content-encoding": "identity" }));
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("as it is");
  });

  it("counts the size of a packed text after unpacking it", async () => {
    const { bench, answer } = await fetchWithText(gzipped("a".repeat(102_401)), {
      GUTENBERG_MAX_BOOK_BYTES: "102400",
    });
    bench.expectFailure(answer, "book-too-large");
  });

  it.each(["chunked", "Chunked"])("reads a text sent as %s", async (label) => {
    const { answer } = await fetchWithText(chunked("in chunks", { "transfer-encoding": label }));
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe("in chunks");
  });

  it.each<[string, Answer]>([
    ["is cut short while packed", file(halfAPackedText(), { "content-encoding": "gzip" })],
    ["is packed with br", file("abc", { "content-encoding": "br" })],
    ["is packed twice", chunked("abc", { "content-encoding": ["gzip", "gzip"] })],
    [
      "has transfer encoding gzip, chunked",
      chunked("abc", { "transfer-encoding": "gzip, chunked" }),
    ],
    [
      "has two transfer encoding headers",
      chunked("abc", { "transfer-encoding": ["gzip", "chunked"] }),
    ],
    [
      "has transfer encoding chunked, gzip",
      raw("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked, gzip\r\nConnection: close\r\n\r\nabc"),
    ],
    ["does not say where it ends", raw("HTTP/1.1 200 OK\r\nConnection: close\r\n\r\nTitle")],
  ])("refuses a text that %s", async (_why, textAnswer) => {
    const { bench, answer } = await fetchWithText(textAnswer);
    bench.expectFailure(answer, "content-unavailable");
  });
});

/** Reads a details file for book 1342. */
function read(xml: string | Buffer) {
  return readDetailsFile(Buffer.from(xml), 1342);
}

describe("the details file", () => {
  it("is refused when it is not UTF-8", () => {
    const [before, after] = detailsFile({ title: "|" }).split("|");
    const bytes = Buffer.concat([
      Buffer.from(before ?? ""),
      Buffer.from([0xff, 0xfe]),
      Buffer.from(after ?? ""),
    ]);
    expect(read(bytes)).toBeNull();
  });

  it.each([
    ["is not well formed", detailsFile().replace("</pgterms:ebook>", "")],
    [
      "uses an entity of its own",
      detailsFile({ title: "&t;" }).replace(
        "<rdf:RDF",
        '<!DOCTYPE rdf:RDF [<!ENTITY t "Pride">]>\n<rdf:RDF',
      ),
    ],
    ["describes two books", detailsFile({ extra: '<pgterms:ebook rdf:about="ebooks/1342"/>' })],
  ])("is refused when it %s", (_why, xml) => {
    expect(read(xml)).toBeNull();
  });

  it("keeps the title and rights exactly as written", () => {
    const rights = "Public domain in the USA. And more.";
    expect(read(detailsFile({ title: "  Spaced  ", rights }))).toMatchObject({
      title: "  Spaced  ",
      rights: [rights],
    });
  });

  it("does not accept rights that only contain the public-domain sentence", async () => {
    const bench = await startBench();
    const rights = "Public domain in the USA. And more.";
    bench.mirror.serve(DETAILS_PATH, file(detailsFile({ rights })));
    bench.expectFailure(await bench.fetch(), "book-not-found");
  });

  it("finds an author given by reference", () => {
    const xml = detailsFile({
      creators: creatorReference("2009/agents/68"),
      extra:
        '<pgterms:agent rdf:about="2009/agents/68">' +
        "<pgterms:name>Austen, Jane</pgterms:name></pgterms:agent>",
    });
    expect(read(xml)?.author).toBe("Austen, Jane");
  });

  /** A details file with elements inside one another down to the given depth. */
  function nested(depth: number): string {
    // The outermost element of the file is the first level.
    const inside = depth - 1;
    return detailsFile({ extra: "<x>".repeat(inside) + "</x>".repeat(inside) });
  }

  it("is read with an element 64 deep", () => {
    expect(read(nested(64))?.title).toBe("Pride and Prejudice");
  });

  it("is refused with an element 65 deep", () => {
    expect(read(nested(65))).toBeNull();
  });

  it("is refused at once when 100,000 elements are left open", () => {
    expect(read(detailsFile({ extra: "<x>".repeat(100_000) }))).toBeNull();
  }, 2000);
});

describe("the author line's limit", () => {
  /** Details with 99 authors of 98 characters and one more of the given length. */
  function manyAuthors(lastLength: number): string {
    const others = Array.from({ length: 99 }, (_unused, index) =>
      creator("n".repeat(98), `2009/agents/${String(index)}`),
    );
    return detailsFile({ creators: others.join("") + creator("n".repeat(lastLength)) });
  }

  it.each([
    ["many authors", manyAuthors(100)],
    ["one name pointed to many times", repeatedAuthorDetailsFile(3332, 3)],
    ["rare characters, each counted as two", detailsFile({ creators: creator("😀".repeat(5000)) })],
  ])("reads 10,000 characters made of %s", (_kind, xml) => {
    expect(read(xml)?.author).toHaveLength(10_000);
  });

  it.each([
    ["many authors", manyAuthors(101)],
    ["one name pointed to many times", repeatedAuthorDetailsFile(1427, 7)],
    ["rare characters", detailsFile({ creators: creator(`${"😀".repeat(5000)}a`) })],
  ])("refuses 10,001 characters made of %s", (_kind, xml) => {
    expect(read(xml)).toBeNull();
  });

  it("gives an empty author for many pointers to an empty name", () => {
    expect(read(repeatedAuthorDetailsFile(0, 14_000))?.author).toBe("");
  });
});

describe("settings as text", () => {
  it.each(["0x19000", "2e5", " 200000"])("refuses the size limit %j", (value) => {
    expect(settingsSchema.safeParse({ GUTENBERG_MAX_BOOK_BYTES: value }).success).toBe(false);
  });

  it.each(["https:mirror.example.org", " https://mirror.example.org"])(
    "refuses the mirror %j",
    (value) => {
      expect(settingsSchema.safeParse({ GUTENBERG_MIRROR_URL: value }).success).toBe(false);
    },
  );

  it("removes a final slash from the mirror", () => {
    const settings = settingsSchema.parse({
      GUTENBERG_MIRROR_URL: "https://mirror.example.org/pg/",
    });
    expect(settings).toMatchObject({ GUTENBERG_MIRROR_URL: "https://mirror.example.org/pg" });
  });

  it("uses the stated values when nothing is set", () => {
    expect(settingsSchema.parse({})).toMatchObject({
      GUTENBERG_MIRROR_URL: "https://gutenberg.pglaf.org",
      GUTENBERG_MAX_BOOK_BYTES: 4_194_304,
      GUTENBERG_REQUEST_TIMEOUT_SECONDS: 30,
    });
  });
});

describe("the failure log", () => {
  it("writes one warning with the book, the file and the reason", async () => {
    const { bench } = await fetchWithText((_request, response) => {
      response.writeHead(500, { "content-length": 11 });
      response.end("Netherfield");
    });
    expect(bench.warnings).toHaveLength(1);
    const line = JSON.stringify(bench.warnings[0]);
    expect(line).toMatch(/1342/);
    expect(line).toMatch(/text/);
    expect(line).toMatch(/status 500/);
    expect(line).not.toMatch(/Netherfield/);
  });

  it("writes one warning for a details file that cannot be used", async () => {
    const bench = await startBench();
    bench.mirror.serve(DETAILS_PATH, file("Netherfield"));
    await bench.fetch();
    expect(bench.warnings).toHaveLength(1);
    const line = JSON.stringify(bench.warnings[0]);
    expect(line).toMatch(/1342/);
    expect(line).toMatch(/details/);
    expect(line).toMatch(/unusable details file/);
    expect(line).not.toMatch(/Netherfield/);
  });
});

describe("the time limit", () => {
  /** Runs the clock and says whether the fetch was still running just before the limit. */
  async function runFor(bench: FetchBench, milliseconds: number, isWaiting: () => boolean) {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const running = bench.begin();
    await waitUntil(() => running.settled || isWaiting());
    await vi.advanceTimersByTimeAsync(milliseconds - 1);
    await settle();
    const stillRunning = !running.settled;
    await vi.advanceTimersByTimeAsync(1);
    return { stillRunning, answer: await running.answer };
  }

  it("is 30 seconds when not set", async () => {
    const bench = await startBench();
    bench.mirror.serve(DETAILS_PATH, silent());
    const result = await runFor(bench, 30_000, () => bench.mirror.requests.length === 1);
    expect(result.stillRunning).toBe(true);
    bench.expectFailure(result.answer, "content-unavailable");
  });

  it("is not started again by a redirect", async () => {
    const bench = await startBench({ GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" });
    const first = held(redirect("/moved.txt"));
    bench.mirror.serve(TEXT_PATH, first.answer);
    bench.mirror.serve("/moved.txt", silent());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const running = bench.begin();
    await waitUntil(() => running.settled || first.isWaiting());
    await vi.advanceTimersByTimeAsync(3000);
    first.release();
    await waitUntil(() => running.settled || bench.mirror.requests.length === 3);
    await vi.advanceTimersByTimeAsync(1999);
    await settle();
    expect(running.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await waitUntil(() => running.settled);
    bench.expectFailure(await running.answer, "content-unavailable");
  });

  it("is counted apart for each of the two files", async () => {
    const bench = await startBench({ GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" });
    const details = held(file(savedFile("pg1342.rdf")));
    const text = held(file(savedFile("pg1342.txt")));
    bench.mirror.serve(DETAILS_PATH, details.answer);
    bench.mirror.serve(TEXT_PATH, text.answer);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const running = bench.begin();
    for (const slow of [details, text]) {
      await waitUntil(() => running.settled || slow.isWaiting());
      await vi.advanceTimersByTimeAsync(3000);
      slow.release();
    }
    const answer = await running.answer;
    expect(answer.error).toBeUndefined();
    expect(answer.book?.text).toBe(savedFile("pg1342.txt").toString("utf-8"));
  });

  it("ends a fetch whose name lookup never ends", async () => {
    const bench = await startBench({ GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" });
    let lookups = 0;
    bench.hosts.set("gutenberg.pglaf.org", () => {
      lookups += 1;
      return new Promise(() => undefined);
    });
    const result = await runFor(bench, 5000, () => lookups === 1);
    expect(result.stillRunning).toBe(true);
    bench.expectFailure(result.answer, "content-unavailable");
  });

  it("sends no request when the name lookup ends after the limit", async () => {
    const bench = await startBench({ GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" });
    let finishLookup: (() => void) | undefined;
    bench.hosts.set(
      "gutenberg.pglaf.org",
      () =>
        new Promise((resolve) => {
          finishLookup = () => {
            resolve(resolved("93.184.216.34"));
          };
        }),
    );
    const result = await runFor(bench, 5000, () => finishLookup !== undefined);
    finishLookup?.();
    await settle();
    bench.expectFailure(result.answer, "content-unavailable");
    expect(bench.sentUrls).toEqual([]);
  });

  it("ends a fetch that is answered with a protocol upgrade", async () => {
    const bench = await startBench({ GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" });
    const upgrade =
      "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n";
    bench.mirror.serve(DETAILS_PATH, raw(upgrade, true));
    const result = await runFor(bench, 5000, () => bench.mirror.requests.length === 1);
    expect(result.stillRunning).toBe(true);
    bench.expectFailure(result.answer, "content-unavailable");
  });
});
