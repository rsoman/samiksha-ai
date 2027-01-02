import type { IncomingMessage, OutgoingHttpHeaders } from "node:http";
import { NotImplementedError } from "../core/not-implemented.js";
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

/** The real client, on Node's own https. */
export class NodeHttpsClient extends HttpsClient {
  /** Takes an extra certificate authority to trust, if any. */
  constructor(readonly certificateAuthority?: string) {
    super();
  }

  /** Not built yet. */
  get(request: HttpsRequest): Promise<IncomingMessage> {
    return Promise.reject(new NotImplementedError(`get ${request.url.href}`));
  }
}
