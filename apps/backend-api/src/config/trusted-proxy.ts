export function parseTrustedProxyHops(value: string | undefined): false | number {
  if (value === undefined || value === "0") return false;
  if (value === "1") return 1;
  throw new Error('TRUST_PROXY_HOPS must be either "0" or "1".');
}
