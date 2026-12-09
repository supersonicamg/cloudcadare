#!/usr/bin/env bash
# Builds the academy and assembles a self-contained folder for Hostinger's Node.js web app: dist/hostinger/
#   bash scripts/hostinger/bundle.sh
# The folder holds the standalone server, its traced node_modules, .next/static and public, plus a root server.js
# launcher. Hostinger then needs no build: Entry file `server.js`, no build command. See plan/19.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="${APP:-academy}"
OUT="dist/hostinger"

corepack enable >/dev/null 2>&1 || true
pnpm install --frozen-lockfile
pnpm --filter "@educore/${APP}" build

rm -rf "$OUT"
mkdir -p "$OUT"
cp -a "apps/${APP}/.next/standalone/." "$OUT/"
mkdir -p "$OUT/apps/${APP}/.next"
cp -a "apps/${APP}/.next/static" "$OUT/apps/${APP}/.next/static"
[ -d "apps/${APP}/public" ] && cp -a "apps/${APP}/public" "$OUT/apps/${APP}/public"
cp scripts/hostinger/server.cjs "$OUT/server.js"
# hPanel only offers `npm run <script>` for build and start, so the bundle needs a root package.json. Nothing to build or install.
cp scripts/hostinger/package.json "$OUT/package.json"
echo "{\"app\":\"${APP}\",\"builtAt\":\"$(date -u +%FT%TZ)\",\"commit\":\"$(git rev-parse --short HEAD)\"}" > "$OUT/BUILD.json"
echo "Bundle ready: $OUT ($(du -sh "$OUT" | cut -f1))"
