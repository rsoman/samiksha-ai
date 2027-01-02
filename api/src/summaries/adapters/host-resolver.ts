import { Injectable } from "@nestjs/common";
import { NotImplementedError } from "../core/not-implemented.js";

/** One network address a host name stands for. */
export interface ResolvedAddress {
  readonly address: string;
  readonly family: number;
}

/** Turns a host name into the network addresses it stands for. */
export abstract class HostResolver {
  /** Gives every address of the host. */
  abstract resolve(host: string): Promise<readonly ResolvedAddress[]>;
}

/** Looks names up the way the operating system does. */
@Injectable()
export class DnsHostResolver extends HostResolver {
  /** Not built yet. */
  resolve(host: string): Promise<readonly ResolvedAddress[]> {
    return Promise.reject(new NotImplementedError(`resolve ${host}`));
  }
}
