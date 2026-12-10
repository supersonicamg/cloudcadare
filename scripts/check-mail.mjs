// Checks the Microsoft 365 mail settings and sends one test mail over SMTP. Never prints the secret or the token.
//   node --env-file=apps/academy/.env.local scripts/check-mail.mjs you@example.com
import { createRequire } from 'node:module'

const nodemailer = createRequire(new URL('../packages/integrations/package.json', import.meta.url))('nodemailer')
const { AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, EMAIL_FROM_ADDRESS, SMTP_HOST, SMTP_PORT } = process.env
const to = process.argv[2]

function stop(message) {
  console.error(message)
  process.exit(1)
}

const missing = Object.entries({ AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, EMAIL_FROM_ADDRESS }).filter(([, v]) => !v).map(([k]) => k)
// Node reads a line that holds only a space as part of the next name, so a filled value can still show up as missing.
if (missing.length) stop(`Missing: ${missing.join(', ')}\nIf they are in the file, delete any spaces on the blank lines around them.`)
if (!to) stop('Give the address to send the test mail to.')

const signIn = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(AZURE_TENANT_ID)}/oauth2/v2.0/token`, {
  method: 'POST',
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: AZURE_CLIENT_ID, client_secret: AZURE_CLIENT_SECRET, scope: 'https://outlook.office365.com/.default' }),
})
const auth = await signIn.json()
if (!auth.access_token) stop(`Sign-in failed: ${auth.error}\n${String(auth.error_description ?? '').split('\n')[0]}`)
console.log('Sign-in: ok')

const roles = JSON.parse(Buffer.from(auth.access_token.split('.')[1], 'base64url').toString()).roles ?? []
console.log(`SMTP permissions: ${roles.join(', ') || 'none'}`)
if (!roles.includes('SMTP.SendAsApp')) stop('SMTP.SendAsApp is missing. Ask the client to add it (Office 365 Exchange Online, Application permission) and grant admin consent.')

const port = Number(SMTP_PORT) || 587
const transport = nodemailer.createTransport({
  host: SMTP_HOST || 'smtp.office365.com',
  port,
  secure: port === 465,
  requireTLS: true,
  auth: { type: 'OAuth2', user: EMAIL_FROM_ADDRESS, accessToken: auth.access_token },
})
try {
  await transport.sendMail({ from: EMAIL_FROM_ADDRESS, to, subject: 'Test mail', text: 'Mail from the academy app works.' })
} catch (e) {
  stop(`Send failed: ${e.response ?? e.message}`)
}
console.log(`Sent from ${EMAIL_FROM_ADDRESS} to ${to}. Check the inbox and spam.`)
