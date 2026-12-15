# Next session: videos live first, invites last

Written 2026-12-15. Paste or @-mention this file at the start of a new chat. Facts below were true on that date; check anything marked "verify" before relying on it.

## The order (decided by the owner)

1. **Make the class videos live** (first).
2. **Then send the invites to the 7 waiting learners** (last). Do not send them before the videos are live.

> **Missing context:** the owner also mentioned "the earlier URL thing" to continue tomorrow. That conversation is not in the session this file was written from, so nothing about it is recorded here. Add one line below describing it before you start.
>
> URL thing: _(owner to fill in)_

---

## 1. Make the videos live

Background: the client's Teams class recordings sit in one SharePoint site (about 30-40 hours, 20-30 students). The app imports them into Mux and shows them as class-recording topics. Mux plays them with signed playback so they are hard to download.

What is built and pushed (see `plan/19-hostinger-and-go-live.md`, recordings section):
- Auto import from SharePoint to Mux as **hidden** class-recording topics, with Show / Hide for staff (commit e02865c).
- Class recordings have a Mux playback ID option, signed ticked by default (commit 2d3b5ce).
- Cron endpoint `/api/cron/recordings`. It stays off until `RECORDINGS_SITE_URL` and `RECORDINGS_ACADEMY` are set.
- A test clip already played in the app through Mux. The Mux account and environment (`finops-training`, Production) exist; the four `MUX_` keys are in `apps/academy/.env.local`.

What is still open (verify each, state may have moved):
- **Real SharePoint access is waiting on the client.** A Microsoft 365 admin (Global or Privileged Role Administrator) must give the Azure app "FinOps Trainings Email SMTP" the Graph application permission `Sites.Selected` with admin consent, then grant it `read` on the recordings site. The person granting site access must be a member of that site. The step images for the client are in `dist/connect-part-1.png`, `dist/connect-part-2.png` and `dist/lines-to-copy.txt`.
- **Hostinger env vars** to set in hPanel, then restart: `RECORDINGS_SITE_URL`, `RECORDINGS_ACADEMY`, `MUX_TOKEN_ID`, `MUX_TOKEN_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY`, and check the three `AZURE_*` and `CRON_SECRET` are there. (Verify which are already set.)
- **Upload the newest zip.** `dist/academy-hostinger-autoimport.zip` had not been uploaded as of 2026-12-14. Rebuild with `SKIP_BUILD=1 bash scripts/hostinger/bundle.sh` (Node 22 first on PATH) if the code changed, zip `dist/hostinger`, upload in hPanel Deployments. **This same redeploy also ships the new invite email and its icons (step 2).**
- **Cron job** in hPanel: `GET https://finopstrainings.com/api/cron/recordings` every 10-15 minutes with `Authorization: Bearer <CRON_SECRET>`.
- Real SharePoint to Mux import is untested against the real site. It was tested with a fake SharePoint plus the real database and Mux.
- After import, topics are hidden. Staff review them and use Show to publish. "Videos live" means: imported, checked, shown, and a learner account can play one.

Done when: a real recording plays for a learner account on finopstrainings.com.

## 2. Then send the invites (last)

State of the learner list (dev Supabase project `wifusvvxthehuyvxsskq`, the one the live site uses):
- Tenant `01a2116c-940a-79a7-acad-bf58ccfe6dd9`, course CEAP "CloudCadre Elite Architect Program" `01a21339-3cea-778d-b818-4aad4482dd21`.
- **7 people are on the list as "waiting", no end date, no invites queued:**
  cloudarchitect.sachingb@gmail.com, patilpooja2523@gmail.com, ayushkulkarni014@gmail.com, nikhilshinde1823@gmail.com, anuragnalawade033@gmail.com, lakshmikantdeshpande3329@gmail.com, harshalmagar28112002@gmail.com
- 2 more were in the owner's paste but already have active CEAP access, so they were skipped: ghogareabhishek4440@gmail.com, pratiknarkhede2003@gmail.com.
- They were added straight into `access_whitelist` with the service key (not through the admin page), with `added_by` = the owner's member id and a `learner_list.added` audit entry.
- A waiting person gets access when they sign up and confirm their email, or at their next log in. So they can already get in without an invite if they find the site; the invite is only the email telling them.

The invite email (built, pushed, not yet deployed):
- Design: `plan/mockups/email-v20.html`, **variant A (the pass)**, written as "we" (an organisation email, not personal). Code in `packages/core/src/notifications/render.ts` (`inviteEmail`, `inviteFacts`), data wired in `privileged/outbox.ts`. Commit 9d821f6.
- The facts card is data-driven: "Nothing to pay", "No end date" or "Access until <date>", delivery mode, lesson count (CEAP shows "Live classes" and "21 lessons").
- Icons are PNGs in `apps/academy/public/cloudcadre/brand/email/`; they load from the live site, so **the site must be redeployed before real invites go out** or the images break.
- The header shows the display name from branding, which is "CloudCadre". Change it in admin if the owner wants "FinOps Trainings by CloudCadre".
- Test mails were sent to the owner twice (the old plain version and this one); the second used attached images because the site did not have them yet. Ask for another test after the redeploy.

How to send them:
1. Redeploy (see above) and confirm the email icons load, e.g. open `https://finopstrainings.com/cloudcadre/brand/email/wallet.png`.
2. Confirm the outbox cron runs: hPanel Cron every 1-5 minutes, `curl -fsS -H "Authorization: Bearer <CRON_SECRET>" https://finopstrainings.com/api/cron/outbox` (plan/19 §6). Without it nothing is sent.
3. Queue one `outbox_events` row per person: `event_type = 'whitelist.invited'`, `aggregate_type = 'course'`, `aggregate_id` = the CEAP course id, `payload = {"email": "<address>"}`, with the tenant id. This is what `queueListInvites` does. Queue them only at the moment of sending: events older than 2 days are skipped.
4. The sender only mails people whose row is still "waiting", so anyone who already joined is skipped on their own.
5. Mail goes out through Microsoft 365 SMTP (Azure app token). `scripts/check-mail.mjs` tests the connection.

Done when: 7 invites show as sent in `message_deliveries` and the owner has seen one arrive.

## Things to keep in mind

- Work on `main`, commit and push straight to origin/main. No worktrees, no feature branches.
- Do not send anything to real learners without the owner saying go.
- The live site still runs on the **dev** Supabase project. Production Supabase, legal pages, payments and the other launch blockers are in `plan/19-hostinger-and-go-live.md` and `PROGRESS.md`.
- Client-facing text says "we" for the organisation's emails; personal explainer images say "I" (`INFOGRAPHIC-STYLE.md`).
