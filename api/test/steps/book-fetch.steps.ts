import { After, Given, Then, When, type DataTable, type QuickPickleWorld } from "quickpickle";
import { expect, vi } from "vitest";
import {
  FetchBench,
  PUBLIC_ADDRESS,
  readSetting,
  resolved,
  settle,
  startWithSettings,
  waitUntil,
  type FetchAnswer,
  type FetchOptions,
  type FetchSettings,
  type RunningFetch,
} from "../helpers/book-fetch.js";
import {
  creator,
  detailsFile,
  paddedDetailsFile,
  repeatedAuthorDetailsFile,
  translator,
  type DetailsParts,
} from "../helpers/details-file.js";
import {
  DETAILS_PATH,
  TEXT_PATH,
  cutHalfway,
  endless,
  file,
  redirect,
  redirectedTimes,
  savedFile,
  silent,
  status,
  type Answer,
  type EndlessRecord,
} from "../helpers/stand-in-mirror.js";

/** What one scenario remembers about its book fetch. */
interface FetchWorld extends QuickPickleWorld {
  settings?: FetchSettings;
  options?: FetchOptions;
  prepare?: ((bench: FetchBench) => void)[];
  bench?: FetchBench;
  answer?: FetchAnswer;
  running?: RunningFetch;
  stillRunningBeforeLimit?: boolean;
  sendSomeText?: () => void;
  /** Says whether the fetch has reached the request that holds it up. */
  isHeldUp?: (bench: FetchBench) => boolean;
  endlessRecord?: EndlessRecord;
  limit?: number;
  startUp?: FetchSettings;
}

/** The start-up line of each setting, as the specification writes it. */
const START_UP_LINES: Readonly<Record<string, string>> = {
  GUTENBERG_MAX_BOOK_BYTES:
    "GUTENBERG_MAX_BOOK_BYTES: GUTENBERG_MAX_BOOK_BYTES must be a whole number " +
    "from 102400 to 20971520. Change it, or remove it to use 4194304.",
  GUTENBERG_REQUEST_TIMEOUT_SECONDS:
    "GUTENBERG_REQUEST_TIMEOUT_SECONDS: GUTENBERG_REQUEST_TIMEOUT_SECONDS must be a whole " +
    "number from 5 to 120. Change it, or remove it to use 30.",
  GUTENBERG_MIRROR_URL:
    "GUTENBERG_MIRROR_URL: GUTENBERG_MIRROR_URL must be an https address with no user name, " +
    "password, ? or #. Change it, or remove it to use https://gutenberg.pglaf.org.",
};

/** Keeps something to do to the stand-in mirror once it has started. */
function later(world: FetchWorld, change: (bench: FetchBench) => void): void {
  world.prepare = [...(world.prepare ?? []), change];
}

/** Sets how the mirror answers one path. */
function serve(world: FetchWorld, path: string, answer: Answer): void {
  later(world, (bench) => {
    bench.mirror.serve(path, answer);
  });
}

/** Serves a details file built from the given parts. */
function serveDetails(world: FetchWorld, parts: DetailsParts): void {
  serve(world, DETAILS_PATH, file(detailsFile(parts)));
}

/** Starts the book fetch with everything the scenario asked for. */
async function startBench(world: FetchWorld): Promise<FetchBench> {
  const bench = await FetchBench.start(world.settings, world.options);
  world.bench = bench;
  world.prepare?.forEach((change) => {
    change(bench);
  });
  return bench;
}

/** Returns the started book fetch, or fails the step. */
function benchOf(world: FetchWorld): FetchBench {
  if (world.bench === undefined) {
    throw new Error("The book fetch was not run: add the step that runs it first.");
  }
  return world.bench;
}

/** Returns what the fetch ended with, or fails the step. */
function answerOf(world: FetchWorld): FetchAnswer {
  if (world.answer === undefined) {
    throw new Error("The book fetch has not ended: add the step that runs it first.");
  }
  return world.answer;
}

/** Returns the fetched book, failing with the fetch's own error when there is none. */
function bookOf(world: FetchWorld) {
  const { book, error } = answerOf(world);
  if (book === undefined) {
    throw error;
  }
  return book;
}

/** The paths of every request the mirror saw. */
function seenPaths(world: FetchWorld): string[] {
  return benchOf(world).mirror.requests.map((request) => request.path);
}

