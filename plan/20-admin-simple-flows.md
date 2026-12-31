# 20. Admin, designed again from the jobs

Version 2, 2026-12-20. Replaces version 1 of the same day. **Status: built 2026-12-20; not yet live. PROGRESS.md lists what differs from this plan and how to switch it on.**

Version 1 rearranged the screens we have. This one starts from what an admin has to get done, and only then decides the screens. What the code can already do was used as a fact check (§8), not as a starting point. Names and numbers in the sketches are made up.

## 1. What an admin actually does

| How often | The job | What they need in front of them |
|---|---|---|
| Daily | "I paid, let me in" | The screenshot, the amount, which batch |
| Daily | "I can't log in" or "I can't see the video" | The **reason**, and the button that fixes it |
| After every class | Put the recording and notes in front of the batch | That session, and the files waiting in SharePoint |
| Weekly | Chase people who have gone quiet | Who, since when, WhatsApp |
| Every new batch | Create it, let 20 people in, set the class times | One short form, one paste box |
| Rarely | Lessons, price, discount codes, website, team | Anywhere, as long as it is out of the way |

Two things follow from this:

- Almost every job is about **a batch** or **a person**. Those are the two places where work happens.
- Most jobs start with **something being wrong or waiting**. So each screen says what needs doing first, and shows the lists second.

## 2. Six rules for every screen

1. **The button sits next to the problem.** A row that says "Invited, not joined" has "Send again" on the same row.
2. **You never lose your place.** A student, an add form or a file check opens as a panel over the list. Close it and you are where you were. Never a panel on top of a panel.
3. **Say the result on the button.** "Give access to 17 people", not "Submit".
4. **Undo instead of "Are you sure?"** Ask first only for refunds, suspending someone, and cancelling a certificate.
5. **Fold what is fine, show what is not.** Eight finished sessions are one line. The one without a video is open.
6. **One word per thing.** Batch, Session, Student, Files, Access. Never enrol, whitelist, topic, cohort or grant.

Also on every screen: works with the keyboard and on a phone, buttons at least 44 px tall, a status always has words and not only a colour, errors appear beside the field and keep what was typed.

## 3. The menu: 18 items become 6

```
Home        what needs you today
Batches     sessions, recordings, files, classes, who is in it
Students    everyone: paid, invited, finished
Payments    to check · all payments · discount codes
Course      the lessons every batch shares, and the price
Settings    website · contact · team · how students pay · sign-up · activity · my account
```

Search (Ctrl K) finds a person by name, email or phone and opens them directly. Each staff role sees only what it may use.

**Home** is one list, worked through on the spot:

```
Needs you (5)
  Ravi K paid ₹42,000, 2 hours ago                             [ Check ]
  3 new files for Batch 5 in SharePoint                        [ Review ]
  Vikram S was invited 5 days ago and has not joined           [ Send again ]
  Yesterday's Batch 5 class has no recording yet               [ Add ]
  4 students' access ends this week                            [ Extend ]

Running now
  CEAP Batch 5    17 students    next class Thu 7 pm
  CEAP Batch 4    17 students    13 sessions
```

## 4. The batch page

The unit of a batch is the **session**. A class, its recording, its files and who came are one thing to an admin, so they are one row. Today they are on three different pages.

Students and sessions sit side by side, both visible, with no tabs. On a phone they stack.

```
CEAP Batch 5                   8 Jan to 8 May 2027 · access ends 8 Nov 2027 · Edit

Needs you    3 new files in SharePoint [ Review ]    2 not joined [ Send again ]

SESSIONS                            [ + Add ]  |  STUDENTS  17             [ + Add ]
                                               |  Search
 Sessions 1 to 8          all ready    Show    |  Vikram S    Invited 5 days ago
 9  IAM roles      Mon 1 Feb                   |                        [ Send again ]
10  Networking     Thu 4 Feb, 7 pm             |  Meera J     Access ended  [ Extend ]
                   Teams link set     Change   |  Anita D     Studied today
11  Load balancers Mon 8 Feb, 7 pm             |  Ravi K      Studied yesterday
                                               |  … 13 more
```

Open a session and everything about it is there: name, date and link, recording (play, replace, hide), files (add, remove, reorder), who came. Tick several students to move, extend, message or remove them together.

Below the two lists, folded: **How this batch is doing** (who studied this week, where people stop). It replaces the separate Progress page.

### New batch

