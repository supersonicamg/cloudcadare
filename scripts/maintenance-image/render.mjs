import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } })
await p.goto('file://' + join(here, 'maintenance.html'))
await p.evaluate(() => document.fonts.ready)
await p.screenshot({ path: join(here, 'maintenance.png') })
await b.close()
