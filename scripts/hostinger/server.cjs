// Launcher for Hostinger's Node.js web app (entry file: server.js, at the root of the bundle).
// Hostinger gives the port in PORT; the Next standalone server reads PORT and HOSTNAME itself.
const path = require('node:path')

// Always listen on every interface: a HOSTNAME set by the host machine (e.g. "fedora") would otherwise be used as the bind address.
process.env.HOSTNAME = '0.0.0.0'
process.env.NODE_ENV = 'production'
process.env.NEXT_TELEMETRY_DISABLED = '1'

// Find `next`, `react` ... in node_modules/.pnpm/node_modules (a dot-folder, which `npm install` leaves alone), instead of the
// apps/<app>/node_modules link, which `npm install` deletes when hPanel's root directory is apps/<app>.
process.env.NODE_PATH = [path.join(__dirname, 'node_modules/.pnpm/node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter)
require('node:module').Module._initPaths()

const app = process.env.APP || 'academy'
require(`./apps/${app}/server.js`)