/** Builds the details file a scenario names in words. */
function namedDetails(content: string): string {
  const padded = /^padded to (\d+) bytes$/.exec(content);
  const author = /^one with an author of (\d+) characters$/.exec(content);
  if (padded !== null) {
    return paddedDetailsFile(Number(padded[1]));
  }
  if (author !== null) {
    return detailsFile({ creators: creator("n".repeat(Number(author[1]))) });
  }
  if (content === "an HTML error page") {
    return "<!DOCTYPE html><html><body><h1>Something went wrong</h1></body></html>";
  }
  if (content === "that of book 84") {
    return detailsFile({ id: 84, title: "Frankenstein" });
  }
  const repeated = repeatedAuthorDetailsFile(500_000, 14_000);
  expect(Buffer.byteLength(repeated)).toBeLessThan(1_048_576);
  return repeated;
}

After(async (world: FetchWorld) => {
  vi.useRealTimers();
  await world.bench?.close();
  vi.unstubAllEnvs();
});

Given("the mirror setting is {string}", (world: FetchWorld, mirror: string) => {
  world.settings = { ...world.settings, GUTENBERG_MIRROR_URL: mirror };
});

Given("the size limit setting is {int}", (world: FetchWorld, bytes: number) => {
  world.settings = { ...world.settings, GUTENBERG_MAX_BOOK_BYTES: String(bytes) };
  world.limit = bytes;
});

Given("the size limit setting is not set", (world: FetchWorld) => {
  world.limit = 4_194_304;
});

Given(
  "the text file is the bytes EF BB BF followed by {string}",
  (world: FetchWorld, text: string) => {
    const bytes = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text)]);
    serve(world, TEXT_PATH, file(bytes));
  },
);

Given("the text file is {int} bytes long", (world: FetchWorld, bytes: number) => {
  serve(world, TEXT_PATH, file("a".repeat(bytes)));
});

Given("the text file never ends", (world: FetchWorld) => {
  world.endlessRecord = { bytesSent: 0, closedByClient: false };
  serve(world, TEXT_PATH, endless(world.endlessRecord));
});

Given("the details file never ends", (world: FetchWorld) => {
  world.limit = 1_048_576;
  world.endlessRecord = { bytesSent: 0, closedByClient: false };
  serve(world, DETAILS_PATH, endless(world.endlessRecord));
});

Given("the text request answers HTTP {int}", (world: FetchWorld, code: number) => {
  serve(world, TEXT_PATH, status(code));
});

Given("the details request answers HTTP {int}", (world: FetchWorld, code: number) => {
  serve(world, DETAILS_PATH, status(code));
});

Given("the details request is redirected once", (world: FetchWorld) => {
  serve(world, DETAILS_PATH, redirect("/moved.rdf"));
  serve(world, "/moved.rdf", file(savedFile("pg1342.rdf")));
});

Given("the details file names the author {string}", (world: FetchWorld, name: string) => {
  serveDetails(world, { creators: creator(name) });
});

Given(
  "the details file names the authors {string} and {string} and a translator",
  (world: FetchWorld, first: string, second: string) => {
    const creators =
      creator(first, "2009/agents/1") +
      translator("Moore, Samuel") +
      creator(second, "2009/agents/2");
    serveDetails(world, { creators });
  },
);

Given("the details file names no author", (world: FetchWorld) => {
  serveDetails(world, { creators: "" });
});

Given("the details file has no title", (world: FetchWorld) => {
  serveDetails(world, { title: null });
});

Given("the details file says it is copyrighted", (world: FetchWorld) => {
  serveDetails(world, { rights: "Copyrighted. Read the copyright notice inside this book." });
});

Given("the details file has no rights statement", (world: FetchWorld) => {
  serveDetails(world, { rights: null });
});

Given(
  /^the details file is (an HTML error page|that of book 84|padded to \d+ bytes|one .+)$/,
  (world: FetchWorld, content: string) => {
    serve(world, DETAILS_PATH, file(namedDetails(content)));
  },
);

Given("the mirror refuses the connection", (world: FetchWorld) => {
  // Nothing ever listens on port 1, so the connection is refused.
  world.options = { port: 1 };
});

Given("the mirror's certificate is not valid", (world: FetchWorld) => {
  world.options = { trusted: false };
});

Given("the mirror's certificate is for another host name", (world: FetchWorld) => {
  world.options = { certificateNames: ["example.com"] };
});

