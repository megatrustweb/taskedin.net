import console from "node:console";
import process from "node:process";
import { URL } from "node:url";

// Only a trusted builder supplies this value. DNS and egress restrictions belong to the host.
export function validMediaBuildTarget(value) {
  if (value === undefined || value === "") return true;
  if (typeof value !== "string" || value.length > 2048) return false;

  const url = URL.parse(value);
  if (!url || url.protocol !== "https:" || url.port) return false;
  const { hostname, origin, pathname } = url;
  // Compare with a canonical base to reject credentials, queries and normalized dot segments.
  if (value !== origin && value !== origin + pathname) return false;
  if (!/^\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]*$/u.test(pathname)) return false;

  const labels = hostname.split(".");
  const suffix = labels.at(-1);
  if (hostname.length > 253 || labels.length < 2 || !/^[a-z]{2,63}$/u.test(suffix)) return false;
  if (["localhost", "local", "internal"].includes(suffix)) return false;
  return labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(label));
}

if (import.meta.main && !validMediaBuildTarget(process.env.MEDIA_PROXY_TARGET)) {
  console.error(
    "MEDIA_PROXY_TARGET must be empty or a public HTTPS media base without credentials, query or fragment."
  );
  process.exitCode = 1;
}
