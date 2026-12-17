import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const DEADLINE_MS = 10_000;
const POLL_INTERVAL_MS = 250;

function required(env, name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function trustedUrl(env, name, allowedHosts) {
  const url = new URL(required(env, name));
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(`${name} must be an HTTP(S) URL without credentials`);
  }
  if (!allowedHosts.has(url.hostname)) throw new Error(`${name} must use a trusted internal host`);
  return url;
}

async function request(
  fetchImpl,
  url,
  options = {},
  timeoutMs = DEADLINE_MS,
  timeoutSignal = AbortSignal.timeout
) {
  if (timeoutMs <= 0) throw new Error("Request deadline expired");
  const response = await fetchImpl(url, {
    ...options,
    headers: { "content-type": "application/json", connection: "close", ...options.headers },
    signal: timeoutSignal(timeoutMs)
  });
  const text = await response.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  return { response, body };
}

function endpoint(base, path) {
  return new URL(`${base.pathname.replace(/\/$/, "")}${path}`, base);
}

function recipientMatches(message, email) {
  const recipients = message.To ?? message.to ?? [];
  return recipients.some((entry) => {
    const address = typeof entry === "string" ? entry : (entry.Address ?? entry.address);
    return address?.toLowerCase() === email.toLowerCase();
  });
}

async function pollForMessage(fetchImpl, mailpitBase, email, after, sleep, now, timeoutSignal) {
  const deadline = now() + DEADLINE_MS;
  while (true) {
    const listRemaining = deadline - now();
    if (listRemaining <= 0) throw new Error("Capture polling deadline expired");
    const { response, body } = await request(
      fetchImpl,
      endpoint(mailpitBase, "/api/v1/messages?limit=50"),
      {},
      listRemaining,
      timeoutSignal
    );
    if (!response.ok) throw new Error("Capture message listing failed");
    const messages = body?.messages ?? body?.Messages ?? [];
    const candidate = messages.find(
      (message) =>
        recipientMatches(message, email) &&
        new Date(message.Created ?? message.created ?? 0) >= after
    );
    if (candidate) {
      const detailRemaining = deadline - now();
      if (detailRemaining <= 0) throw new Error("Capture polling deadline expired");
      const id = candidate.ID ?? candidate.Id ?? candidate.id;
      const detail = await request(
        fetchImpl,
        endpoint(mailpitBase, `/api/v1/message/${encodeURIComponent(id)}`),
        {},
        detailRemaining,
        timeoutSignal
      );
      if (!detail.response.ok) throw new Error("Capture message retrieval failed");
      return detail.body;
    }
    const sleepRemaining = deadline - now();
    if (sleepRemaining <= 0) throw new Error("Capture polling deadline expired");
    await sleep(Math.min(POLL_INTERVAL_MS, sleepRemaining));
    if (now() >= deadline) throw new Error("Capture polling deadline expired");
  }
}

function extractResetToken(message, expectedAdminOrigin) {
  const content = [message.Text, message.HTML, message.text, message.html]
    .filter(Boolean)
    .join("\n");
  const match = content.match(/https:\/\/[^\s<>"']+\/reset-password\?token=[^\s<>"']+/i);
  if (!match) throw new Error("Capture message did not contain an HTTPS Admin reset link");
  const resetUrl = new URL(match[0].replace(/&amp;/g, "&"));
  if (resetUrl.origin !== expectedAdminOrigin || resetUrl.protocol !== "https:") {
    throw new Error("Capture reset link does not use the configured HTTPS Admin origin");
  }
  const token = resetUrl.searchParams.get("token");
  if (!token) throw new Error("Capture reset link has no token");
  return token;
}

function printStatus(label) {
  process.stdout.write(`${label}: OK\n`);
}

export async function runCaptureCheck({
  env = process.env,
  fetchImpl = fetch,
  writeStatus = printStatus,
  sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
  now = Date.now,
  timeoutSignal = AbortSignal.timeout
} = {}) {
  const apiBase = trustedUrl(
    env,
    "CAPTURE_API_URL",
    new Set(["api", "localhost", "127.0.0.1", "::1"])
  );
  const mailpitBase = trustedUrl(
    env,
    "CAPTURE_MAILPIT_URL",
    new Set(["mailpit", "localhost", "127.0.0.1", "::1"])
  );
  const adminUrl = new URL(required(env, "ADMIN_SITE_URL"));
  if (adminUrl.protocol !== "https:") throw new Error("ADMIN_SITE_URL must use HTTPS");
  const email = required(env, "CAPTURE_TEST_EMAIL").toLowerCase();
  if (!email.endsWith("@example.invalid")) throw new Error("CAPTURE_TEST_EMAIL must be synthetic");
  const oldPassword = required(env, "CAPTURE_OLD_PASSWORD");
  const newPassword = required(env, "CAPTURE_NEW_PASSWORD");
  if (oldPassword === newPassword) throw new Error("Capture passwords must differ");

  const requestedAt = new Date();
  const forgot = await request(fetchImpl, endpoint(apiBase, "/auth/forgot-password"), {
    method: "POST",
    body: JSON.stringify({ email })
  });
  const expectedForgot = "If the email exists, password reset instructions will be prepared.";
  if (
    forgot.response.status !== 201 ||
    Object.keys(forgot.body ?? {}).length !== 1 ||
    forgot.body?.message !== expectedForgot
  ) {
    throw new Error("Forgot-password response was not generic and token-free");
  }
  writeStatus("forgot-password accepted");

  const message = await pollForMessage(
    fetchImpl,
    mailpitBase,
    email,
    requestedAt,
    sleep,
    now,
    timeoutSignal
  );
  if (!recipientMatches(message, email)) throw new Error("Captured recipient did not match");
  const token = extractResetToken(message, adminUrl.origin);
  writeStatus("capture accepted");

  const reset = await request(fetchImpl, endpoint(apiBase, "/auth/reset-password"), {
    method: "POST",
    body: JSON.stringify({ token, password: newPassword })
  });
  if (reset.response.status !== 201) throw new Error("Password reset failed");
  writeStatus("reset accepted");

  const oldLogin = await request(fetchImpl, endpoint(apiBase, "/auth/login"), {
    method: "POST",
    body: JSON.stringify({ email, password: oldPassword, rememberMe: false })
  });
  if (oldLogin.response.status !== 401) throw new Error("Old password rejection was inconclusive");
  writeStatus("old password rejected");

  const newLogin = await request(fetchImpl, endpoint(apiBase, "/auth/login"), {
    method: "POST",
    body: JSON.stringify({ email, password: newPassword, rememberMe: false })
  });
  if (newLogin.response.status !== 201) throw new Error("New password login failed");
  writeStatus("new password accepted");

  const reuse = await request(fetchImpl, endpoint(apiBase, "/auth/reset-password"), {
    method: "POST",
    body: JSON.stringify({ token, password: oldPassword })
  });
  if (reuse.response.status !== 401)
    throw new Error("Reset token reuse rejection was inconclusive");
  writeStatus("token reuse rejected");
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectRun)
  runCaptureCheck().catch(() => {
    process.stderr.write("mail capture check: FAILED\n");
    process.exitCode = 1;
  });
