// Decodes client/dist/assets/*.b64 (base64 text, committed to git) back into
// the binary images the prebuilt client bundle references by hashed name.
// Idempotent: skips any asset that already exists.
// Run at build time (`bun scripts/decode-assets.mjs`); server.ts also calls
// it on boot so a plain `bun server.ts` after `bun install` just works.

import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export function decodeAssets() {
  const dir = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "client",
    "dist",
    "assets",
  );
  let decoded = 0;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".b64")) continue;
    const target = join(dir, name.slice(0, -4));
    if (existsSync(target)) continue;
    writeFileSync(target, Buffer.from(readFileSync(join(dir, name), "utf8").trim(), "base64"));
    decoded++;
  }
  return decoded;
}

if (import.meta.main) {
  const n = decodeAssets();
  console.log(`decode-assets: ${n} asset(s) decoded`);
}
