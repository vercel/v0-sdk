#!/usr/bin/env sh
set -eu

bun --eval '
import { readFileSync } from "node:fs";

const root = "examples/cloudflare-open-next";
const pkg = JSON.parse(readFileSync(root + "/package.json", "utf8"));
const openNext = readFileSync(root + "/open-next.config.ts", "utf8");
const wrangler = readFileSync(root + "/wrangler.jsonc", "utf8");

if (pkg.devDependencies?.["@opennextjs/cloudflare"] !== "1.20.20") {
  throw new Error("OpenNext adapter pin drifted");
}
if (pkg.devDependencies?.wrangler !== "4.171.0") {
  throw new Error("Wrangler pin drifted");
}
if (!openNext.includes("defineCloudflareConfig")) {
  throw new Error("OpenNext config is missing defineCloudflareConfig");
}
for (const required of [
  "\"main\": \".open-next/worker.js\"",
  "\"compatibility_flags\": [\"nodejs_compat\"]",
  "\"directory\": \".open-next/assets\"",
  "\"binding\": \"ASSETS\""
]) {
  if (!wrangler.includes(required)) throw new Error("Wrangler template missing " + required);
}
console.log("Shared OpenNext template checks passed");
'
