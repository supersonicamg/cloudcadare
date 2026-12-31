# 19. Replacing the old finopstrainings.com (Hostinger) and going live

Written 2026-12-09. The old site is a Next.js app on the client's Hostinger Business plan (hPanel), deployed from GitHub. The new site is this repo's academy app. This page is the runbook. Dokploy on the owner's VPS ([17](17-deploy-dokploy.md)) stays the fallback if Hostinger cannot run the app.

## 1. What was found (checked 2026-12-09)

| Fact | Consequence |
|---|---|
| Old site: Next.js, `server: LiteSpeed`, `platform: hostinger`, shows as a "Web app" in hPanel, served from `91.108.107.123` (the apex and `www` both) | The new site can run on the same plan as a second Node.js web app, so **the DNS records do not have to change at cutover** |
| **Nameservers are Namecheap's** (`dns1/2.registrar-servers.com`), not Hostinger's | DNS records are edited at **Namecheap**. hPanel access alone cannot change DNS |
| **Mail is Microsoft 365**: MX `finopstrainings-com.mail.protection.outlook.com`, TXT `MS=ms50792326`, SPF `v=spf1 include:spf.protection.outlook.com -all` | Never touch MX or the `MS=` record. Resend needs its own DKIM records, and SPF must be **merged** (one SPF record only) |
| Old sitemap lists `/`, `/about`, `/contact` and more | Redirect the old URLs that have no equivalent (§8) |

## 2. What was tested here (so you know what is and is not proven)

