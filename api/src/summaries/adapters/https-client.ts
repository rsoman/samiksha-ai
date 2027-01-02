import type { IncomingMessage, OutgoingHttpHeaders } from "node:http";
import { request as httpsRequest } from "node:https";
import type { LookupFunction } from "node:net";
import type { ResolvedAddress } from "./host-resolver.js";

/** One request: where to ask, which addresses may be connected to, and what to send. */
export interface HttpsRequest {
  readonly url: URL;
  readonly addresses: readonly ResolvedAddress[];
  readonly headers: OutgoingHttpHeaders;
  readonly signal: AbortSignal;
}

/** Sends one GET request to the given addresses. */
export abstract class HttpsClient {
  /** Gives the answer as soon as its headers have arrived. */
  abstract get(request: HttpsRequest): Promise<IncomingMessage>;
}

/** Answers a connection's name lookup with the given addresses only. */
function lookupOnly(addresses: readonly ResolvedAddress[]): LookupFunction {
  return (_host, options, callback) => {
    if (options.all) {
      callback(null, [...addresses]);
    } else {
      callback(null, addresses[0]?.address ?? "", addresses[0]?.family);
    }
  };
}

/** The real client, on Node's own https. */
export class NodeHttpsClient extends HttpsClient {
  /** Takes an extra certificate authority to trust, if any. */
  constructor(readonly certificateAuthority?: string) {
    super();
  }

  /** Sends one request on a new connection, to one of the given addresses and no other. */
  get({ url, addresses, headers, signal }: HttpsRequest): Promise<IncomingMessage> {
    return new Promise((resolve, reject) => {
      const request = httpsRequest({
        host: url.hostname.replace(/^\[|\]$/g, ""),
        port: url.port || 443,
        path: url.pathname + url.search,
        headers,
        signal,
        lookup: lookupOnly(addresses),
        // A new connection each time, which no proxy setting can redirect.
        agent: false,
        rejectUnauthorized: true,
        ...(this.certificateAuthority === undefined ? {} : { ca: this.certificateAuthority }),
      });
      request.on("response", resolve);
      request.on("error", reject);
      request.end();
    });
  }
}
