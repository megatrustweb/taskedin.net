import { publicAddress, resolveChecked } from "@taskedin/database/public-address";
export { publicAddress };

import { BlockList, isIP } from "node:net";
import type { SMTPTransportOptions } from "nodemailer";

const captureHosts = new Set(["127.0.0.1", "localhost", "::1", "mailpit"]);
const hostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function smtpEndpoints(raw: string, environment: string) {
  const choices: { host: string; capture: boolean }[] = [];
  for (const host of new Set(raw.split(",").map((value) => value.trim().toLowerCase()))) {
    const capture = captureHosts.has(host);
    if (capture ? environment === "production" : host.length > 253 || !hostname.test(host))
      continue;
    choices.push({ host, capture });
  }
  return choices;
}

const privateNetwork = new BlockList();
privateNetwork.addSubnet("10.0.0.0", 8);
privateNetwork.addSubnet("172.16.0.0", 12);
privateNetwork.addSubnet("192.168.0.0", 16);
privateNetwork.addSubnet("fc00::", 7, "ipv6");
function captureAddress(address: string) {
  return privateNetwork.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
}

export async function pinSmtpHost(options: SMTPTransportOptions): Promise<SMTPTransportOptions> {
  const { host } = options;
  if (!host) throw new Error("SMTP host unavailable.");
  if (options.ignoreTLS && captureHosts.has(host)) {
    const local =
      host === "mailpit"
        ? await resolveChecked(host, captureAddress)
        : host === "localhost"
          ? "127.0.0.1"
          : host;
    return { ...options, host: local };
  }
  return {
    ...options,
    host: await resolveChecked(host, publicAddress),
    servername: host,
    tls: { servername: host, minVersion: "TLSv1.2", rejectUnauthorized: true }
  };
}
