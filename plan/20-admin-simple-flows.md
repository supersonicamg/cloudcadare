# 20. Admin: one batch page, one student page (plan, not built)

Written 2026-12-20. **Status: waiting for the owner's approval. Nothing here is built yet.**

## The problem

The admin is arranged by **database table**, not by **the thing you are working on**. One student is spread over:

| To do this | You go to |
|---|---|
| Add them | Add students |
| See that they have not joined | Invited, not joined (they have no page at all) |
| Courses, batch, end date, progress | Their student page |
| Put them in a batch | Their page, or the batch page |
| Check their payment screenshot | Payments to check |
| Their orders | Orders |
| Their certificate | Certificates |
| What recordings they can see | Nowhere |

A batch is the same: students on the batch page, videos on the course page, study files on each topic's page, classes under Live classes, and SharePoint files cannot be picked at all.

## The rule

**Two places hold the work: the Batch page and the Student page.** Everything about a batch is on its page. Everything about a person is on theirs. Every other screen is a list that opens one of these two. No tabs inside them: one page, top to bottom.

## Menu: from about 16 items to 6

```
Home          what needs doing today
Batches       ← classes, recordings, files, who is in it
Students      ← everyone, including invited and unpaid
Courses       the lessons every batch shares (changed rarely)
Money         payments to check · orders · discount codes · setup
Settings      website, contact, team, sign-up, activity, my account
```

Gone as separate items: Add students, Invited, Certificates, Live classes, Progress. Each becomes a part of a batch or a student. Old addresses redirect.

## Flow 1: a new batch, three steps

```
[ + New batch ]

 1 Batch        2 Content        3 Students
 ───────
 Name        [ CEAP Batch 5            ]
 Starts      [ 8 Jan 2027 ]
 Access ends [ 8 Jul 2027 ]   (used for everyone added to this batch)
                                             [ Next ]
```

Step 2 is the SharePoint picker (flow 2). Step 3 is pasting emails (flow 3). Both can be skipped, and both are the same panels you find on the batch page later. The end screen says in one line what is true now: "Batch 5: 8 recordings, 15 files, 12 students with access, 5 invited."

The course question appears only when there is more than one course.

## Flow 2: add videos and files from SharePoint

```
Add from SharePoint
CEAP  ›  CEAP-Batch4  ›  Videos                      [ Month 1 ▾ ]

 [ ] Select all in this folder
 [x] ▶ Session 1 - Cloud basics.mp4            412 MB
 [x] ▶ Session 2 - IAM.mp4                     388 MB
 [ ] ▶ Session 3 - Networking.mp4              Already in Batch 4
 [x] 📄 Session 1 - slides.pptx                → under Session 1 ▾
 [x] 📄 Session 2 - cheat sheet.pdf            → under Session 2 ▾

 [x] Show to the batch as soon as each video is ready
                                   [ Add 4 items to CEAP Batch 5 ]
```

- Browse folders, tick files. Videos become class recordings. Other files become study material.
- Study files are matched to a session by name; you can change the match before adding. A file with no session goes to "Batch files".
- Office files are turned into PDF on the way in (SharePoint does the conversion), so they open on screen.
- Progress is shown per file. A video that is still processing says "Preparing" and appears by itself when ready.
- A file already used by another batch can be added again without uploading it twice.
- New Teams recordings can still arrive automatically. Those stay **hidden until you look**, because past recordings had private screens in them.

## Flow 3: students, in bulk

```
Add students to CEAP Batch 5
┌──────────────────────────────────────────┐
│ paste emails, one per line (name optional)│
│ or load a CSV                             │
└──────────────────────────────────────────┘
 17 ready: 9 have accounts (access now), 8 will be emailed an invite
                                          [ Give access to 17 ]
```

Then the batch shows every person with a status you can act on:

```
 Name                Status              Last studied
 Anita Sharma        Has access          Today
 vikram@…            Invited 2 days ago  –      [ Send again ] [ Copy message ]
 Ravi Kumar          Access ended        3 Dec  [ Extend ]
```

## Flow 4: one student, one page

```
Vikram S · vikram@… · 98765 43210            [ WhatsApp ]  [ Copy sign-in steps ]
● Invited, not joined yet                    [ Send invite again ]

ACCESS    CEAP · Batch 5 ▾ · until 8 Jul 2027 ▾      [ Remove access ]
CAN SEE   8 recordings · 15 files                    [ Show list ]
PAYMENT   ₹42,000 screenshot sent 2 days ago         [ View ] [ Approve ]
PROGRESS  6 of 24 topics · 3.5 h · 4 of 5 classes
CERTIFICATE  Not earned yet
HISTORY   invited → joined → paid → finished Session 3 …
```

- Invited people get the same page as everyone else.
- Change batch, end date, payment or access here, without leaving.
- "Can see" answers "why can't this student see the video?": it lists each recording and, if hidden, the reason.

## What has to be built

| Part | New work | Database change |
|---|---|---|
| Student page holds everything, invited included; one Students list | Join what exists; send an invite again | None |
| Batch page holds students, content, classes; three-step New batch | Mostly moving existing forms | None |
| SharePoint picker | Browse one folder; import chosen videos and files; show when ready | None expected |
| Shorter menu | Remove old pages, add redirects | None |

## Order of work

1. Student page and Students list (the biggest complaint).
2. Batch page and New batch, with bulk emails.
3. SharePoint picker.
4. Menu clean-up.

Each step is usable on its own. A clickable mockup of the batch page, picker and student page comes first, if the owner wants to see it before it is built.

## Things that can get in the way

- **The sign-up email code must be on** (Settings → Sign-up and checkout). While it is off, invited people do **not** get access by themselves. It was turned off during testing; check the live site.
- The picker needs the SharePoint keys on the live server, and they must be able to read the folder chosen. The automatic import reads a OneDrive folder; the batch folders are on the Website-Content-FinOps team site. Both need checking on the live site.
- "Show when ready" needs the recordings schedule (cron) running on Hostinger, which is not confirmed. Without it, opening the batch page checks and shows what is ready.
- A student is in one batch of a course at a time (unchanged).
