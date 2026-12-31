# 21. Playbook: fill a new batch with videos and study files, test it, then invite the students

Written 2026-12-21 from the real run for **Batch 11**. Use it at the start of a new chat for **Batch 12**, **Batch 13** and later ones: one chat per batch, so no chat gets too long. Paste or @-mention this file and say which batch.

The tools are in `scripts/batch-onboarding/`. They are the same ones used for Batch 11, made reusable. The temporary scripts from that day are gone; these are the keepers.

## 0. The short version

1. The user sends a **screenshot** of the SharePoint folder for the batch (the path at the top of the screenshot is what matters).
2. You **list** the folder and report what is in it.
3. You **check the app**: does the batch exist, who is on its invite list.
4. You write a **plan**: every video becomes a topic, every study file goes under the right topic. A **dry run** shows the plan against the real folder. **The user approves it.**
5. You **apply** it (topics, files, Mux), then **settle** until every new video is ready, then **verify**.
6. You add **one temp email** to the batch and send **only that** invite. **The user signs up and tests.**
7. **Only when the user says it works**, you send the invites to all real students and check that each one went out.

Three gates need the user's word: the plan (4), the test (6 to 7), and "send to all" (7). Never skip one.

## 1. Things that are already true (checked 2026-12-21)

| Fact | Detail |
|---|---|
| App, DB | The academy app (`apps/academy`) on the client's Hostinger, `https://finopstrainings.com`. Cloud Supabase project (the dev one) in `apps/academy/.env.local`. One academy (tenant), one course: **CloudCadre Elite Architect Program (CEAP)** |
| Course months (course sections) | `Cloud basics: AWS, Azure and Linux`, `FinOps and cloud costs`, `Automate and ship`, `Design, defend, get hired`. The plan file names months by **title**, so no ids are needed |
| SharePoint | Site `https://cloudcadretech.sharepoint.com/sites/Website-Content-FinOps`, library Documents, folders `finops/courses/CEAP/CEAP-Batch<N>/{Videos,Study Materials}`. Folders exist for Batch1, 2, 3, 4, 10 (on 2026-12-21) |
| Access to SharePoint | The client's own Azure app. Keys `RECORDINGS_AZURE_TENANT_ID/_CLIENT_ID/_CLIENT_SECRET` in `apps/academy/.env.local`. Read access works (Sites.Read.All or broader). If it says "sign-in failed", the client secret has probably expired |
| Videos | Mux (account env `finops-training`), keys `MUX_*` in `.env.local`. Signed playback, basic 1080p. Storage is about **$0.003 per minute per month**; the free credit is $20 a month. About 120 hours were stored after Batch 11, so check the Mux bill before a big import |
| Email | Sent by the app's own email worker (outbox) from the user's Microsoft 365 mail. Invite = personal link `https://finopstrainings.com/join/<token>`, works 14 days, one per person |
| Who sees what | Migration 40: a topic or file with a `batch_id` is seen **only** by students of that batch. Staff see all. So topics added for one batch never show to another |
| Batches today | `CEAP Batch 4` (3 real students and test accounts), `Batch 10` (content loaded 2026-12-31 from CEAP-Batch10: 35 topics, 35 files; no students yet), `Batch 11` (**done**, 10 real students invited), `Batch 12` and `Batch 13` (empty, each has about 11 addresses on the invite list that were **never mailed**), `Batch xyz` and `Oct 2026 batch` are test leftovers |

## 2. Step by step

Use Node 22. The shell's default `node` is v20 and `supabase-js` does not run on it:

```bash
cd /home/akshay/Projects/work/cloudcadre-main
export N22=~/.local/share/fnm/node-versions/v22.23.5/installation/bin/node
export E=apps/academy/.env.local
D=scripts/batch-onboarding
```

### Step 1. Read the screenshot and list the folder

The screenshot shows a path like `Website-Content-FinOps > Documents > finops > courses > CEAP > CEAP-Batch1`. Everything after `Documents` is the folder path.

