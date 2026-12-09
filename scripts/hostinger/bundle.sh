#!/usr/bin/env bash
# Builds the academy and assembles a bundle for Hostinger's Node.js web app: dist/hostinger/
#   bash scripts/hostinger/bundle.sh            (SKIP_BUILD=1 re-assembles from the last build without rebuilding)
#
# What hPanel does with it (seen in its build log): extracts the zip, runs `npm install` and `npm run build` at the root,
# then, because it "detects Next.js standalone server output", copies **.next/standalone** to its own nodejs/ folder and
# runs nodejs/server.js. So the whole running server must live inside .next/standalone, self-contained.
#
#   dist/hostinger/
#     package.json            no-op build, `start` runs the server (hPanel's npm install/build see nothing to do)
#     server.js               hands over to .next/standalone/server.js (only used when started by hand or by `npm run start`)
#     .next/standalone/       the real server: launcher server.js, apps/academy/{server.js,.next,public}, node_modules
#
# See plan/19.
set -euo pipefail
cd "$(dirname "$0")/../.."
APP="${APP:-academy}"
OUT="dist/hostinger"
STD="$OUT/.next/standalone"

if [ "${SKIP_BUILD:-}" != "1" ]; then
  corepack enable >/dev/null 2>&1 || true
  pnpm install --frozen-lockfile
  pnpm --filter "@educore/${APP}" build
fi

rm -rf "$OUT"
mkdir -p "$STD"
cp -a "apps/${APP}/.next/standalone/." "$STD/"
mkdir -p "$STD/apps/${APP}/.next"
cp -a "apps/${APP}/.next/static" "$STD/apps/${APP}/.next/static"
[ -d "apps/${APP}/public" ] && cp -a "apps/${APP}/public" "$STD/apps/${APP}/public"

# The launcher is the entry point (forces HOSTNAME, finds `next` through node_modules/.pnpm/node_modules).
cp scripts/hostinger/server.cjs "$STD/server.js"
# The standalone copy of apps/<app>/package.json lists the monorepo's workspace:* packages, which npm cannot install.
# Nothing reads it at run time; replace it so no tool trips over it. The link to `next` is not needed either (see server.cjs).
cat > "$STD/apps/${APP}/package.json" <<JSON
{ "name": "cloudcadre-${APP}-prebuilt", "version": "0.0.0", "private": true }
JSON
rm -rf "$STD/apps/${APP}/node_modules"

# Bundle root.
cp scripts/hostinger/package.json "$OUT/package.json"
echo "require('./.next/standalone/server.js') // the real server lives in .next/standalone" > "$OUT/server.js"
echo "{\"app\":\"${APP}\",\"builtAt\":\"$(date -u +%FT%TZ)\",\"commit\":\"$(git rev-parse --short HEAD)\"}" > "$STD/BUILD.json"
echo "Bundle ready: $OUT ($(du -sh "$OUT" | cut -f1))"
