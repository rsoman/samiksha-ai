import { readFileSync } from "node:fs";
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from "node:http";
import { createServer, type Server } from "node:https";
import type { AddressInfo, Socket } from "node:net";
import { gzipSync } from "node:zlib";
import { generate } from "selfsigned";

/** Answers one request that reached the stand-in mirror. */
export type Answer = (request: IncomingMessage, response: ServerResponse) => void;

/** One request as the stand-in mirror saw it. */
export interface SeenRequest {
  readonly path: string;
  readonly headers: IncomingHttpHeaders;
}

/** What happened to an answer that never ends. */
export interface EndlessRecord {
  bytesSent: number;
  closedByClient: boolean;
}

export const DETAILS_PATH = "/cache/epub/1342/pg1342.rdf";
export const TEXT_PATH = "/cache/epub/1342/pg1342.txt";

/** The host names the stand-in certificate is valid for. */
const NAMES = [
  "gutenberg.pglaf.org",
  "mirror.example.org",
  "mirror.invalid",
  "example.com",
  "www.gutenberg.org",
];

/** Reads one of the saved Gutenberg files. */
export function savedFile(name: string): Buffer {
  return readFileSync(new URL(`../fixtures/${name}`, import.meta.url));
}

/** Serves the given content with its length. */
export function file(content: string | Buffer, headers: Record<string, string> = {}): Answer {
  return (_request, response) => {
    response.writeHead(200, { ...headers, "content-length": Buffer.byteLength(content) });
    response.end(content);
  };
}

/** Serves the content packed with gzip, labelled with the given name. */
export function gzipped(content: string, label = "gzip"): Answer {
  return file(gzipSync(content), { "content-encoding": label });
}

/** Serves the content in chunks, with the headers exactly as given and no length. */
export function chunked(content: string, headers: Record<string, string | string[]> = {}): Answer {
  return (_request, response) => {
    const allHeaders = { "transfer-encoding": "chunked", ...headers };
    for (const [name, value] of Object.entries(allHeaders)) {
      response.setHeader(name, value);
    }
    response.write(content);
    response.end();
  };
}

/** Answers with a status and no content. */
export function status(code: number): Answer {
  return (_request, response) => {
    response.writeHead(code, code === 204 ? {} : { "content-length": 0 });
    response.end();
  };
}

/** Sends the caller to another address, or to none when no address is given. */
export function redirect(location: string | undefined, code = 302): Answer {
  return (_request, response) => {
    const headers = { "content-length": 0, ...(location === undefined ? {} : { location }) };
    response.writeHead(code, headers);
    response.end();
  };
}

/** Redirects a file the given number of times within the mirror, then serves the content. */
export function redirectedTimes(times: number, content: string | Buffer, path = TEXT_PATH): Answer {
  let seen = 0;
  return (request, response) => {
    seen += 1;
    const answer = seen <= times ? redirect(`${path}?hop=${String(seen)}`) : file(content);
    answer(request, response);
  };
}

/** An answer that is held back until the test lets it go. */
export interface HeldAnswer {
  readonly answer: Answer;
  readonly isWaiting: () => boolean;
  readonly release: () => void;
}

/** Holds a request back, then answers it as given when the test says so. */
export function held(answer: Answer): HeldAnswer {
  let send: (() => void) | undefined;
  return {
    answer: (request, response) => {
      send = () => {
        answer(request, response);
      };
    },
    isWaiting: () => send !== undefined,
    release: () => send?.(),
  };
}

/** Writes raw text straight onto the connection, and closes it unless told not to. */
export function raw(text: string, keepOpen = false): Answer {
  return (_request, response) => {
    const socket = response.socket;
    if (keepOpen) {
      socket?.write(text);
    } else {
      socket?.end(text);
    }
  };
}

/** Promises a whole file, sends half of it and drops the connection. */
export function cutHalfway(content: Buffer): Answer {
  return (_request, response) => {
    response.writeHead(200, { "content-length": content.length });
    response.write(content.subarray(0, content.length / 2), () => response.socket?.destroy());
  };
}

/** Never answers. */
export function silent(): Answer {
  return () => undefined;
}

/** Sends the same block again and again until the caller closes the connection. */
export function endless(record: EndlessRecord): Answer {
  const block = Buffer.alloc(16_384, "a");
  const stopAt = 64 * 1_048_576;
  return (_request, response) => {
    response.on("close", () => {
      record.closedByClient = !response.writableFinished;
    });
    response.writeHead(200);
    /** Writes until the connection is full, then waits for room. */
    const send = (): void => {
      while (!response.destroyed && record.bytesSent < stopAt) {
        record.bytesSent += block.length;
        if (!response.write(block)) {
          response.once("drain", send);
          return;
        }
      }
      response.end();
    };
    send();
  };
}

/** A local https server that plays the Gutenberg mirror and records what it is asked. */
export class StandInMirror {
  readonly requests: SeenRequest[] = [];
  connections = 0;
  private readonly answers = new Map<string, Answer>();
  private readonly sockets = new Set<Socket>();

  /** Takes a server and the certificate it shows, and starts recording what reaches it. */
  private constructor(
    private readonly server: Server,
    readonly certificate: string,
  ) {
    server.keepAliveTimeout = 60_000;
    server.on("secureConnection", (socket: Socket) => {
      this.connections += 1;
      this.sockets.add(socket);
    });
    server.on("request", (request: IncomingMessage, response: ServerResponse) => {
      const path = request.url ?? "";
      this.requests.push({ path, headers: request.headers });
      // A mirror set with the path /pg serves the same files under it.
      const plainPath = path.replace(/^\/pg(?=\/)/, "").split("?")[0] ?? "";
      (this.answers.get(plainPath) ?? status(404))(request, response);
    });
  }

  /** Starts a mirror that serves the saved files of book 1342, with a certificate for the names. */
  static async start(names: readonly string[] = NAMES): Promise<StandInMirror> {
    const certificate = await generate([{ name: "commonName", value: names[0] ?? "" }], {
      keyType: "ec",
      algorithm: "sha256",
      extensions: [
        { name: "subjectAltName", altNames: names.map((value) => ({ type: 2, value })) },
      ],
    });
    const server = createServer({ key: certificate.private, cert: certificate.cert });
    const mirror = new StandInMirror(server, certificate.cert);
    mirror.serve(DETAILS_PATH, file(savedFile("pg1342.rdf")));
    mirror.serve(TEXT_PATH, file(savedFile("pg1342.txt")));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return mirror;
  }

  /** The local port the mirror listens on. */
  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  /** Sets how requests for a path are answered. */
  serve(path: string, answer: Answer): void {
    this.answers.set(path, answer);
  }

  /** Drops every connection and stops listening. */
  async close(): Promise<void> {
    this.sockets.forEach((socket) => socket.destroy());
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }
}