**Confirm which app batch it is for.** The SharePoint folder number is **not** the app batch number: the user said "batch1 = batch11" and meant exactly that. When the number in the screenshot and the number the user names differ, repeat the mapping back once ("SharePoint CEAP-Batch1 goes into app Batch 11, right?") unless they already said it plainly. There is no `CEAP-Batch11`, `Batch12` or `Batch13` folder yet; look at what exists first.

```bash
$N22 $D/list-folder.mjs $E finops/courses/CEAP                      # which batch folders exist
$N22 $D/list-folder.mjs $E finops/courses/CEAP/CEAP-Batch1          # every video and study file, with totals
```

Tell the user, in short groups: how many videos and how much GB, how many study files, the topics you can see, and anything odd (see step 3). Do not paste 80 file names; group them.

### Step 2. Check the app

```bash
$N22 $D/invites.mjs $E "Batch 11" status
```

It shows the batch's invite list: each address, joined or waiting, the access end date, and whether an invite mail was sent. Report: does the batch exist, how many students are on its list, whether anyone was ever mailed.

- **Students may already be on the list** (Batch 11, 12 and 13 were added by the user in the admin on 20 Dec). Ask for a student list **only if the list is empty**. Never invent addresses.
- The batch must exist in the app (admin, Batches). Creating one is the user's job in the admin, unless they ask you to.
- Note the **access end date**. Rows added in the admin have none. The test address the script adds gets 6 months. Tell the user and ask once if they want a common end date; do not change their rows without being asked.

### Step 3. Write the plan

Copy `scripts/batch-onboarding/plans/batch-11.mjs` to `plans/batch-12.mjs` (and so on). Keep its shape: `BATCH_NAME`, `SOURCE_FOLDER`, `SITE`, `MONTHS`, `TOPICS`, `BATCH_FILES`, `SKIP`.

**Rules that gave a good result for Batch 11:**

- **One video = one topic** (type `live`). Study files go **under** the topic they belong to, as downloads shown on the topic page.
- **Match files to topics by subject**, not by file name alone. Take the session numbers in file names with care: Batch 1 had two "Session 12"s (VPC and FinOps), two sessions numbered 11 (EFS 1 and 2) and a gap at 3 and 21. Never trust a number alone; read the whole name.
- **Months.** Put each topic in the month that fits: AWS and Azure basics in the first, FinOps in the second, IaC/automation (Terraform, CloudFormation) in the third, interviews and careers in the fourth. Order inside a month by class date (the date is in Teams file names; otherwise the upload date).
- **Titles for students.** Numbered core sessions: `Session 4: Azure fundamentals`. Everything else: a plain name without a number (`FinOps session 3: RFI and RFP`, `Interview preparation (26 Sep)`). Two parts of one class: `..., part 1` / `..., part 2`. A guest speaker: `Guest session by Ashish, part 1`. Fix the typos in the file names (Scalling, Pirvate), drop `[1]`, `_` and the extension. If you cannot tell what a video is about, name it honestly from the file name; do not guess the content.
- **Study file titles.** `Slides: Amazon S3`, `Creating an S3 bucket`, `FinOps: interview questions and answers`. Word, PowerPoint and Excel files are turned into PDF so they open on screen; PDFs and pictures stay. They are **not** downloadable by default.
- **The same document twice** (a `.pptx` and a PDF of it with the same name): add only the PDF and list the other in `SKIP`.
- **Files with no matching video**: put them in `BATCH_FILES` (one "Batch files" topic at the end of the first month). A topic with no video and no clear subject is better than a wrong match.
- **Real client data stays out.** Open the odd files (unnamed `png-*.png`, spreadsheets, "Customer ... report" decks, anything marked CONFIDENTIAL) before placing them. Dashboard screenshots, Trusted Advisor exports and cost reports of real customers go in `SKIP`, and you tell the user why at the plan gate (Batch 12 held back 11 files this way).
- **Videos with no subject in the name** (Teams `Meeting Recording` files): title them by date only, e.g. `Class recording (5 Sep)`, and tell the user.
- **Every file must be placed once**, in `TOPICS`, `BATCH_FILES` or `SKIP` (`SKIP` also takes a duplicate video). The script stops and lists any that are not, or any that are named twice. Files you leave out on purpose are printed.
- The plan only describes **what the user sees**. It does not delete or change anything in SharePoint.

