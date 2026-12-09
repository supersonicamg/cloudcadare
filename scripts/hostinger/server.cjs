// Launcher for Hostinger's Node.js web app (entry file: server.js, at the root of the bundle).
// Hostinger gives the port in PORT; the Next standalone server reads PORT and HOSTNAME itself.
// Always listen on every interface: a HOSTNAME set by the host machine (e.g. "fedora") would otherwise be used as the bind address.
process.env.HOSTNAME = '0.0.0.0'
process.env.NODE_ENV = 'production'
process.env.NEXT_TELEMETRY_DISABLED = '1'
const app = process.env.APP || 'academy'
require(`./apps/${app}/server.js`)
