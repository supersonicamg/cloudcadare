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
# Only a link to next; the launcher finds it through node_modules/.pnpm/node_modules instead (see server.cjs).
rm -rf "$OUT/apps/${APP}/node_modules"
# hPanel checks that the output directory (.next) exists after the build step, wherever it considers the project root.
# The real .next is in apps/<app>/; this stub makes the check pass at the bundle root as well.
mkdir -p "$OUT/.next"
echo "Prebuilt bundle. The real build output is in apps/${APP}/.next. Nothing to build here." > "$OUT/.next/PREBUILT.txt"
# hPanel's "Next.js" preset also looks for .next/standalone/server.js. Our real server is the launcher at the bundle root, so these
# two stubs just hand over to it (one for each place the check may look: the bundle root and apps/<app>).
mkdir -p "$OUT/.next/standalone" "$OUT/apps/${APP}/.next/standalone"
echo "require('../../server.js') // hands over to the launcher at the bundle root" > "$OUT/.next/standalone/server.js"
echo "require('../../../../server.js') // hands over to the launcher at the bundle root" > "$OUT/apps/${APP}/.next/standalone/server.js"
# hPanel only offers `npm run <script>` for build and start, so the bundle needs a root package.json. Nothing to build or install.
cp scripts/hostinger/package.json "$OUT/package.json"
# The standalone copy of apps/<app>/package.json lists the monorepo's workspace:* packages, which npm cannot install. Replace it with
# a dependency-free one (same scripts as the root), so hPanel works whether its root directory is "." or apps/<app>.
cat > "$OUT/apps/${APP}/package.json" <<JSON
{
  "name": "cloudcadre-${APP}-prebuilt",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "build": "node -e \"console.log('prebuilt bundle: nothing to build')\"",
    "start": "node ../../server.js"
  }
}
JSON
echo "{\"app\":\"${APP}\",\"builtAt\":\"$(date -u +%FT%TZ)\",\"commit\":\"$(git rev-parse --short HEAD)\"}" > "$OUT/BUILD.json"
echo "Bundle ready: $OUT ($(du -sh "$OUT" | cut -f1))"