### Step 4. Dry run and the user's approval (**gate 1**)

```bash
$N22 $D/import-batch.mjs $E $D/plans/batch-12.mjs dry
```

It reads only. It checks the plan against the real folder, and for every video says **REUSE Mux "..."** or **new upload to Mux**. A video is reused when a video of exactly the same size is already in Mux (the client's folders overlap: Batch 1's files were the same recordings as earlier OneDrive imports). Reuse is free and instant; new uploads cost Mux storage.

Show the user: topics per month, which files sit under which topic, reused vs new (with GB), and the Mux cost. **Wait for their OK.** (After an apply, a dry run reports "all reused" because the batch's own videos now exist. That is expected.)

### Step 5. Apply, settle, verify

```bash
$N22 $D/import-batch.mjs $E $D/plans/batch-12.mjs apply   > /tmp/apply.log 2>&1     # a few minutes
$N22 $D/import-batch.mjs $E $D/plans/batch-12.mjs settle                             # repeat until "still preparing 0"
```

- `apply` creates the topics (a new video's topic stays **hidden** until Mux finishes), copies the study files, and hands new videos to Mux (Mux fetches them from SharePoint itself). It **refuses to run if the batch already has topics**, so nothing is added twice. The home network sometimes drops (`ENETUNREACH`); the script retries by itself. If it stops halfway, find the half-made topic (it has no files), delete **only that lesson row in that batch**, and run again. Never delete a Mux video that other topics reuse.
- `settle` asks Mux whether each new video is ready; ready ones become visible. 26 videos (9 GB) took about 3 minutes. If one says failed, tell the user which and offer to retry it.
- **Verify** by reading the database (supabase-js over HTTPS with the service key works; the direct Postgres host sometimes gives `ENETUNREACH`): number of topics, all shown, number of files, no file not ready, months and order right. Report per month with counts, like the Batch 11 summary.

Then say what you did **not** do: you did not watch the videos. Tell the user the interview, resume and "career" recordings are the most likely to show private screens (two Batch 4 ones did: a personal details sheet, a Gmail inbox). They should look before real students do.

### Step 6. Test with a temp email (**gate 2**)

Ask the user for **one temp email address** (a disposable inbox they control). Then:

```bash
$N22 $D/invites.mjs $E "Batch 12" test temp@example.com      # adds ONLY this address to the batch and queues its invite
bash $D/send-outbox.sh                                        # sends it ("sent":1)
```

`test` refuses to queue if the outbox already holds other mail, so no real student can get a mail by accident. Confirm in the delivery log that exactly **one** mail went out and to whom.

Tell the user to open the mail, press the button, choose a password, then sign in and check:
1. the course page shows the right months and topics, in order;
2. a topic with files (open a PDF and a slide deck turned into PDF);
3. play one reused video and one new video, ideally also on a phone;
4. **no topics from other batches** (for example Batch 4's "Session 1: Basics of cloud computing").

When they say they have signed up, check it from the database:

```bash
$N22 $D/invites.mjs $E "Batch 12" check temp@example.com
```

You should see: invite `claimed`, an account, one active enrolment **in this batch**, `lessons_total` equal to the number of videos (the "Batch files" topic is optional and not counted). Report it, then **wait**. If the user finds a problem, fix it and let them test again.

### Step 7. Send to the real students (**gate 3**)

Only when the user clearly says the test is fine and to send:

```bash
$N22 $D/invites.mjs $E "Batch 12" status               # who is waiting, who was mailed before, access end dates
$N22 $D/invites.mjs $E "Batch 12" queue-waiting         # queues one invite per WAITING address
bash $D/send-outbox.sh                                  # 5 per run: repeat until it prints "claimed":0
$N22 $D/invites.mjs $E "Batch 12" status               # every real student should now show "invite mail: sent ..."
```

- Read the `status` output first and tell the user the number you are about to mail. The temp address is already `claimed`, so it is not mailed again.
- `queue-waiting` warns if someone already received an invite earlier; they get a fresh link.
- A second run printing `"claimed":0` while all show `sent` is fine: the live site's own mail cron may have sent some of them in the meantime. Check that each address shows **one** sent mail, not two.
- Report the list of addresses mailed and the count. Offer to check back in a day: who joined, who did not. "Send again" on the batch page in the admin sends a fresh link to those who have not joined. Mail to Outlook and Gmail can land in spam.

## 3. Rules and gotchas

- **Never mail real students before gate 2 passes.** Do not use `queue-waiting` before the user has tested and said go. Never email an address you were not given or did not find on the batch's invite list.
- **Work on `main`, no worktrees**, no branches (the user's standing rules).
- **Node 22 only** for these scripts. If `next build` or anything else was run on Node 20, see PROGRESS.md.
- **The outbox must be empty** before queueing. The scripts check; do not bypass it. The sender takes 5 mails per run. Mail older than 2 days is skipped by the worker, so send soon after queueing.
- **Reused Mux videos are shared** between topics and batches. Deleting a topic never deletes the video; do not delete a Mux asset or a `media_assets` row of a video unless you have checked that no other lesson uses it.
- **Titles are from file names**, not from watching. Say so. Do not claim content you have not seen.
- **Do not change SharePoint** (the app's Azure access is read-only for this work) and do not publish a link to the files.
- The built-in admin flow also exists (batch page, link the folder, add sessions, plan/20 §5), but its automatic matching is weaker on these folders (repeated session numbers, odd names). The hand-made plan is the reason the topics are sorted well. Use the admin screen only if the user asks for it.
- The Mux free credit is small. Batch 11 added 26 new videos (about 48 hours, about $9 a month); with the earlier recordings that is a little over $20 a month. Tell the user the new GB and cost at gate 1, as the script prints it.

## 4. How to talk to the user

The user is the builder of this client product, writes informal English and wants **guided next steps**. Keep updates short and plain: what you checked, what you found, what you need from them. Use small tables for counts and months, not long file lists. At each gate say clearly **what you are waiting for** and what you will do after. Do not repeat work already done in the chat. If the user said "forget batch 10 for now", that kind of instruction stands until they say otherwise.

## 5. What happened for Batch 11 (2026-12-21), for reference

| Step | Result |
|---|---|
| Screenshot | `CEAP-Batch1` (the user then said "batch1 = batch11"; an earlier screenshot of `CEAP-Batch10` was set aside) |
| Folder | 39 videos (14.4 GB), 46 study files (97 MB) |
| App | Batch 11 existed, empty, with 10 real addresses already on its invite list, never mailed |
| Plan | 39 topics in 3 months + a "Batch files" topic; 42 files placed, 4 duplicate decks skipped |
| Mux | 13 videos reused (same size as earlier imports), 26 new (9.3 GB); all ready after about 3 minutes |
| Test | Temp address `becesow692@datingbomb.com` added with 6 months access, one mail sent, user signed up, DB showed claimed, active, in Batch 11, 39 lessons |
| Real students | The user said "all good" and asked to mail the real list; 10 invites sent 2026-12-21 08:55 UTC, one each, all `sent` |
| Left open | The real students' rows have **no access end date** (the test row has 6 months). The test address is still enrolled in Batch 11 (remove it if the user wants). Batch 12 and 13 invites are on their lists, unmailed |

## 6. Prompt to start a new chat

> Read `plan/21-new-batch-playbook.md` and follow it for **Batch 12**. I will send the SharePoint folder screenshot next. Stop at the three gates and wait for my word.

(Then send the screenshot.)
