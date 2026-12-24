import { Resolver } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
// A dashboard selection must remain public at connection time, even after a DNS change.
const reserved = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3]
] as const)
  reserved.addSubnet(network, bits);
reserved.addSubnet("2001::", 23, "ipv6");
reserved.addSubnet("2001:db8::", 32, "ipv6");
reserved.addSubnet("2002::", 16, "ipv6");
reserved.addSubnet("3fff::", 20, "ipv6");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");

export function publicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !reserved.check(address);
  return family === 6 && globalV6.check(address, "ipv6") && !reserved.check(address, "ipv6");
}

export async function resolveChecked(host: string, allowed: (address: string) => boolean) {
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  const resolve = async (query: Promise<string[]>) =>
    query.catch((error: unknown) => {
      if ((error as NodeJS.ErrnoException)?.code === "ENODATA") return [];
      throw error;
    });
  const addresses = (
    await Promise.all([resolve(resolver.resolve4(host)), resolve(resolver.resolve6(host))])
  ).flat();
  if (!addresses.length || !addresses.every(allowed))
    throw new Error("Provider address unavailable.");
  return addresses[0]!;
}
