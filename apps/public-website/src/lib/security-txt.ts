const SECURITY_POLICY_LIFETIME_MS = 180 * 24 * 60 * 60 * 1_000;
const MAX_CONTACT_LENGTH = 512;

interface SecurityEnvironment {
  [key: string]: string | undefined;
  PUBLIC_SITE_URL?: string;
  SECURITY_CONTACT?: string;
}

function hasEncodedLineBreak(value: string) {
  return /%(?:0a|0d)/i.test(value);
}

function validateContact(value: string | undefined) {
  const contact = value?.trim();
  if (
    !contact ||
    contact.length > MAX_CONTACT_LENGTH ||
    /[\r\n]/.test(contact) ||
    hasEncodedLineBreak(contact)
  ) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(contact);
  } catch {
    return null;
  }

  if (url.protocol === "mailto:") {
    if (url.search || url.hash || !/^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(url.pathname)) {
      return null;
    }
    return contact;
  }

  if (url.protocol !== "https:" || url.username || url.password || url.hash || !url.hostname) {
    return null;
  }
  return url.href;
}

function validatePublicOrigin(value: string | undefined) {
  if (!value || /[\r\n]/.test(value) || hasEncodedLineBreak(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  ) {
    return null;
  }
  return url.origin;
}

export function buildSecurityTxt(environment: SecurityEnvironment, now = new Date()) {
  const contact = validateContact(environment.SECURITY_CONTACT);
  const publicOrigin = validatePublicOrigin(environment.PUBLIC_SITE_URL);
  if (!contact || !publicOrigin || Number.isNaN(now.valueOf())) return null;

  const expires = new Date(now.valueOf() + SECURITY_POLICY_LIFETIME_MS).toISOString();
  return [
    `Contact: ${contact}`,
    `Expires: ${expires}`,
    `Canonical: ${publicOrigin}/.well-known/security.txt`,
    "Preferred-Languages: ar, en",
    ""
  ].join("\n");
}
