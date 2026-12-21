// Read-only: lists a SharePoint folder (names, sizes, dates) so you can see what a batch has. Step 1 of plan/21.
//   $N22 scripts/batch-onboarding/list-folder.mjs apps/academy/.env.local finops/courses/CEAP            # the batch folders
//   $N22 scripts/batch-onboarding/list-folder.mjs apps/academy/.env.local finops/courses/CEAP/CEAP-Batch1 # Videos + Study Materials, with totals
// The folder is inside the Documents library of the site Website-Content-FinOps (the path in the screenshot after "Documents").
import fs from 'node:fs'

const [envPath, base, siteArg = 'https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps'] = process.argv.slice(2)
if (!envPath || !base) { console.error('usage: list-folder.mjs <env file> <folder path after Documents> [site url]'); process.exit(1) }
const env = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split('\n').filter((l) => /^[A-Z_0-9]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')] }))
const G = 'https://graph.microsoft.com/v1.0'
const tok = (await (await fetch(`https://login.microsoftonline.com/${env.RECORDINGS_AZURE_TENANT_ID}/oauth2/v2.0/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.RECORDINGS_AZURE_CLIENT_ID, client_secret: env.RECORDINGS_AZURE_CLIENT_SECRET, scope: 'https://graph.microsoft.com/.default' }) })).json()).access_token
if (!tok) { console.error('Microsoft sign-in failed (client secret expired?)'); process.exit(1) }
const get = async (u) => { const r = await fetch(u.startsWith('http') ? u : G + u, { headers: { authorization: 'Bearer ' + tok } }); if (!r.ok) throw new Error(r.status + ' ' + u + ' ' + (await r.text()).slice(0, 160)); return r.json() }
const all = async (u) => { const o = []; while (u) { const p = await get(u); o.push(...p.value); u = p['@odata.nextLink'] } return o }
const s = new URL(siteArg)
const site = await get(`/sites/${s.hostname}:${s.pathname}`)
const drive = await get(`/sites/${site.id}/drive`)
const enc = (p) => p.split('/').map(encodeURIComponent).join('/')
const children = (p) => all(`/drives/${drive.id}/root:/${enc(p)}:/children?$top=200`)

const top = await children(base)
if (top.some((i) => i.folder && /^(Videos|Study Materials)$/i.test(i.name))) {
  let vn = 0, vb = 0, dn = 0, db = 0
  for (const sub of top.filter((i) => i.folder)) {
    console.log(`\n[${sub.name}/]`)
    for (const i of await children(`${base}/${sub.name}`)) {
      console.log(`  ${i.name} | ${(i.size / 1e6).toFixed(1)} MB | ${i.file?.mimeType ?? 'folder'} | ${i.createdDateTime.slice(0, 10)}`)
      if (i.file) { if (/video/.test(i.file.mimeType ?? '')) { vn++; vb += i.size } else { dn++; db += i.size } }
    }
  }
  console.log(`\nvideos ${vn} (${(vb / 1e9).toFixed(1)} GB), other files ${dn} (${(db / 1e6).toFixed(0)} MB)`)
} else {
  for (const i of top) console.log(i.name, i.folder ? `(folder, ${i.folder.childCount} items)` : `${(i.size / 1e6).toFixed(1)} MB`)
}
