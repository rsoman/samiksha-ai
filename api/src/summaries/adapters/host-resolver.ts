import dns from "node:dns";
import { Injectable } from "@nestjs/common";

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
  /** Gives every address the operating system knows for the host. */
  resolve(host: string): Promise<readonly ResolvedAddress[]> {
    return dns.promises.lookup(host, { all: true });
  }
}
