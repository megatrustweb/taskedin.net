import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer, type Socket } from "node:net";
import { afterEach, expect, it, vi } from "vitest";
import { sealProfile } from "@taskedin/database/profile-encryption";
import { SmtpProvider } from "./smtp-provider.js";
import { SystemMailer } from "./system-mailer.js";

afterEach(() => vi.unstubAllEnvs());

it("delivers a saved capture profile through Nodemailer to an isolated disposable inbox", async () => {
  const commands: string[] = [];
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.setEncoding("utf8");
    socket.write("220 local.test ready\r\n");
    let buffer = "",
      receiving = false;
    socket.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split("\r\n");
      buffer = lines.pop()!;
      for (const line of lines) {
        commands.push(line);
        if (receiving && line !== ".") continue;
        receiving = line === "DATA";
        if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write(receiving ? "354 send message\r\n" : "250 OK\r\n");
      }
    });
  });
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing local test address.");
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
    const sealed = sealProfile("smtp", 2, {
      host: "127.0.0.1",
      port: 1025,
      tls: "capture",
      sender: "sender@example.test",
      username: "",
      secret: ""
    });
    const values: Record<string, string> = {
      APP_ENV: "test",
      ADMIN_SITE_URL: "http://localhost:3001",
      SMTP_ALLOWED_HOSTS: "127.0.0.1",
      MAIL_TRANSPORT: "disabled"
    };
    const log = { create: vi.fn().mockResolvedValue({ id: "test" }), update: vi.fn() };
    const db = {
      integrationProfile: { findUnique: async () => ({ version: 2, sealed }) },
      systemEmailPolicy: { findUnique: async () => null },
      systemEmailLog: log
    };
    const provider = new SmtpProvider(
      db as never,
      { get: (key: string) => values[key] } as never,
      {} as never
    );
    const runtime = await provider.runtime();
    if (runtime.config.transport !== "smtp") throw new Error("Expected SMTP capture.");
    expect(runtime.config.transportOptions).toMatchObject({
      host: "127.0.0.1",
      port: 1025,
      ignoreTLS: true
    });
    // Only the fixture's ephemeral loopback listener may receive this message.
    runtime.config.transportOptions.host = "127.0.0.1";
    runtime.config.transportOptions.port = address.port;
    vi.spyOn(provider, "runtime").mockResolvedValue(runtime);
    const mailer = new SystemMailer(db as never, provider);
    expect(
      await mailer.test("account@example.test", "en", { providerVersion: 2, policyVersion: 0 })
    ).toEqual({ status: "CAPTURED" });
    expect(commands).toContain("RCPT TO:<account@example.test>");
    expect(commands).toContain("Subject: Taskedin mail test");
    expect(commands.filter((line) => line.startsWith("RCPT TO:"))).toHaveLength(1);
    expect(JSON.stringify(log.create.mock.calls)).not.toContain("account@example.test");
  } finally {
    for (const socket of sockets) socket.destroy();
    server.close();
  }
});