Given("the connection drops halfway through the text", (world: FetchWorld) => {
  serve(world, TEXT_PATH, cutHalfway(savedFile("pg1342.txt")));
});

Given(
  "the time limit setting is 5 seconds and the test controls the clock",
  (world: FetchWorld) => {
    world.settings = { ...world.settings, GUTENBERG_REQUEST_TIMEOUT_SECONDS: "5" };
  },
);

Given("the details request is never answered", (world: FetchWorld) => {
  world.isHeldUp = (bench) => bench.mirror.requests.length === 1;
  serve(world, DETAILS_PATH, silent());
});

Given("the text arrives a few bytes each second for 10 seconds", (world: FetchWorld) => {
  world.isHeldUp = () => world.sendSomeText !== undefined;
  serve(world, TEXT_PATH, (_request, response) => {
    response.writeHead(200, { "content-length": 30 });
    world.sendSomeText = () => {
      if (!response.destroyed) {
        response.write("abc");
      }
    };
  });
});

Given(
  "the text request is redirected {int} times within the mirror",
  (world: FetchWorld, times: number) => {
    serve(world, TEXT_PATH, redirectedTimes(times, savedFile("pg1342.txt")));
  },
);

Given("the text request is redirected to {string}", (world: FetchWorld, target: string) => {
  serve(world, TEXT_PATH, redirect(target));
});

Given("the mirror's host name stands for {string}", (world: FetchWorld, addresses: string) => {
  later(world, (bench) => {
    bench.standsFor("gutenberg.pglaf.org", ...addresses.split(" "));
  });
});

Given(
  "the mirror's host name stands for a public address at first and a private one afterwards",
  (world: FetchWorld) => {
    later(world, (bench) => {
      let lookups = 0;
      bench.hosts.set("gutenberg.pglaf.org", () => {
        lookups += 1;
        return Promise.resolve(resolved(lookups === 1 ? PUBLIC_ADDRESS : "127.0.0.1"));
      });
    });
  },
);

Given(
  "the text request is redirected once and the name then stands for {string}",
  (world: FetchWorld, address: string) => {
    later(world, (bench) => {
      const answer = redirect("/elsewhere.txt");
      bench.mirror.serve(TEXT_PATH, (request, response) => {
        bench.standsFor("gutenberg.pglaf.org", address);
        answer(request, response);
      });
    });
  },
);

Given("the text is over a size limit of {int} bytes", (world: FetchWorld, bytes: number) => {
  world.settings = { ...world.settings, GUTENBERG_MAX_BOOK_BYTES: String(bytes) };
  serve(world, TEXT_PATH, file("Netherfield".repeat(bytes)));
});

When("the book fetch is run for book {int}", async (world: FetchWorld, bookId: number) => {
  const bench = await startBench(world);
  world.answer = await bench.fetch(bookId);
});

When("the clock runs until 5 seconds have passed", async (world: FetchWorld) => {
  const bench = await startBench(world);
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const running = bench.begin();
  world.running = running;
  // The clock may only move once the slow request has started, or its own limit starts late.
  await waitUntil(() => running.settled || world.isHeldUp?.(bench) === true);
  for (const milliseconds of [1000, 1000, 1000, 1000, 999]) {
    await settle();
    world.sendSomeText?.();
    await settle();
    await vi.advanceTimersByTimeAsync(milliseconds);
  }
  await settle();
  world.stillRunningBeforeLimit = !running.settled;
  await vi.advanceTimersByTimeAsync(1);
});

Then("the fetch was still running just before 5 seconds", (world: FetchWorld) => {
  expect(world.stillRunningBeforeLimit).toBe(true);
});

Then("the fetch fails with {string}", async (world: FetchWorld, code: string) => {
  if (world.running !== undefined) {
    world.answer = await world.running.answer;
  }
  benchOf(world).expectFailure(answerOf(world), code);
});

Then(
  "the book has id {int}, title {string} and author {string}",
  (world: FetchWorld, id: number, title: string, author: string) => {
    expect(bookOf(world)).toMatchObject({ id, title, author });
  },
);

Then("the book page address is {string}", (world: FetchWorld, pageUrl: string) => {
  expect(bookOf(world).pageUrl).toBe(pageUrl);
});

