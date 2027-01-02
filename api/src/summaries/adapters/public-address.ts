import { BlockList, isIP } from "node:net";

/** Builds a list of address ranges from texts such as "10.0.0.0/8". */
function rangeList(family: "ipv4" | "ipv6", ranges: readonly string[]): BlockList {
  const list = new BlockList();
  for (const range of ranges) {
    const [network = "", bits = ""] = range.split("/");
    list.addSubnet(network, Number(bits), family);
  }
  return list;
}

// IPv4 ranges that are private, local or set aside, so not on the public internet.
const RESERVED_IPV4 = rangeList("ipv4", [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4",
]);

// For IPv6 only this range is public. Loopback, local and translated addresses all lie outside it.
const PUBLIC_IPV6 = rangeList("ipv6", ["2000::/3"]);
const RESERVED_IPV6 = rangeList("ipv6", ["2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20"]);

/** Says whether a network address is on the public internet. */
export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !RESERVED_IPV4.check(address, "ipv4");
    case 6:
      return PUBLIC_IPV6.check(address, "ipv6") && !RESERVED_IPV6.check(address, "ipv6");
    default:
      return false;
  }
}