- `next build` of the academy is green on **Node 22**. On Node 20.17 (this machine's default) it fails inside Tailwind/`magic-string`, and that failure leaves a cache that keeps failing on Node 22 until `apps/academy/.next` is deleted (PROGRESS, "Starting `next dev` on Node 20 poisons the dev cache"). **Always build with Node 22.**
- `scripts/hostinger/bundle.sh` builds and assembles `dist/hostinger/` (63 MB: the standalone server, its traced `node_modules`, `.next/static`, `public`, and a root `server.js` launcher).
- That folder was started with `node server.js` from its own root with only `PORT` set: public files and static files return 200; with the dev Supabase project's variables `/`, `/about`, `/courses`, `/login`, `/sitemap.xml` all return 200 for `cloudcadre.localhost`, with no server errors. Without Supabase variables pages return 500 (`Missing env SUPABASE_URL`), as expected.
- **Not tested:** Hostinger's own runner (Passenger/LiteSpeed). Its memory limit, how it sets `PORT`, and the exact hPanel field names are unverified; the field names below are from the usual hPanel layout and may differ slightly.
- The launcher forces `HOSTNAME=0.0.0.0`. A host that sets `HOSTNAME` to its own name (this machine does) would otherwise make the server listen only on that name.

## 3. Two ways to put the app on Hostinger

**A. Upload a prebuilt bundle (try this first).** Build on your machine, upload the folder, no build on Hostinger. Avoids the monorepo and the build's memory use.

```bash
export PATH=~/.local/share/fnm/node-versions/v22.23.5/installation/bin:$PATH   # Node 22
bash scripts/hostinger/bundle.sh
cd dist/hostinger && zip -qr ../academy-hostinger.zip . && cd ../..           # dist/ is git-ignored
```

In hPanel: **Websites → Add website → Node.js Apps → Upload your website files**, choose the zip. The "Review build settings" screen only offers `npm run <script>`, so the bundle carries its own root `package.json` (`build` does nothing, `start` runs `node server.js`). Set: Framework preset **Next.js** is fine or "Other", Node **22.x**, **Root directory `.`** (it auto-detects `apps/academy`, which is wrong), Build command **`npm run build`** (the no-op), Package manager **npm**, Output directory leave as is, start `npm run start` / entry file `server.js`. GitHub deploy is disabled on this account ("temporarily disabled while managing clients"), so B below is not available. Checked here: after `npm install` on a copy, `npm run start` still serves the pages (npm leaves `node_modules/.pnpm` alone).

**B. Hostinger builds from GitHub** (needs the Hostinger GitHub app authorised on the private repo `supersonicamg/cloudcadare`). Branch `main`, Node **22**, package manager pnpm, install `pnpm install --frozen-lockfile`, build command `bash scripts/hostinger/bundle.sh`, **Entry file `dist/hostinger/server.js`**. Use this only if A works and you want deploys on every push; the build may hit the plan's memory limit, in which case stay on A.

**How hPanel treats the upload (from its build log, found by trying):** it extracts the zip, runs `npm install` and `npm run build` at the root (so the bundle has no `workspace:*` dependencies and a no-op build), checks that `.next` exists, and, because it "detects Next.js standalone server output", **copies `.next/standalone` to its own `nodejs/` folder and runs `nodejs/server.js`**. So the entire running server lives inside `.next/standalone` (launcher `server.js`, `apps/academy`, `node_modules`), and nothing in it may point outside that folder (an earlier version with a stub that did `require('../../server.js')` crashed with "Cannot find module" and the site answered 503). Checked here by simulating those steps: unzip, `npm install`, `npm run build`, copy `.next/standalone` to a `nodejs/` folder elsewhere, run `nodejs/server.js`: pages, static files and public files return 200. If hPanel offers a non-Next.js preset, either layout works.

Updating the site later with A: rebuild, re-zip, upload again, restart. Keep the zip name and `BUILD.json` (commit hash and time) so you can tell which build is live.

## 4. Environment variables (hPanel → the app → Environment variables)

```
NODE_ENV=production
BASE_DOMAIN=academy.finopstrainings.com
SITE_URL=https://finopstrainings.com
SUPABASE_URL=https://<production ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
AZURE_TENANT_ID=
AZURE_CLIENT_ID=
AZURE_CLIENT_SECRET=
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
EMAIL_FROM_ADDRESS=no-reply@finopstrainings.com
CRON_SECRET=<openssl rand -hex 32>
PLATFORM_NAME=CloudCadre
EDUCORE_DOMAIN_MAP={"finopstrainings.com":{"tenantId":"<uuid>","slug":"cloudcadre","planeId":"pooled-1","frontend":"default","status":"active"},"www.finopstrainings.com":{"tenantId":"<uuid>","slug":"cloudcadre","planeId":"pooled-1","frontend":"default","status":"active"}}
```

- **`BASE_DOMAIN` must NOT be the domain visitors use.** `parseHost` (`packages/tenancy/src/host.ts`) treats the base domain itself as the platform's marketing address and `www.<base>` as a reserved platform name, and answers "This address isn't an academy" **before it looks at the map**. Found live on 2026-12-09 with `BASE_DOMAIN=finopstrainings.com`. Use an unused name such as `academy.finopstrainings.com`; then `finopstrainings.com` and `www.finopstrainings.com` count as custom domains and are looked up in `EDUCORE_DOMAIN_MAP`. (Mail links and the sender address do not use it: `SITE_URL` and `EMAIL_FROM_ADDRESS` do.)
- `frontend` is the tenant's `frontend_template_key` (`default` for CloudCadre; the look comes from the branding theme `aurora`), not the theme name.
- **One line, valid JSON** for `EDUCORE_DOMAIN_MAP`. Take `tenantId`, `slug` and `frontend` from the production project (`public.tenants`). Add the temporary `…hostingersite.com` host as a third entry while testing (the app only serves hosts it can map: the bare apex shows "This address isn't an academy" otherwise).
- **Leave `UPSTASH_REDIS_REST_*` unset** (the map above is then used; only listed hosts are served).
- **Never set `EDUCORE_FAKE_GATEWAY`.**
- `SITE_URL` decides canonical tags, the sitemap, share previews **and, since this change, every link inside emails and certificate verify links** (`tenantOrigin` in `apps/academy/lib/outbox.ts` now uses it). Without it those links would point at `cloudcadre.finopstrainings.com`, which nobody has set up.
- Mux and video-server variables only if used. The nginx video service of 17 §8 cannot run on shared hosting; host videos on YouTube/Mux, or on the VPS at `videos.finopstrainings.com` (a DNS record at Namecheap, a separate service).

### Class recordings from SharePoint (optional)

**Batch folders (automatic adding).** Needs `RECORDINGS_ACADEMY`, the Microsoft keys, the two Mux token keys, `CRON_SECRET` and the job in step 2; `RECORDINGS_SITE_URL` is not needed for it. Then on each batch: **Add from SharePoint**, link its folder, and under "Add new videos from this folder by itself?" choose shown or hidden. Only videos that arrive after that are added (at most 5 a run), with the study files that came with them; a file that changed in the last 10 minutes waits. The job's answer lists what it did under `folders`.

The single recordings folder below is off until `RECORDINGS_SITE_URL` and `RECORDINGS_ACADEMY` are set. Then also add `MUX_TOKEN_ID` and `MUX_TOKEN_SECRET`, and check `CRON_SECRET` is there (`RECORDINGS_FOLDER` is optional). The Microsoft app needs the Graph application permission `Sites.Selected` with admin consent plus `read` on that one site, or `Sites.Read.All`. If it is not the app in `AZURE_*` (recordings in another Microsoft 365 tenant), set all three `RECORDINGS_AZURE_*`. A OneDrive works too: use `https://<tenant>-my.sharepoint.com/personal/<user>` as the site and always set `RECORDINGS_FOLDER`.

1. Restart the app, open the course in admin, and under **Class recordings from SharePoint** choose the month and press **Turn on**. **Check now** imports at once (5 files a run).
2. Schedule `GET https://<academy address>/api/cron/recordings` every 10 to 15 minutes with the header `Authorization: Bearer <CRON_SECRET>`.
3. Each recording arrives as a topic hidden from students. Open it, watch it, press **Show**.

What was imported is remembered on the video's row (`media_assets.metadata`), so replacing or deleting a topic does not bring the file back. Code: `packages/core/src/media/{recordings,sharepoint,mux-api}.ts` and `privileged/recordings.ts`.

## 5. Scheduled mail

hPanel → **Advanced → Cron jobs**, every minute (if the plan limits frequency, every 5 minutes is acceptable):

```
curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://finopstrainings.com/api/cron/outbox >/dev/null
```

Without it receipts and certificate mails stay queued and unpaid UPI orders are not cancelled.

## 6. Production data and settings (before the first real visitor)

1. **A production Supabase project**, not the dev one (`wifusvvxthehuyvxsskq` holds test data and archived courses). From `packages/db`: `npx supabase link --project-ref <ref>` then `npx supabase db push` (every migration, through `…38_b4_topics_fold_fix`). Create the tenant (slug `cloudcadre`, theme `aurora`) and the owner (14 §2 step 3, `scripts/set-password.mjs`).
2. **Supabase Auth** (14 §2 step 4): email provider on, **"Confirm email" off**, phone and social off, minimum password 8, TOTP on, **Site URL `https://finopstrainings.com`**, redirect URLs include it and the temporary host. Review the sign-in rate limit: all sign-ins come from the Hostinger server's IP.
3. **Mail through Microsoft 365** (the client's Azure app registration; no DNS change, SPF already covers Outlook). It sends over SMTP with an OAuth token: the Azure app has the Office 365 Exchange Online **application** permission `SMTP.SendAsApp` (checked 2026-12-10), and `no-reply@finopstrainings.com` must be a real mailbox. Check it from this repo with the values in `apps/academy/.env.local`: `node --env-file=apps/academy/.env.local scripts/check-mail.mjs you@example.com`. `SMTP_USER` is not needed (the app signs in as `EMAIL_FROM_ADDRESS`). The client secret expires (Azure shows the date): renew it before then or mail stops. Without working mail, new learners cannot sign up (the 6-digit code is emailed).
4. **Staff MFA**: set `security.require_mfa_for_sensitive` to true for the production tenant; the owner enrols TOTP at `/admin/security`.
5. **Payments** (decide before launch, real Razorpay has **never been called**, PROGRESS "Not verified" 000): either run in **coupon/UPI-only mode** (`tenant_settings.commerce.online_payments = "off"`), or test Razorpay with **test keys** end to end (create order, pay, webhook `https://finopstrainings.com/api/webhooks/razorpay/<tenant id>`, refund) before saving live keys. The page refuses a live account with a test key.
6. **Content**: CEAP exists with four sections but **no price, no lessons, no batch** in the dev project. Re-create or copy it, set the price (owner gives it), upload or link lessons, and attach the 13 loose PDFs ("needs a look").

## 7. What blocks launch, and what does not

**Blocks** (a real visitor would see it):
- **No privacy policy, terms or refund policy pages exist** in the app. The site takes sign-ups and money, so these are needed (the owner or the client supplies the text; Razorpay also asks for them).
- **Placeholders listed in [15 §17](15-design-and-ux-guide.md)**: invented program numbers and drawings (the ₹1,84,000 bill, lab counts), the "12 Jan" batch date, the certificate image that still prints "CloudEdufy", unconfirmed About-page numbers ("2,000+", "5,000+"), company logos used without permission, "Vinod Sir". Either the owner confirms or those blocks are removed.
- Mail (§6 step 3) and one tested payment path (step 5).

**Does not block:** the learner shell being in the older look (guide v12), Mux, GST invoices, console MFA, the console app itself.

## 8. Cutover runbook (about 30 minutes, a quiet hour)

**Two days before:** at Namecheap lower the TTL of the apex and `www` A records to 300 seconds (not strictly needed if the IP never changes, but harmless). Tell the client the time.

**Before:** the new app runs on its temporary Hostinger address, with the checks in §9 passed. Export the Namecheap records (screenshot) and take an hPanel backup of the old site.

1. **Maintenance page on the old site** (optional, for the minutes of the switch): `scripts/maintenance-image/maintenance.png`; put it in the old repo as a static page on a branch Hostinger deploys, or skip it if the switch is quick.
2. In hPanel, **remove `finopstrainings.com` and `www` from the old web app** and **add them to the new one**; enable SSL for both (the certificate can take a few minutes). Because both apps sit on the same server and the A records already point at it, nothing changes at Namecheap.
3. If the Hostinger UI does not allow moving the domain between apps directly, change the old app to its temporary address first, then attach the domain to the new app.
4. Change the new app's variables if they differ (they should already be final) and restart it.
5. Supabase Site URL and redirect URLs are already `https://finopstrainings.com`; Razorpay webhook URL points at the final domain.
6. Smoke test, then watch for an hour: §9.

**Rollback (any time in the first two weeks):** move the domain back to the old app in hPanel. The old app is untouched and its code is still in GitHub. Do not delete it, do not cancel anything for two weeks.

**After:**
- Redirects for old URLs without an equivalent (`/contact`, any others from the old sitemap) go in `redirects()` in `apps/academy/next.config.ts` (exact paths only, as the three existing ones), then rebuild and re-upload.
- Search Console: add the property if it is not there, submit `https://finopstrainings.com/sitemap.xml`, check the share preview on WhatsApp.
- Restore the TTL to 3600. Downgrade or cancel the old app after two weeks.

## 9. Checks (on the temporary address first, then again after cutover)

- [ ] `/`, `/about`, `/courses` (redirects to the one program), `/pricing`, `/login`, `/sitemap.xml`, `/robots.txt` load; no console errors
- [ ] Sign up with a new email: the code arrives (check spam), the learner reaches the dashboard
- [ ] Owner signs in, enrols MFA, opens `/admin`
- [ ] A coupon or test-payment checkout completes; the receipt mail arrives within a few minutes (this proves the cron job)
- [ ] A certificate's verify link opens on `https://finopstrainings.com/verify/…` (not a subdomain)
- [ ] A lesson with a video and a PDF plays on a phone
- [ ] Email from the Microsoft 365 mailboxes still sends and receives (MX untouched)
- [ ] Link preview of `https://finopstrainings.com` on WhatsApp shows the banner

## 10. If Hostinger cannot run it

Symptoms: the app does not start, runs out of memory, or the cron job cannot be scheduled often enough. Then deploy the root `Dockerfile` with Dokploy on the owner's VPS ([17](17-deploy-dokploy.md)) with the same variables, and this time **change the A records at Namecheap** for the apex and `www` to the VPS address (lower the TTL first; keep MX and TXT). Everything in §4 and §6 carries over unchanged.
