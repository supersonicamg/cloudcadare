#!/usr/bin/env bash
# Sends queued emails (invites) with the app's own worker. Five per run: run it again until it prints "claimed":0.
#   bash scripts/batch-onboarding/send-outbox.sh            (from the repo root)
# Needs Node 22 and apps/academy/.env.local (SMTP / Azure mail settings, Supabase keys).
set -euo pipefail
cd "$(dirname "$0")/../.."
N22="${N22:-$HOME/.local/share/fnm/node-versions/v22.23.5/installation/bin/node}"
ESBUILD="$(ls -d node_modules/.pnpm/esbuild@*/node_modules/esbuild | head -1)"
OUT="$(mktemp -d)"
echo "export {}" > "$OUT/empty.mjs"
"$N22" -e '
const esbuild = require(require("node:path").resolve(process.argv[1]));
esbuild.build({
  entryPoints: [process.argv[2]], bundle: true, platform: "node", format: "esm", target: "node22", outfile: process.argv[3], logLevel: "error",
  absWorkingDir: process.cwd() + "/apps/academy", nodePaths: [process.cwd() + "/apps/academy/node_modules"],
  alias: { "server-only": process.argv[4] },
  banner: { js: "import { createRequire as __cr } from \"node:module\"; const require = __cr(import.meta.url);" },
}).catch(() => process.exit(1));
' "$ESBUILD" "$PWD/scripts/batch-onboarding/send-outbox-entry.ts" "$OUT/send.mjs" "$OUT/empty.mjs"
"$N22" --env-file=apps/academy/.env.local "$OUT/send.mjs"
rm -rf "$OUT"
