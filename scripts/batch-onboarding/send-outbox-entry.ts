// Bundled and run by send-outbox.sh. Sends what is waiting in the outbox with the app's own email worker, so the mail and
// its sign-up link are exactly what the live site would send. Five per run.
import { processOutbox } from '@educore/core/notifications'

const res = await processOutbox({ limit: 5, origin: () => process.env.SITE_ORIGIN ?? 'https://finopstrainings.com' })
console.log('outbox result', JSON.stringify(res))
