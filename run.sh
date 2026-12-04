#!/bin/bash
# Replit boot: install Bun once if missing, install deps once, run the server.
# Replit's repl filesystem persists, so ./data/app.db (SQLite) and node_modules
# survive sleeps — this is what keeps the shared data on the free tier.
set -e
if ! command -v bun >/dev/null 2>&1; then
  echo "installing bun..."
  npm install -g bun
  export PATH="$(npm prefix -g)/bin:$HOME/.bun/bin:$PATH"
fi
if [ ! -d node_modules ]; then
  bun install --frozen-lockfile
fi
exec bun server.ts
