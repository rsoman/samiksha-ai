import { NotImplementedError } from "../core/not-implemented.js";

/** Says whether a network address is on the public internet. Not built yet. */
export function isPublicAddress(address: string): boolean {
  throw new NotImplementedError(`isPublicAddress ${address}`);
}
