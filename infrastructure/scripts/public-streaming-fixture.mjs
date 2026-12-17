import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const fixtureRoot = resolve(repositoryRoot, "tmp/streaming-fixture");
const publicRoot = resolve(repositoryRoot, "apps/public-website");
const port = Number(process.env.PUBLIC_STREAMING_FIXTURE_PORT ?? 3300);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid fixture port");
await mkdir(resolve(fixtureRoot, "app"), { recursive: true });
if (!existsSync(resolve(fixtureRoot, "node_modules"))) {
  await symlink(
    resolve(publicRoot, "node_modules"),
    resolve(fixtureRoot, "node_modules"),
    process.platform === "win32" ? "junction" : "dir"
  );
}
await writeFile(
  resolve(fixtureRoot, "package.json"),
  JSON.stringify({ name: "public-streaming-experiment", private: true, type: "module" })
);
await writeFile(
  resolve(fixtureRoot, "next.config.mjs"),
  "export default {poweredByHeader:false};\n"
);
await writeFile(
  resolve(fixtureRoot, "app/layout.jsx"),
  `export default function Layout({children}) { return <html lang="en"><body>{children}</body></html>; }\n`
);
await writeFile(
  resolve(fixtureRoot, "app/page.jsx"),
  `import {Suspense} from "react";
import {headers} from "next/headers";
async function LowerCollection() {
  await new Promise(resolve => setTimeout(resolve, 1500));
  return Array.from({length:17}, (_,index) => <section key={index} data-stream-section={index+2}><h2>Section {index+2}</h2><a href="/">Managed link</a></section>);
}
export default async function Page() {
  await headers();
  return <main><section data-stream-section="1" className="home-hero"><h1>Hero fixture</h1></section><Suspense fallback={<div style={{minHeight:500}}>Loading lower collection</div>}><LowerCollection/></Suspense></main>;
}\n`
);
await writeFile(
  resolve(fixtureRoot, "proxy.js"),
  `import {NextResponse} from "next/server";
import {createDocumentSecurityContext} from "../../packages/shared-types-validation/src/document-security.ts";
export function proxy(request) {
  const security=createDocumentSecurityContext({target:"public",pathname:"/",deploymentEnvironment:"production"});
  const headers=new Headers(request.headers);
  headers.set("content-security-policy",security.contentSecurityPolicy);
  headers.set("x-nonce",security.nonce);
  const response=NextResponse.next({request:{headers}});
  response.headers.set("content-security-policy",security.contentSecurityPolicy);
  response.headers.set("cache-control","no-store");
  return response;
}
export const config={matcher:["/"]};\n`
);

const require = createRequire(resolve(publicRoot, "package.json"));
const cli = require.resolve("next/dist/bin/next");
async function run(args) {
  await new Promise((accept, reject) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd: repositoryRoot,
      env: { ...process.env, NODE_ENV: "production" },
      stdio: "inherit",
      windowsHide: true
    });
    const interrupt = () => child.kill("SIGINT"),
      terminate = () => child.kill("SIGTERM");
    process.once("SIGINT", interrupt);
    process.once("SIGTERM", terminate);
    child.once("error", reject);
    child.once("exit", (code) => {
      process.removeListener("SIGINT", interrupt);
      process.removeListener("SIGTERM", terminate);
      if (code === 0) accept();
      else reject(new Error(`Fixture process exited ${code}`));
    });
  });
}
await run(["build", fixtureRoot, "--webpack"]);
await run(["start", fixtureRoot, "-H", "127.0.0.1", "-p", String(port)]);
