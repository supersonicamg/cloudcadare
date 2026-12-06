#!/usr/bin/env node
// Renders the share banner (WhatsApp, Facebook, LinkedIn, X) to apps/academy/public/cloudcadre/brand/og-image.png.
//   node scripts/og-banner/render.mjs
// 1200x630, the size every network crops to. Look: plan/15 (version 13) palette, Figtree, the real logo, real tool and
// employer logos. Change the words or logos here and run it again. Needs Playwright's Chromium (pnpm exec playwright install chromium).
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '../..')
const out = join(root, 'apps/academy/public/cloudcadre/brand/og-image.png')

// Tool logos come from the same sprite the site uses, so they match.
const sprite = readFileSync(join(root, 'packages/ui/src/sprite.ts'), 'utf8')
const symbol = (id) => {
  const m = sprite.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`))
  if (!m) throw new Error(`symbol ${id} not found`)
  return m[0]
}
const tools = [
  { id: 'lg-aws', bg: '#FFF1DB', name: 'AWS' },
  { id: 'lg-azure', bg: '#E3F0FB', name: 'Azure' },
  { id: 'lg-gcp', bg: '#E4F3E8', name: 'Google Cloud' },
  { id: 'lg-terraform', bg: '#F0E8FA', name: 'Terraform' },
  { id: 'lg-docker', bg: '#E1F1FC', name: 'Docker' },
  { id: 'lg-kubernetes', bg: '#E7EEFC', name: 'Kubernetes' },
]
const svgFile = (f) => `data:image/svg+xml;base64,${readFileSync(join(root, 'apps/academy/public/cloudcadre/logos', f)).toString('base64')}`
const employers = [['capgemini.svg', 26], ['infosys.svg', 26], ['zensar.svg', 24], ['persistent.svg', 30]]
const png = (f) => `data:image/png;base64,${readFileSync(join(here, f)).toString('base64')}`
const font = readFileSync(join(here, 'figtree-latin.woff2')).toString('base64')

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Figtree;font-weight:300 900;src:url(data:font/woff2;base64,${font}) format('woff2')}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1200px;height:630px;background:#0C1226;font-family:Figtree,sans-serif;color:#fff;position:relative;overflow:hidden}
.lockup{position:absolute;left:44px;top:28px;height:128px}
h1{position:absolute;left:64px;top:164px;width:640px;font-size:76px;line-height:1.04;font-weight:700;letter-spacing:-1.6px}
h1 em{font-style:normal;color:#6FE3FF}
.sub{position:absolute;left:64px;top:420px;width:640px;font-size:26px;line-height:1.35;color:#C8D1E8;font-weight:400}
.pill{position:absolute;left:64px;top:518px;height:58px;padding:0 30px;border-radius:29px;background:#0057FB;font-size:25px;font-weight:700;display:flex;align-items:center}
.card{position:absolute;left:740px;width:396px;background:#fff;border-radius:26px;color:#0C1226}
.tools{top:52px;height:330px;padding:26px 28px}
.label{font-size:18px;font-weight:600;color:#5D6479}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:18px}
.tile{height:108px;border-radius:20px;display:flex;align-items:center;justify-content:center}
.tile svg{width:60px;height:60px}
.proof{top:406px;height:162px;padding:26px 28px;display:flex;flex-direction:column}
.logos{display:flex;align-items:center;justify-content:space-between;flex:1}
.logos img{display:block;max-width:80px;object-fit:contain}
</style></head><body>
<svg width="0" height="0" style="position:absolute"><defs>${tools.map((t) => symbol(t.id)).join('')}</defs></svg>
<img class="lockup" src="${png('lockup.png')}" alt="">
<h1>Become a cloud cost expert in <em>4&nbsp;months</em></h1>
<p class="sub">Live mentors. Real labs on<br>AWS, Azure and Google Cloud.</p>
<div class="pill">CloudCadre Elite Architect Program</div>
<div class="card tools"><p class="label">Tools you will use</p>
  <div class="grid">${tools.map((t) => `<div class="tile" style="background:${t.bg}"><svg viewBox="0 0 128 128"><use href="#${t.id}"/></svg></div>`).join('')}</div></div>
<div class="card proof"><p class="label">Our learners now work at</p>
  <div class="logos">${employers.map(([f, h]) => `<img src="${svgFile(f)}" style="height:${h}px" alt="">`).join('')}</div></div>
</body></html>`

const html2 = html // kept separate in case a variant is added
writeFileSync(join(here, 'banner.html'), html2)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html2, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: out, type: 'png' })
await browser.close()
console.log(out, Math.round(statSync(out).size / 1024) + ' KB')