One short form. No wizard, because on the first day a batch usually has no recordings to add.

```
New batch
 Name          [ CEAP Batch 5  ]
 Runs          [ 8 Jan 2027    ] to [ 8 May 2027 ]
 Access ends   [ 8 Nov 2027    ]   for everyone you add to this batch
 Start with    (•) Nothing yet   ( ) Copy sessions and files from  [ Batch 4 ▾ ]
                                                   [ Create batch ]
```

It opens the batch page, where the empty lists are the next steps: **Add students**, **Add sessions from SharePoint**, **Set class times** (days, time, link, how many). Any order, stop any time. Copying reuses the videos; nothing is uploaded twice.

## 5. Adding videos and files from SharePoint

Batch 4 already has a tidy folder: `CEAP-Batch4`, with `Videos` and `Study Materials`. So the admin should not have to browse and tick. They **link the folder to the batch once**, and the app sorts the files into sessions.

```
Add to CEAP Batch 5                        Folder: CEAP-Batch5 · Change

 [x] Session 1  Cloud basics      video 412 MB [Play]   slides · notes
 [x] Session 2  IAM               video 388 MB [Play]   cheat sheet
 [x] Session 3  Networking        video 401 MB [Play]   no files

 Not sure where these go
 [ ] pricing-table.xlsx           put under  [ choose a session ▾ ]

 Already in the batch: 5 files    Show
                             [ Add 3 sessions and show to 17 students ▾ ]
                                                  Add but keep hidden
```

- Files are matched by session number, then by name. The admin can change any match before adding.
- **Play** comes before adding, because some earlier recordings showed private screens.
- Adding returns at once. Each row then says *Copying*, *Getting ready*, *Ready*, or *Failed* with *Try again*. A video appears to students by itself when ready.
- Word, PowerPoint and Excel files become PDFs so they open on screen.
- Later, files dropped into the folder show up as "3 new files" on the batch and on Home. **Nothing reaches students without one press.**
- The same panel can take **Teams recordings** (matched to a session by the class date), a file from the computer, or a link.

## 6. Giving access

### Many people at once

The same panel opens from a batch, from Students and from Home. From a batch, the batch is already filled in.

```
Add students to CEAP Batch 5                        access until 8 Nov 2027 · Change

 Paste emails, or rows from Excel (email, name, phone)
 ┌────────────────────────────────────────────────────────────┐
 └────────────────────────────────────────────────────────────┘
 9   have an account          get access now
 6   are new                  get an invite email
 2   are in Batch 4           [ Move to Batch 5 ▾ ]   they stop seeing Batch 4's recordings
 1   looks wrong              anita@gmial.com → anita@gmail.com   [ Fix ]
                                              [ Give access to 17 people ]
```

Every address is accounted for before the button is pressed, and fixed in the same place.

### The invite is a key

The email holds a **personal link**. The student opens it, chooses a password and is in the batch. No code, and no signing up with a different email by mistake. The admin can also copy the link and send it on WhatsApp. It works once, for 14 days, and "Send again" makes a fresh one.

### One person

The student panel starts with **one sentence that answers "can they get in?"** and the one button that fixes it.

```
Vikram S                                                    [ WhatsApp ]
vikram@… · 98765 43210 · Edit

 Invited 5 days ago, has not joined.       [ Send invite again ]  Copy link

ACCESS       CEAP · Batch 5 ▾ · until 8 Nov 2027 ▾              Remove access
CAN SEE      8 recordings · 15 files, after joining            Show list
PAYMENTS     None here. Added by your team
STUDY        Nothing yet
CERTIFICATE  Not earned yet
HISTORY      invited 30 Jan by the team                         Show more

Suspend account
```

People who have not joined get the same panel. Once someone studies, the same lines fill in: "6 of 24 sessions, 3.5 hours, 4 of 5 classes". Click any value with ▾ to change it there.

The sentence is chosen by the first line that is true:

| The app sees | It says | Button |
|---|---|---|
| Suspended | Account suspended | Let them back in |
| Payment waiting | Paid ₹42,000, waiting for you | Check payment |
| Invite email failed | The invite could not be delivered | Fix the email · Copy link |
| Invited, no account | Invited 5 days ago, has not joined | Send invite again |
| Account, invite not used | Signed up, but access is not switched on | Switch it on |
| Account, no course | Has an account, no access | Give access |
| End date passed | Access ended on 3 Dec | Extend |
| Access, no batch | Can open the course, sees **no class recordings** | Choose a batch |
| Ends within 7 days | Access ends on Friday | Extend |
| Nothing for 7 days or more | Has not studied for 12 days | WhatsApp |
| None of these | All good. Studied today | none |

