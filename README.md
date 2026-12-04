# عرسي — Orsi App (standalone server)

Standalone Bun server for the «عرسي» Algerian wedding-planning app. It serves
the prebuilt client (`client/dist`, includes the admin white-page fix:
Recharts removed, CSS-bar charts, error boundaries) and runs the **real**
server actions from `server/src/actions.ts` (43 actions) behind the same
`POST ./actions` protocol the client speaks.

No Muse runtime needed. No card needed for any of the free tiers below.

## Run locally

```bash
bun install
bun server.ts        # http://localhost:3000
```

First boot creates `./data/app.db` (SQLite), runs the `drizzle/` migrations,
and decodes the images from `client/dist/assets/*.b64` (images are committed
as base64 text so the repo stays text-only).

## Environment

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port (Render sets this itself) |
| `DATA_DIR` | `./data` | Where the local SQLite file lives |
| `DATABASE_PATH` | `$DATA_DIR/app.db` | Local SQLite file |
| `DATABASE_URL` | — | libsql URL, e.g. `libsql://orsi-app-<you>.turso.io` — enables the Turso backend |
| `TURSO_AUTH_TOKEN` | — | Turso auth token (needed with `DATABASE_URL`) |

Uploaded photos (inspiration, album, venue photos) are stored in the
`__orsi_blobs` table inside the same database, so they survive exactly as
long as the database does.

## Where the data lives (read this before choosing a host)

- **Local SQLite file**: data survives restarts on any host with a
  **persistent disk**. That is Replit (repl filesystem persists across
  sleeps) and your own machine.
- **Render free tier**: the filesystem is **ephemeral** — Render's own FAQ
  says files are lost on every redeploy, restart or spin-down (free services
  spin down after 15 idle minutes). A local SQLite file on Render free is a
  demo: every visitor's entries vanish. **Do not use it without Turso.**
- **Render free + Turso (recommended on Render)**: Turso Cloud free tier —
  100 databases, 5 GB, no card required — holds the same SQLite schema
  durably. Create a free database at turso.tech (sign up with GitHub),
  `turso db create orsi-app`, `turso db show orsi-app --url`,
  `turso db tokens create orsi-app`, then set `DATABASE_URL` +
  `TURSO_AUTH_TOKEN` on the Render service. Note: Turso archives a free
  database after 10 days of total inactivity (unarchive from the dashboard);
  keep some traffic or accept that.
- **Replit (manual, free Starter)**: import this repo as a repl — the
  `.replit` file runs `run.sh` (installs Bun once, then `bun server.ts`).
  The repl's disk persists, so the SQLite file and the photos survive
  sleeps. The repl sleeps after ~5 idle minutes and wakes on the next visit
  (takes ~30–60 s); compute units are metered monthly. Use the repl URL
  (`https://<repl>.<user>.repl.co`) — do **not** use a Replit Deployment for
  this app: published deployments have a non-persistent filesystem and the
  free Starter link dies after 30 days.
- **Render free Postgres** is not used: it expires 30 days after creation.

## Deploy on Render (dashboard, ~5 minutes)

1. Push this repo to GitHub (it is `orsi-app` under `boucheralif99-max`).
2. Render dashboard → **New + → Web Service** → **Build and deploy from a
   Git repository** → select `orsi-app`.
3. Render detects `render.yaml` (Docker, free plan, health check
   `/healthz`). Or configure manually: Environment **Docker**, Dockerfile
   `./Dockerfile`, plan **Free**.
4. **Environment variables**: add `DATABASE_URL` + `TURSO_AUTH_TOKEN`
   (see above) for durable data. Without them the app still runs, but data
   is wiped on restart.
5. **Deploy** → open the `https://orsi-app-xxxx.onrender.com` URL.
   First load after idle takes ~1 minute (cold start).

## Deploy on Replit (manual, dashboard)

1. Replit → **Create Repl → Import from GitHub** → paste the repo URL.
2. Press **Run** (`.replit` runs `run.sh`). First run installs Bun + deps.
3. Open the webview URL (`https://<repl>.<user>.repl.co`). That URL is the
   public link; the SQLite file on the repl disk keeps everyone's data.

## Notes for the owner (Bouchra)

- The deployed database starts **empty**: no PIN is set yet, so the first
  admin entry asks you to create a new PIN. (This also resolves the
  forgotten PIN on the Muse copy — but only on this new deployment; the Muse
  copy keeps its own PIN until it is reset there.)
- The admin white page seen on your phone is a client/WebView rendering
  issue, not a hosting issue: test the deployed URL in **Chrome on your
  phone**. If it still whitescreens there, the client fix needs another pass.
- The one AI tip (`aiAdvice`) returns nothing on this server (no model
  inference here); the app falls back to the rule-based recommendations,
  which all work.
- First visit after idle is slow on free tiers (cold start ~30–60 s).
  That is normal — wait, then it loads.