Then("the book's text is the saved text file character for character", (world: FetchWorld) => {
  expect(bookOf(world).text).toBe(savedFile("pg1342.txt").toString("utf-8"));
});

Then(
  "the book's text is the mark U+FEFF followed by {string}",
  (world: FetchWorld, text: string) => {
    expect(bookOf(world).text).toBe(`\uFEFF${text}`);
  },
);

Then("the book's text is {int} characters long", (world: FetchWorld, length: number) => {
  expect(bookOf(world).text).toHaveLength(length);
});

Then("the author is {string}", (world: FetchWorld, author: string) => {
  expect(bookOf(world).author).toBe(author);
});

Then("the requests are, in order:", (world: FetchWorld, table: DataTable) => {
  expect(benchOf(world).sentUrls).toEqual(table.raw().map((row) => row[0]));
});

Then("one details request and one text request were made", (world: FetchWorld) => {
  expect(seenPaths(world)).toEqual([DETAILS_PATH, TEXT_PATH]);
});

Then(
  "the mirror saw {int} requests, each with the program name {string}",
  (world: FetchWorld, count: number, name: string) => {
    const names = benchOf(world).mirror.requests.map((request) => request.headers["user-agent"]);
    expect(names).toEqual(Array.from({ length: count }, () => name));
  },
);

Then("only one details request was made", (world: FetchWorld) => {
  expect(seenPaths(world)).toEqual([DETAILS_PATH]);
});

Then("the text file is never asked for", (world: FetchWorld) => {
  expect(seenPaths(world)).not.toContain(TEXT_PATH);
});

Then("the text file was asked for {int} times", (world: FetchWorld, times: number) => {
  // Every request after the details one is for the text, its redirects included.
  expect(seenPaths(world).filter((path) => path !== DETAILS_PATH)).toHaveLength(times);
});

Then("reading stopped soon after the limit", async (world: FetchWorld) => {
  await waitUntil(() => world.endlessRecord?.closedByClient === true);
  // The connection holds some bytes on the way, so the count allows room above the limit.
  expect(world.endlessRecord?.bytesSent).toBeLessThan((world.limit ?? 0) + 16 * 1_048_576);
});

Then("the fetch tried to reach the mirror", (world: FetchWorld) => {
  expect(benchOf(world).sentUrls).not.toEqual([]);
});

Then("no request reaches {string}", (world: FetchWorld, target: string) => {
  expect(benchOf(world).sentUrls).toHaveLength(2);
  expect(benchOf(world).sentUrls).not.toContain(new URL(target).href);
});

Then("no connection is made", (world: FetchWorld) => {
  expect(benchOf(world).sentUrls).toEqual([]);
  expect(benchOf(world).mirror.connections).toBe(0);
});

Then("only the public address was ever allowed for a connection", (world: FetchWorld) => {
  const allowed = benchOf(world).sent.flatMap((request) => request.addresses);
  expect(allowed).toEqual(resolved(PUBLIC_ADDRESS));
});

Then("the failure holds no address, network detail or book text", (world: FetchWorld) => {
  const error = answerOf(world).error as Error;
  const held = `${error.message} ${JSON.stringify(error)}`;
  // No web address, host name, network address, HTTP status or word of the book.
  expect(held).not.toMatch(
    /https?:|pglaf|www\.|gutenberg\.org|\d+\.\d+\.\d+|status \d|Netherfield/i,
  );
  expect(error.cause).toBeUndefined();
});

When("the api is started with these fetch settings:", (world: FetchWorld, table: DataTable) => {
  world.startUp = Object.fromEntries(table.raw()) as FetchSettings;
});

When(
  "the api is started with {word} set to {string}",
  (world: FetchWorld, name: string, value: string) => {
    world.startUp = { [name]: value };
  },
);

Then(
  "the api does not start and the message has the lines for:",
  async (world: FetchWorld, table: DataTable) => {
    const lines = table.raw().map((row) => START_UP_LINES[row[0] ?? ""]);
    const starting = startWithSettings(world.startUp ?? {}, () => "started");
    await expect(starting).rejects.toHaveProperty(
      "message",
      `Config validation error: ${lines.join("\n")}`,
    );
  },
);

Then(
  "the api starts and reads {word} as the number {int}",
  async (world: FetchWorld, name: string, value: number) => {
    const read = await readSetting(world.startUp ?? {}, name as keyof FetchSettings);
    expect(read).toBe(value);
  },
);
