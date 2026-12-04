// Standalone server for «عرسي» (orsi-app).
//
// Runs the real Hatch ts-space actions (server/src/actions.ts) outside the
// Muse runtime, behind the same protocol the prebuilt client speaks:
//   POST ./actions  { action, args, actionCallId }  ->  { data }  |  { error }
//
// Storage — two backends, same SQLite schema (drizzle/sqlite-core):
//   1. Local file (default): bun:sqlite on DATABASE_PATH (default ./data/app.db).
//      Data survives restarts on any host with a persistent disk (Replit repl,
//      your own machine). On Render's free tier the filesystem is ephemeral:
//      the DB file is wiped on every restart/spin-down, so use backend 2 there.
//   2. Turso / libsql (set DATABASE_URL=libsql://... + TURSO_AUTH_TOKEN):
//      durable SQLite in the cloud; free tier needs no card. Use this on Render.
// Uploaded photos (inspiration, album, venue photos) live in the __orsi_blobs
// table in the same database, so they survive exactly as long as the DB does.
//
// AI tip (aiAdvice) degrades gracefully: with no model inference available
// here it returns { tip: null } and the app shows the rule-based
// recommendations instead. Everything else is the real logic.

import { Database } from "bun:sqlite";
import { drizzle as drizzleBun } from "drizzle-orm/bun-sqlite";
import { createClient as createLibsqlClient } from "@libsql/client";
import { drizzle as drizzleLibsql } from "drizzle-orm/libsql";
import { sql } from "drizzle-orm";
import * as schema from "./server/src/schema";
import { Actions } from "./server/src/actions";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { join, resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { decodeAssets } from "./scripts/decode-assets.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)));
const CLIENT_DIST = join(ROOT, "client", "dist");
const DATA_DIR = resolve(process.env.DATA_DIR ?? join(ROOT, "data"));
const DATABASE_PATH = process.env.DATABASE_PATH ?? join(DATA_DIR, "app.db");
const DATABASE_URL = process.env.DATABASE_URL ?? "";
const TURSO_AUTH_TOKEN = process.env.TURSO_AUTH_TOKEN ?? "";
// Replit injects a Postgres DATABASE_URL that libsql cannot use. Only use
// the libsql/Turso backend for a real libsql URL (or when USE_LIBSQL=1);
// any other DATABASE_URL falls back to the local SQLite file.
const USE_LIBSQL =
  process.env.USE_LIBSQL === "1" ||
  DATABASE_URL.startsWith("libsql://") ||
  DATABASE_URL.startsWith("http://") ||
  DATABASE_URL.startsWith("https://");
const PORT = Number(process.env.PORT ?? 3000);

const MIGRATIONS = [
  "0001_initial.sql",
  "0002_wedding_planner_tables.sql",
  "0003_venue_photos.sql",
];

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

function splitStatements(text: string): string[] {
  return text
    .split(/--> statement-breakpoint/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Database: local bun:sqlite file, or libsql/Turso when DATABASE_URL is set.
// ---------------------------------------------------------------------------
mkdirSync(DATA_DIR, { recursive: true });

let db: any;
let execSql: (statement: string) => Promise<void>;
let tableExists: (name: string) => Promise<boolean>;
let blobPut: (key: string, mime: string, b64: string) => Promise<void>;
let blobGet: (
  key: string,
) => Promise<{ mime: string; data: string } | null>;

if (DATABASE_URL && USE_LIBSQL) {
  const client = createLibsqlClient({
    url: DATABASE_URL,
    authToken: TURSO_AUTH_TOKEN || undefined,
  });
  db = drizzleLibsql(client, { schema });
  execSql = async (s) => {
    await client.execute(s);
  };
  tableExists = async (name) => {
    const r = await client.execute({
      sql: "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      args: [name],
    });
    return r.rows.length > 0;
  };
  blobPut = async (key, mime, b64) => {
    await client.execute({
      sql: "INSERT OR REPLACE INTO __orsi_blobs (key, mime, data) VALUES (?, ?, ?)",
      args: [key, mime, b64],
    });
  };
  blobGet = async (key) => {
    const r = await client.execute({
      sql: "SELECT mime, data FROM __orsi_blobs WHERE key = ?",
      args: [key],
    });
    const row = r.rows[0] as any;
    return row ? { mime: String(row.mime), data: String(row.data) } : null;
  };
  console.log("database: libsql", DATABASE_URL.replace(/\/\/.*@/, "//***@"));
} else {
  if (DATABASE_URL) {
    console.log("database: ignoring DATABASE_URL (not a libsql URL), using sqlite file");
  }
  const sqlite = new Database(DATABASE_PATH);
  db = drizzleBun(sqlite, { schema });
  execSql = async (s) => {
    sqlite.exec(s);
  };
  tableExists = async (name) => {
    const row = sqlite
      .query("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
      .get(name);
    return !!row;
  };
  blobPut = async (key, mime, b64) => {
    sqlite
      .query(
        "INSERT OR REPLACE INTO __orsi_blobs (key, mime, data) VALUES (?, ?, ?)",
      )
      .run(key, mime, b64);
  };
  blobGet = async (key) => {
    const row = sqlite
      .query("SELECT mime, data FROM __orsi_blobs WHERE key = ?")
      .get(key) as any;
    return row ? { mime: String(row.mime), data: String(row.data) } : null;
  };
  console.log("database: sqlite file", DATABASE_PATH);
}

async function migrate() {
  const hasProfile = await tableExists("profile");
  if (!hasProfile) {
    for (const f of MIGRATIONS) {
      const text = readFileSync(join(ROOT, "drizzle", f), "utf8");
      for (const stmt of splitStatements(text)) await execSql(stmt);
    }
    console.log("migrations: applied", MIGRATIONS.join(", "));
  } else if (!(await tableExists("venue_photos"))) {
    const text = readFileSync(join(ROOT, "drizzle", "0003_venue_photos.sql"), "utf8");
    for (const stmt of splitStatements(text)) await execSql(stmt);
    console.log("migrations: applied 0003_venue_photos.sql");
  }
  await execSql(
    "CREATE TABLE IF NOT EXISTS __orsi_blobs (key TEXT PRIMARY KEY, mime TEXT NOT NULL DEFAULT 'application/octet-stream', data TEXT NOT NULL)",
  );
}

// ---------------------------------------------------------------------------
// Ctx: the four things server/src/actions.ts actually uses.
// (agent/tool/emit exist on the real Ctx but no action here touches them.)
// ---------------------------------------------------------------------------
const ctx: any = {
  db: () => db,
  blobs: {
    put: async (
      key: string,
      bytes: Uint8Array,
      opts?: { contentType?: string },
    ) => {
      await blobPut(
        key,
        opts?.contentType ?? "application/octet-stream",
        Buffer.from(bytes).toString("base64"),
      );
    },
    getUrl: async (key: string) => `/blobs/${key}`,
  },
  inference: {
    complete: async () => {
      throw new Error("inference unavailable on the standalone server");
    },
  },
  invalidateQueries: () => {},
  emit: () => {},
  agent: {},
  tool: {},
};

// ---------------------------------------------------------------------------
// Action dispatcher: same envelope as the Hatch runtime.
// ---------------------------------------------------------------------------
function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function handleAction(req: Request): Promise<Response> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid JSON body" }, 400);
  }
  const { action, args } = body ?? {};
  const def = (Actions as any)[action];
  if (!def) return json({ error: `unknown action: ${String(action)}` }, 404);
  try {
    const parsedArgs = def.request.parse(args ?? {});
    const result = await def.handler(ctx, parsedArgs);
    const data = def.response.parse(result);
    return json({ data });
  } catch (e: any) {
    const msg = e?.message ? String(e.message) : String(e);
    const status = e?.name === "ZodError" ? 400 : 500;
    console.error(`action ${action} failed:`, msg.slice(0, 500));
    return json({ error: msg }, status);
  }
}

// ---------------------------------------------------------------------------
// Static files + blob serving.
// ---------------------------------------------------------------------------
function serveFile(path: string): Response | null {
  let resolved: string;
  try {
    resolved = resolve(join(CLIENT_DIST, path));
  } catch {
    return null;
  }
  if (!resolved.startsWith(CLIENT_DIST + "/") && resolved !== CLIENT_DIST)
    return null;
  if (!existsSync(resolved)) return null;
  try {
    if (!statSync(resolved).isFile()) return null;
  } catch {
    return null;
  }
  const ext = extname(resolved).toLowerCase();
  if (ext === ".b64") return null; // source-only; never served
  const type = MIME[ext] ?? "application/octet-stream";
  return new Response(readFileSync(resolved), {
    headers: { "content-type": type },
  });
}

async function serveBlob(key: string): Promise<Response> {
  if (!key || key.includes("..")) return json({ error: "bad blob key" }, 400);
  const row = await blobGet(key);
  if (!row) return json({ error: "blob not found" }, 404);
  return new Response(Buffer.from(row.data, "base64"), {
    headers: { "content-type": row.mime },
  });
}

// ---------------------------------------------------------------------------
// Boot.
// ---------------------------------------------------------------------------
const decoded = decodeAssets();
if (decoded > 0) console.log(`assets: decoded ${decoded} image(s)`);
await migrate();

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (path === "/healthz") return json({ ok: true });
    if (path === "/actions") {
      if (req.method !== "POST")
        return json({ error: "method not allowed" }, 405);
      return handleAction(req);
    }
    if (path.startsWith("/blobs/")) {
      return serveBlob(decodeURIComponent(path.slice("/blobs/".length)));
    }
    if (path === "/" || path === "/index.html") {
      return serveFile("/index.html") ?? json({ error: "client missing" }, 500);
    }
    const file = serveFile(path);
    if (file) return file;
    // SPA fallback (the app is a single page; unknown paths show the app).
    return serveFile("/index.html") ?? json({ error: "client missing" }, 500);
  },
});

console.log(`orsi-app listening on http://localhost:${server.port}`);
console.log(`actions: ${Object.keys(Actions).length} registered`);