The **Students** list uses the same sentences: name, batch, sentence, button. It opens on "Needs help", with "Everyone" and a batch filter beside it. "Show list" under Can see names each recording and, if one is missing, why.

### Someone who paid

Check payment opens as a panel: screenshot, amount due, amount sent, and **which batch they join** (filled in with the batch now taking students). The "I can see this money in my bank" tick stays. Approving gives access and the batch in one press, then shows the next payment.

## 7. Where everything goes

| Today | Goes to |
|---|---|
| All students, Add students, Invited | Students |
| Certificates | The student. Search by certificate number stays in the search box |
| Live classes, attendance | The session, on the batch page |
| Class recordings, study files, SharePoint import | The session, on the batch page |
| Progress | The batch ("How this batch is doing") and the student |
| Payments to check, Orders, Discount codes | Payments |
| Payment setup, Name and logo, Contact, Team, Sign-up, Activity, My account | Settings |
| Shared lessons, quizzes, price | Course |

Old addresses redirect. An academy that sells courses without batches gets the same page for the course itself.

## 8. What is wrong underneath today

Found by reading the code. A new layout alone would not fix these.

| Problem | What it causes |
|---|---|
| Approving a payment sets no batch | A student who **pays** sees no class recordings until someone adds them to a batch |
| Pasting someone who already has the course or an invite skips them | They are reported as "already had the course" but are **not** put in the batch you chose |
| Access needs a confirmed email | With the email code switched off in Settings, invited people sign up and get nothing |
| No "send invite again" | The only way is to remove them and add them again |
| The end date depends on who you add | Left empty, an invited person gets the batch end plus 6 months; a person with an account gets the course's own length, or no end |
| Removing access and giving it back starts a new record | Their progress goes back to zero, so "Undo" must bring back the old record |
| The two-step code is asked in the middle of a job | It should be asked once, when staff enter the admin |
| The app can watch one folder only, and that is the Teams recordings OneDrive | Batch 4's SharePoint folder was brought in by a script, not by the app |

## 9. Build order

| Step | What you get | Database |
|---|---|---|
| **0. Fix the holes** | Paid students get a batch; pasting moves people; one end-date rule; send invite again; two-step code once at the start | Small change |
| **1. Student** | Students list and student panel with the sentence and button, invited people included | None |
| **2. Batch and access** | New batch form, batch page, add-students panel, invite link | Invite link, phone on an invite, access end on a batch |
| **3. Sessions and SharePoint** | Session rows, linked folder, matching, play before showing, progress per file | Folder link and "show when ready" |
| **4. Home, Payments, menu** | Work list on Home, payment panel, short menu, redirects | None |

Each step works on its own. Step 0 is worth doing even if the design changes.

**Done when**, timed with someone who has never seen it:

- A new batch with 20 pasted people is ready in under 3 minutes.
- A class recording and its notes are in front of the batch in under 1 minute of the admin's time.
- "Why can't Vikram see the video?" is answered in under 15 seconds, without leaving the screen.

## 10. Choices made, change any of them

1. **Folder:** each batch has its own SharePoint folder, named like `CEAP-Batch5`. If the team will not keep to that, the panel opens on folder browsing instead.
2. **Moving batch:** the student sees only the new batch's recordings, as today.
3. **Access end:** one date per batch, filled in as 6 months after the batch ends, which is the rule for invited people today. A student given their own date keeps it when the batch date changes.
4. **New files:** never shown to students by themselves, unless staff switch a batch to add new videos by itself (added 2026-12-31: off by default, shown or hidden).

## 11. To check on the live site first

- The SharePoint and Mux keys are on the live server, and the batch folders can be read from there. The folder was read on 16 Dec, from a computer, not from the live site.
- The scheduled job that finishes videos is running on Hostinger. Without it, "Getting ready" never ends. As a backup, opening the batch page should also check.
- Whether the email code is on (Settings, Sign-up and checkout). Until the invite link is built, it must be on before inviting anyone.

A clickable mockup of the batch page, the SharePoint panel and the student panel should come before step 1, in the look of `plan/mockups/admin-v19.html`.
