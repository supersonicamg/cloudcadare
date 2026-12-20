# 15 · Design and UX guide (CloudCadre) — version 13

> **Who this is for:** any AI agent or developer building a CloudCadre screen.
> Read it fully before any UI work. It is the single source of truth for how CloudCadre looks, reads and moves.
>
> | | |
> |---|---|
> | **Guide version** | **13**, 2026-12-05: the "In motion" study-platform look, built around one program. New font (Figtree), rounded shapes, light surfaces, and motion that shows what the learner does |
> | **Reference build** | [`plan/mockups/home-v15.html`](mockups/home-v15.html) with **Hero 1 · Four months** (`#h=1`). Its toolbar also has Hero 2 and Hero 3: those were **not** picked, ignore them. Check widths with the toolbar (**Desktop / Tablet 820 / Phone 390**) |
> | **Scope** | The **public marketing pages**: home first, then `/pricing`, the program page, `/courses`, "page not found", plus the shared header and footer. The **learner area, checkout and sign-in keep version 12** ([archive](archive/15-design-and-ux-guide-v12.md)) until they get their own approved mockup (§17). The **admin** takes its tokens and components from [`mockups/admin-v19.html`](mockups/admin-v19.html) (built 2026-12-20; styles in `apps/academy/app/[tenant]/admin/admin.css`). Its navigation no longer follows the mockup: since 2026-12-20 it is a sidebar grouped by job (`_components/sections.ts`), never tabs inside tabs |
> | **Replaces** | Version 12 (dark header and hero, Hanken Grotesk 400/600, 3px radius, almost no motion), archived at [`plan/archive/15-design-and-ux-guide-v12.md`](archive/15-design-and-ux-guide-v12.md) |
> | **History** | §19 lists every version and the mockup behind it; §20 the decisions |
>
> When a rule here is unclear, copy what `home-v15.html` (hero 1) does. Where an older mockup disagrees on **visuals**, this guide wins. Older mockups are still valid for **structure** of screens not redesigned yet.
>
> **Port status (2026-12-05):** the **home page, header and footer are ported** (`packages/themes/aurora/src/home.tsx`, `home-client.tsx`, `diagrams.tsx`, `topics.tsx`, `mk.css`; copy in `apps/academy/lib/aurora-content.ts`). `/pricing`, the program page, the catalog (only shown with two or more programs) and "page not found" are ported too, with the version 12 structure and version 13 tokens (§16 step 5). **`/about` is ported (2026-12-06)** from `mockups/about-v18.html`, direction 1 "The bridge" with the grouped companies wall: `about.tsx`, `about-client.tsx`, `.mk-about` in `mk.css`, copy in `auroraAbout` (`lib/aurora-content.ts`), logos in `apps/academy/public/cloudcadre/clients/`.

---

## 0. The rules that override everything else

1. **It is a study platform, not a corporate site.** The page shows what a learner *does*: the app they put on three clouds, the bill they cut, the pipeline they run, the lab they type. Show the work, don't describe it.
2. **One program.** For the first months CloudCadre sells only **CEAP**. The home page sells that one program. No search, no topic catalog, no learning paths, no "browse" until a second program exists (owner, 5 Dec 2026).
3. **Clear in 5 seconds.** From the first screen a visitor can say what this is (a 4-month program), what they will learn and what they leave with. The H1 names the outcome in plain words.
4. **No timetable, no price, no batch date on the home page.** They live on `/pricing` and the program page. "Join the program" leads there (owner, 5 Dec 2026).
5. **Motion with a job.** Every animation shows something true about the program (a bill going down, a pipeline running, a lab being typed) or proof (numbers counting up, real learners sliding by). Decorative motion is banned (§2). Every self-moving thing can be paused, and all of it stops under reduced motion (§9).
6. **One filled button per view.** Everything else is an outline button or a text link.
7. **Real proof beats claims.** The 15 real placements are the strongest content. Real faces, real packages, real employer logos.
8. **Every section is its own region.** Two sections that touch never share a background (§4).
9. **Human-made, not AI-made.** Nothing from the banned list (§2).
10. **Two jobs on every marketing page:** (a) see the program or join it, (b) WhatsApp a real person.
11. **Honest.** Never promise a job. Mark every invented number, name, photo or line as a placeholder in code comments and in §17.
12. **Phone and tablet are designed, not shrunk** (§8). Nothing may overflow sideways.

---

## 1. Product context

- **CloudCadre** is a cloud training academy, the first client of the EduCore platform. The site is themed by `packages/themes/aurora`.
- **It sells one program:** the **CloudCadre Elite Architect Program (CEAP)**: 4 months, live online, AWS, Azure, Google Cloud, FinOps, Terraform, Docker, Kubernetes and CI/CD, ending with a capstone, mock interviews and CV help. More programs may come later; with two or more, the catalog returns (`catalogLink` in `lib/catalog.ts`).
- **Brand:** the logo reads "FinOps Trainings by CloudCadre". The program is "CloudCadre Elite Architect Program" or "CEAP". Never "CloudEdufy". Don't put "CEAP" as a tag above the H1 (owner: looks AI-made).
- **Audience:** Indian learners: freshers, IT support, testers, sysadmins, developers, career switchers. Many read English as a second language.
- **The real edge is FinOps.** 9 of the 15 real placements are FinOps roles. Month 2 is FinOps and its drawing (the bill going down) is the most concrete one.
- **Money:** ₹ with Indian grouping (`toLocaleString('en-IN')`: ₹1,84,000), LPA for packages.
- **Real data:** 15 placements (name, photo, package, role, company) and employer logos in `apps/academy/lib/aurora-content.ts` and `apps/academy/public/cloudcadre/logos/`. Confirm each learner's consent before launch.

---

## 2. Banned: what makes a page look AI-made or childish

Version 13 allows more than version 12 (rounded shapes, pill buttons, 700 headings, motion). These are still banned:

| Banned | Use instead |
|---|---|
| Gradient text, aurora or blurred colour blobs, glow, neon | Flat solid colour. The logo's gradient stays inside the logo |
| Glassmorphism, frosted panels, cards that overlap other content, stacks of decorative cards | Solid surfaces. The hero story card is one raised card on its own column, not over text |
| Fake dashboards, fake charts, progress rings as decoration | A code-drawn drawing of what the learner builds (§11). A terminal only shows the real command of a real lab (§10.8) |
| Pulsing dots, "live" badges, avatar stacks, "10,000+ students" bars | Pulsing is allowed in exactly two places: the dot in the active month tab and the "Live" label inside the month 1 drawing |
| Eyebrow or kicker labels above the H1 | Let the H1 say it |
| Monospace or letter-spaced ALL-CAPS labels | Sentence-case labels. Monospace only inside a terminal screen |
| Emoji | Nothing, a real logo or a drawn icon. A "✓" character is fine |
| Arrows inside buttons ("Join →") | The verb is enough |
| Several filled buttons competing | One filled button per view |
| Weight 800 or more, huge radii on everything, pastel rainbows | The radius and weight scales in §6 and §7; topic tints only in the tools row |
| Highlighter bars on headline words, two colours in one headline | One colour per headline |
| Swooshes, waves, diagonal stripes, 3D shapes, confetti | Straight edges |
| Paragraphs, benefit lists, "What you get" blocks | Units: a drawing, icon or face + a big value or title + one line |
| Stock photos of "a fresher" as persona cards | Real people only |
| Quick-reply chips, tool chips with borders as decoration | Tool logos in tinted tiles (tools row only) |
| Reveal-on-scroll for whole sections (fade-up of every block), parallax, scroll-jacking | Only the specific "starts when seen" effects in §9 |
| Hover effects on things you can't click | Hover only on links and buttons. One exception: the tool logos nudge in the tools row |
| Anything that moves by itself and can't be stopped | A pause button or pause on hover/focus (§9) |
| Hamburger menu | A visible row of 4 links on tablet and phone (§8) |
| AI-generated photos of people | Real CloudCadre people; stock only as a marked placeholder |
| Grey "image goes here" boxes | A real stand-in, marked as placeholder |

**The opposite also fails.** A plain, text-heavy page was rejected again and again (v10, v12 "corporate"). Life comes from what moves and what is real, not from decoration.

---

## 3. The core pattern: show the work

Every unit on a marketing page is one of these:

| Unit | Picture | Value or title | Line |
|---|---|---|---|
| Month (hero story card, program panel) | A code-drawn drawing or a timeline of tool logos | Month title: "A smaller cloud bill" | "Month 2 of 4 · 8 labs", "You build: …" |
| Fact | A 2px blue rule | A big counted number: "34" | "labs a mentor checks" |
| Step (how you learn) | A drawn icon in a circle | "Get it checked" | One sentence |
| Lab | A terminal that types the lab's command | Lab title | "AWS · Month 1 · 25 min", "A mentor checks it" |
| Learner | A real face | "₹27 LPA" | Name, role, company logo |

**Text budget:** one H2 per section, at most one line under it, at most 15 words per unit line. The full syllabus lives in a PDF and on the program page.

---

## 4. Page structure and surfaces

Sections are full-width bands. Content sits in a `1360px` wrapper (§7).

| Surface | Colour | Use |
|---|---|---|
| **White** | `#FFFFFF` | Header, facts strip, how you learn, FAQ |
| **Sky** | `#EEF3FF` | Hero, learners |
| **Paper** | `#F4F6FA` | Program, labs, footer |
| **Blue** | `#0057FB` | The closing call-to-action band only |

**Rhythm:** touching sections never share a surface. The header (white, 1px bottom rule) touching the sky hero is fine.

**Home page order (v15):**

| # | Section | Surface | Job |
|---|---|---|---|
| — | Sticky header (+ link row ≤ 900px) | white | Navigate, WhatsApp, Log in, Sign up |
| 1 | Hero: H1, one line, "Join the program" + "See the 4 months"; the **story card** plays months 1 to 4 (§10.3) | sky | Say what this is; show it moving |
| 2 | Facts strip: 5 counted numbers + "Tools you'll use" row (§10.4) | white, bottom rule | Size of the program at a glance |
| 3 | The program, month by month (`#program`): month tabs + timeline panel (§10.5) | paper | What you learn and build |
| 4 | How you learn: 4 steps that light up in turn (§10.6) | white | How it is taught (never when) |
| 5 | Practise in real cloud labs (`#labs`): 4 lab cards with typing terminals (§10.7) | paper | Prove it is hands-on |
| 6 | Where our learners work now (`#learners`): counted stats + single-row marquee (§10.8) | sky | Prove it works |
| 7 | Questions before you join (`#faq`): FAQ + "Ask on WhatsApp" (§10.9) | white | Remove doubts |
| 8 | Closing band: "Ready for the four months?" + "Join the program" (§10.10) | blue | Last call to act |
| — | Footer (§10.11) | paper | |

**Not on the home page:** search, topic catalog, learning paths, a timetable or "your week", the fee, the batch date or "next batch", seat counts, a trainers section, a phone action bar (§8).

**Other marketing pages** keep their version 12 structure until redesigned, moved to the version 13 tokens (§5–7), header and footer:
- `/pricing`: H1 "Pricing" → batch ticket (date, week, fee) → questions about paying + WhatsApp. This is where when and how much are answered.
- Program page `/courses/ceap`: unchanged structure; the date and fee live here and on `/pricing`.
- `/about` (§10.13): goal hero with the bridge card, numbers, three rules, timeline, people, companies in labelled rows, closing band.

---

## 5. Colour

Palette: **ink navy + logo blue**, with sky and paper surfaces.

| Token | Hex | Use |
|---|---|---|
| `--ink` | `#0C1226` | Headings, strong text, outline buttons, FAQ top rule |
| `--body` | `#3B4257` | Body text and lead lines |
| `--muted` | `#5D6479` | Labels, meta, small print (lightest text allowed) |
| `--acc` | `#0057FB` | The one filled button, the active month tab, timeline lines and nodes, active step, counted stats, the closing band, the focus ring |
| `--acc-h` | `#0047D1` | Filled button hover |
| `--sky` | `#EEF3FF` | Sky surface; "You build" boxes; icon circles |
| `--paper` | `#F4F6FA` | Paper surface |
| `--tray` | `#F1F4FA` | The month tab tray and the pause button in the story card |
| `--tile` | `#EEF1F7` | Image placeholders, empty bar tracks (`#E3E8F3` for bar tracks) |
| `--rule` | `#DFE3EC` | Hairlines, card borders |
| `--term` | `#0E1424` | Terminal screens; text `#C8D1E8`, prompt `#6FE3FF`, success `#7EE2A8` |
| Success | `#0B6B3D` on `#E2F6EB`; tick `#0B8A4F`; live dot `#12A150` | Results inside drawings ("You save ₹59,500 a month", "4 of 4 pods ready", "Ready for interviews"), done month ticks |
| Waste | `#B54708` on `#FFF4E5` | Only the waste rows in the month 2 drawing |
| WhatsApp | glyph in ink | Header icon, FAQ and closing links |

**Tool tints** (tools row only, tile background + logo colour): AWS `#FFF1DB`, Azure `#E3F0FB`, Google Cloud `#E4F3E8`, FinOps `#E5EDFF`, Terraform `#F0E8FA`, Docker `#E1F1FC`, Kubernetes `#E7EEFC`, CI/CD `#FDE9EA`.

**Rules:** neutrals and sky carry most of the page; blue marks the one action and the thing that is active or moving. Text contrast at least 4.5:1. White on blue passes; ink on the white button in the blue band passes.

**Platform tokens:** set CloudCadre's tenant branding (`tenant_branding.tokens`) to primary `#0057FB`, primaryFg `#FFFFFF`, bg `#FFFFFF`, fg `#0C1226`, muted `#F4F6FA`, border `#DFE3EC`. Don't edit the platform defaults in `packages/ui/src/tokens.ts`.

---

## 6. Type

**One family: Figtree. Weights 400, 600, 700.** 700 only for the H1, H2, big numbers and the month tab names. No 800. Monospace only inside terminals (`ui-monospace, SFMono-Regular, Menlo, monospace`). In the app load Figtree with `next/font`.

| Role | Size | Weight | Line height | Letter spacing | Use |
|---|---|---|---|---|---|
| **Display** | `clamp(40px, 5.2cqi, 72px)` | 700 | 1.03 | −0.035em | The H1, one per page |
| **H2** | `clamp(28px, 3cqi, 42px)` | 700 | 1.1 | −0.03em | Section titles, the closing band |
| **Number** | `clamp(34px, 3.4cqi, 48px)` facts; 30px learner stats; 28px the bill total | 700 | 1.0 | −0.03em | Counted values |
| **Slide title** | `clamp(22px, 2cqi, 28px)`; 26px in the program panel | 700 | 1.2 | −0.02em | The month title in the story card and program panel |
| **H3** | `clamp(18px, 1.45cqi, 20px)` | 600 | 1.3 | 0 | Card titles, step titles, lab titles |
| **Lead** | `clamp(17px, 1.4cqi, 20px)`, max 46ch | 400 | 1.5 | 0 | The one line under the H1 or an H2 |
| **Body** | 17px (FAQ answers, questions in 600) | 400 | 1.55 | 0 | FAQ, app text |
| **Small** | 15px | 400 (600 for a name) | 1.45 | 0 | Card lines, "You build" lines, step text |
| **Label** | 14px (12–13px inside the month tabs) | 400 / 600 | 1.4 | 0 | Meta: "Month 2 of 4 · 8 labs", fact labels |

**Rules:** `text-wrap: balance` on Display and H2. Sentence case everywhere. Hierarchy = size + weight + colour together. The H1 is at most 8 words and names the outcome: **"Become a cloud engineer in 4 months."**

---

## 7. Layout, spacing and shape

| Thing | Value |
|---|---|
| Page | `max-width: 1440px`; content wrapper `max-width: 1360px`, side gutter `clamp(16px, 4cqi, 56px)` |
| Section padding | `clamp(56px, 7cqi, 104px)` top and bottom |
| Section head to content | `clamp(24px, 3cqi, 40px)`; head = H2 left, Lead under it, optional text link right |
| Gaps | 16px between cards (8–12px on phones) |
| Spacing | Multiples of 4 |
| **Radius** | Buttons and pills `999px`; the hero story card `24px` (20px phone); panels `20px`; step cards `18px`; tab tray `16px`, tabs `12px`; lab and learner cards `14px`; tool tiles `12px`; small rows `10px`; round icons and avatars `50%` |
| **Shadows** | Only on: the story card `0 1px 2px rgba(12,18,38,.06), 0 30px 60px -30px rgba(0,40,140,.45)`; the active month tab `0 12px 22px -10px rgba(0,87,251,.75)`; the active step and hovered lab card (soft, blue-tinted). Nothing else |
| Rules | 1px `--rule` borders; 1.5px ink top rule on the FAQ list; 2px blue left rule on each fact |

Grids use explicit counts: facts 5 → 3 → 2, steps 4 → 2 → 1, labs 4 → 2 → swipe row.

---

## 8. Responsive: components, not breakpoints

The page is a size container; layouts change at container widths **1100px, 900px and 560px**. Type and space are fluid (`clamp` with `cqi`). Check every screen at **1440, 820 and 390** wide: no sideways overflow.

| Component | Wide | ≤ 1100 | ≤ 900 | ≤ 560 (phone) |
|---|---|---|---|---|
| Header | Logo, 5 links, WhatsApp icon, Log in, outline "Sign up" | same | Links move to a **link row** of equal tabs (44px) under the header | Header 58px; WhatsApp icon hidden, "Log in" and "Sign up" stay, compact |
| Hero | Copy left, story card right (1fr 1fr) | same | One column: copy, then card (max 560px) | Buttons full width; card padding 10px, tab text 11/13px, slide min-height 350px |
| Facts | 5 numbers in a row; tools row beside its label | 3 + 2; tools label above the row | same | 2 per row; tools in a 2-column grid |
| Program | Tabs left (0.8fr), panel right (1.2fr) | same | Tabs in a row of 4 above the panel | Tabs 2 × 2; lab counts beside timeline items hidden |
| How you learn | 4 cards | 2 × 2 | 2 × 2 | 1 column, icon left of the text |
| Labs | 4 cards | 2 × 2 | 2 × 2 | Swipe row, card `78cqi`, snapping, next card peeking |
| Learners | Two marquee rows, 200px cards | same | same | 180px cards; caption and "Pause sliding" stacked |
| FAQ | Heading + WhatsApp left, questions right | same | One column | same |
| Closing band | Text left, actions right | same | Stacked | Button full width |
| Footer | 4 columns | same | 2 columns | 2 columns |

**Phone rules kept from version 12:** no hamburger; targets at least 44px; main buttons full width; hover styles only where there is a pointer (`@media (hover: hover)`); self-moving rows can be swiped and paused. The version 12 phone action bar ("Weekend classes · Join batch") is **not** on the version 13 home page (it named class times). The program page keeps its own bar.

---

## 9. Motion

Motion is part of the design now, with rules. The page must still read completely with no motion.

| Where | What moves | Timing | Trigger | Stop |
|---|---|---|---|---|
| Hero story card | Months 1 → 4 auto-advance and loop; each month's drawing builds in steps (§10.3) | **3.8s per month**; the drawing's last step lands by ~2.8s, so it never sits still for long | On load | **Pause button** in the card. It does **not** pause on hover (owner: hover-pause froze it while people read) |
| Slide change | New month slides in from 32px right, fades in | 0.5s, `cubic-bezier(.2,.8,.2,1)` | Each month | — |
| Facts | Numbers count up from 0; tool tiles pop in, 60ms apart | 1.1s ease-out | First time 40% visible | Plays once |
| Program timeline | Vertical line draws, items rise one by one | Line 0.9s; items 0.45s, 0.18s apart | First time visible, and on every tab change | Plays once per change |
| How you learn | Active step has a 3px bar filling; when full, the next step lights | 2.8s per step, loops | Only while the section is on screen | Hover pauses it |
| Lab terminals | Commands type letter by letter, output lines appear | 34ms a letter, 190ms a line, cards 250ms apart | First time visible | Plays once |
| Learners | One row of all 15 learners slides left, endless (the list is repeated once for the seam) | 120s a loop | On load | Hover, focus, the "Pause sliding" button |
| About: goal card | Two blocks (theory, the job); three planks land one by one and build a bridge; the learner crosses; a green "Ready for day one" pill appears (§10.13) | Pillars 0.1s, planks 0.65 / 1.25 / 1.85s, crossing from 2.6s (1.6s long), pill 4.4s | On load | Plays once, with a replay button. Not a loop |
| About: timeline | The line draws (across on a wide page, down on a narrow one); the four steps rise 0.22s apart | Line 1.2s / 0.9s; items 0.5s | First time 40% visible | Plays once |
| Buttons, tabs, cards | Colour change; lab cards lift 4px; month tabs nudge 4px right | 0.15–0.2s | Hover | — |

**Never:** parallax, fade-up of whole sections, bouncing on loop, motion that hides content until it plays (content must be in the HTML and readable if JavaScript fails).

**Reduced motion (`prefers-reduced-motion: reduce`):** nothing moves by itself. The story card shows month 1 with its drawing in the final state, no auto-advance and no pause button; tabs still switch months. Numbers show their final value, terminals show all lines, timelines are drawn, the learner rows become still rows you can scroll sideways, transitions are off.

---

## 10. Components (all in `home-v15.html`, hero 1)

### 10.1 Buttons and links
| Type | Look | When |
|---|---|---|
| **Filled** | Blue `#0057FB`, white 17px/600, 52px tall, pill, padding 0 26px; hover `#0047D1` | The one main action: "Join the program" |
| **Filled on blue** | White, ink text; hover `#E6EDFF` | Only in the closing band |
| **Outline** | 1.5px ink inset border, ink text, pill; fills ink on hover. Small: 42px | "Sign up" in the header, "Ask on WhatsApp" in the FAQ |
| **Text link** | 600, underlined (offset 5px, 1px) | "See the 4 months", "Full syllabus (PDF)", "Ask a question first" |

Labels are a verb plus an object. No arrows. "Join the program" leads to `/pricing` (where the date and fee are); never "Join the 12 Jan batch" on the home page. **Everything that can go deeper is a link:** each fact number, each tool, the "You build" box in the story card, each how-you-learn card, each lab card and the FAQ answers link to the part of the page or the page they are about (`#month-N` opens month N in the program section).

### 10.2 Header
White, sticky, 68px (58px on phones), 1px bottom rule. Logo mark (40px) + "FinOps Trainings" (600, 17px) over "by CloudCadre" (12px muted). Links: **Program, Labs, Learners, Pricing, About** (anchors on the home page, `/pricing`, `/about`). About took FAQ's slot on 2026-12-06; the FAQ stays on the home page and in the footer. A signed-out visitor sees the link of the page they are on marked (`aria-current`). Right: a 42px round WhatsApp icon button (1px rule ring), "Log in" (600), outline "Sign up". On phones the WhatsApp button hides but **"Log in" stays** (a learner must be able to sign in at any width, plan/16 §7).

### 10.3 Hero with the story card (the centrepiece)
- **Left:** H1 "Become a cloud engineer in 4 months." → Lead "One program, live online. Learn AWS, Azure, Google Cloud, FinOps and DevOps, build each of them in real labs, and finish with a capstone and mock interviews." → filled "Join the program" + text link "See the 4 months" (`#program`). No facts row, no class times.
- **Right, the story card:** white, radius 24, padding 14/14/18, the shadow in §7.
  - **Month tabs** (a `role="tablist"`): a tray (`#F1F4FA`, radius 16, padding 5, gap 6) of 4 tabs. Each tab: "Month N" (12px/600 muted) over the short name (15px/700 ink): **Three clouds, FinOps, DevOps, Capstone**.
    - **Active:** solid blue, white text, lifted 2px, blue shadow, a 7px white dot that pulses (1s), and a white 20% band that **sweeps left to right over 3.8s**: the time left. When the sweep ends, the next month opens.
    - **Done** (before the active one): "✓ Month N" in green `#0B8A4F`.
    - **Upcoming:** plain; hover `#E6EBF5`. Clicking any tab jumps there and restarts the sweep.
  - **Slide** (`role="tabpanel"`, min-height 366px): "Month N of 4 · X labs" (Label) and the month title (Slide title) on the left, the **pause button** on the right (36px round, `#F1F4FA`, pause/play icon, `aria-pressed`, label "Pause the months" / "Play the months"). Then the drawing (centred, max 420px wide). Then the **"You build"** box: sky, radius 14, flag icon in blue, "You build: …" (15px).
  - **The four drawings** (code-built, §11). Each step is a class added at a set time, so something moves the whole time:

| Month | Title / labs | Steps (ms after the slide opens) | You build |
|---|---|---|---|
| 1 | One app on three clouds · 12 labs | 100 AWS, Azure, Google Cloud logos pop in (120ms apart) → 650 three blue lines draw down → 1300 dark "Your app" box pops → 1650 blue dots flow along the lines into the app, endlessly → 2300 a green "Live" pill (pulsing dot) appears | One web app running on AWS, Azure and Google Cloud |
| 2 | A smaller cloud bill · 8 labs | Shows "Team "web", monthly bill ₹1,84,000" and a full blue bar → 250 waste row "web-2 · idle server −₹38,000" appears (amber) → 900 it is struck through and turns green, the bar shrinks, the total counts down to ₹1,46,000 (turns blue) → 1500 "db-old · unused database −₹21,500" appears → 2100 struck, total to ₹1,24,500 → 2750 green pill "You save ₹59,500 a month" | A cost review of a real bill, with the saving in rupees |
| 3 | Code to Kubernetes · 14 labs | Four stages dimmed: Push (CI/CD), Package (Docker), Build (Terraform), Run (Kubernetes) → 200, 750, 1300, 1850 a blue line with a glowing dot grows across and lights each stage (blue ring, lifts 3px) → 2450 "✓ 4 of 4 pods ready" | A pipeline that takes code all the way to Kubernetes |
| 4 | Design it, defend it | Five empty circles: Capstone designed, Defended to a panel, Mock interview 1, Mock interview 2, CV and LinkedIn reviewed → ticked one by one every 480ms from 300 → 2700 green pill "Ready for interviews" | A capstone you defend, then two mock interviews |

  - Month and drawing content comes from content keys, not hard-coded in the theme (§16).

### 10.4 Facts strip and tools row
- Five facts, each with a 2px blue left rule: big Number over a Label. **4** months, live online · **34** labs a mentor checks · **8** tools on the job ads · **1** capstone you defend · **2** mock interviews. Count up once when seen.
- Under a 1px rule: Label "Tools you'll use", then 8 tools: a 44px tile (radius 12) in the tool's tint with its logo, and the name (15px/600). AWS, Azure, Google Cloud, FinOps (drawn icon), Terraform, Docker, Kubernetes, CI/CD.

### 10.5 The program, month by month
- Head: H2 "The program, month by month", Lead "CEAP, the CloudCadre Elite Architect Program. Every month ends with something you built.", link "Full syllabus (PDF)".
- **Tabs** (left): white buttons, radius 16, 1px rule, padding 18/20: a 46px circle with the month number (sky/blue; active: blue/white), the month title (19px/700), "12 labs" or "Capstone and interviews" (14px muted). Active: blue border + 1.5px blue ring. Hover nudges 4px right.
- **Panel** (right): white, radius 20, 1px rule. Top: "Month N" + title (26px/700) left; meta right: labs, parts, project (24px/700 values). Then the **timeline**: one item per part: a 52px round node (white, 2px blue border, the tool logo or a drawn icon) + the part name (17px/600) + its lab count (right); a 2px blue line joins the nodes. Then the "You build" box.
- Parts: month 1 AWS core (5 labs), Azure core services (4), Google Cloud basics (3); month 2 How a cloud bill is made (2), Find the waste (3), Azure cost management (1), Budgets, savings plans and reports (2); month 3 Terraform (4), Docker (3), CI/CD (3), Kubernetes (4); month 4 Design a system for a real brief, Defend it to a panel, Two mock interviews, CV and LinkedIn review.

### 10.6 How you learn
H2 "How you learn", Lead "The same four steps for every topic, from your first AWS server to the capstone." Four cards (radius 18, 1px rule): a 52px sky circle with a drawn icon → "Step N" (Label) → title (H3) → one sentence (15px).
1. **Learn it live**: a working engineer teaches it in a live online class.
2. **Build it in a lab**: you do it yourself in a real cloud account.
3. **Get it checked**: a mentor reviews your lab and says what to fix.
4. **Rewatch any time**: every class is recorded and up the same night.

Active card: blue border and ring, lifts 4px, icon filled blue, a 3px blue bar fills along its bottom (§9). Never mention days or times.

### 10.7 Lab card
White, radius 14, 1px rule; hover lifts 4px with a soft shadow. Top: a terminal screen (`--term`, 13px mono, min-height 132px) showing the lab's real command and result (`$` prompt in cyan, results in green). Body: tool logo + "AWS · Month 1" + minutes on the right (14px muted) → title (H3) → "A mentor checks it" (Small). Four cards: Launch a web server on EC2 (AWS, M1), Find idle servers in a real bill (FinOps, M2), Write your first Terraform module (Terraform, M3), Deploy and scale an app (Kubernetes, M3).

### 10.8 Learners marquee
- H2 "Where our learners work now" with stats under it counted from the list: **15** learners placed · **12** companies · **₹29 LPA** highest package (blue, 30px/700, count up). Never an average.
- **One row** of all 15 learners sliding left (a second row repeated people on wide screens; owner, 5 Dec 2026), edges faded with a mask. Card: white, radius 14, 1px rule, 200px wide: square photo (`c_fill,g_face`) → "₹27" (22px/700) + "LPA" (14px muted) → name (15px/600) → role (14px muted, 2 lines reserved) → company logo (17px tall, max 92px) or the name in 600.
- Under it: "Packages are CTC per year, as shared by each learner." and a "Pause sliding" / "Play sliding" text button (`aria-pressed`). Each row is focusable and pauses on focus. Duplicated cards are `aria-hidden`.

### 10.9 FAQ and WhatsApp
Left: H2 "Questions before you join", Lead "A real person answers on WhatsApp.", outline "Ask on WhatsApp". Right: native `<details>`, all closed, 1.5px ink top rule, hairlines, "+"/"–". Six questions, answers at most 2 sentences: IT background, live or recorded, what happens in a lab, certificate, job guarantee (honest no), other courses ("Later, yes. For now we teach one program and put everything into it."). No question that gives class times, dates or fees.

### 10.10 Closing band
Blue band. H2 "Ready for the four months?" (white) + Lead "Live classes, real labs and a mentor who checks your work, start to finish." Right: white filled "Join the program" + white text link "Ask a question first" (WhatsApp). The one filled button of its view.

### 10.11 Footer
Paper. Logo + "Become a cloud engineer in 4 months." · Program (The 4 months, Labs, Learners, Pricing) · Company (About us, Our story, People, Companies) · Help (FAQ, Verify a certificate, Log in) · Contact (WhatsApp). Bottom rule: "© 2026 CloudCadre. AWS, Azure, Google Cloud, Kubernetes and other marks belong to their owners." and Privacy · Terms · Refunds.

### 10.12 Logo
**FinOps Trainings by CloudCadre**, files in `apps/academy/public/cloudcadre/brand/`. Never recolour or redraw. Mark + typed name in the header and footer (`Brand` in `parts.tsx`). The full artwork (`finops-lockup.webp`) has white lettering: dark surfaces only, so it is not used on the version 13 marketing pages. Tab icons unchanged.


### 10.13 About page (`/about`)
Reference build: `plan/mockups/about-v18.html`, direction 1 "The bridge", companies "Grouped". One job: say what we are here to do and why to trust us, then send the visitor to the program. One filled button ("Join the program"), a text link "Meet the people". Surfaces: header white → **hero sky** → numbers white → three rules **paper** → story white → people **sky** → companies **paper** → closing band blue → footer paper.
- **Hero:** H1 "We teach cloud the way the job works." + Lead + button and link. Right: the **goal card** (the raised card of §7): label "Our goal", title "From knowing it to doing it", a replay button, the drawing (§11): a light "Theory" block and an ink "The job" block with a dashed "The gap" between; three blue numbered planks (Real labs, Mentor checks, Mock interviews) land and close the gap, an ink dot (the learner) crosses, a green "Ready for day one" pill appears. Under it a legend of the three planks that lights in step, and the sky "Our goal: you can do the work, and show it in an interview." box. Plays once (§9); the final state is what the server and reduced motion show.
- **Numbers:** the §10.4 facts strip with five counted numbers, each a link: 2,000+ learners and alumni · 20+ working engineers teach · 15+ years average trainer experience · 100+ corporate clients · 5,000+ hiring company contacts (**all unconfirmed**, §17).
- **How we get you there:** three rule cards (a drawn icon in a sky circle, H3, one line): Build it, don't just watch it · Learn from people who do the job · Judged by where you get to. Radius 18, like the step cards.
- **How we got here:** four steps, a year (Number size) over a 52px node with a drawn icon over a title and one line: 2018 A job alert group · Then A hiring community · 2023 Training begins · Today One program. A row at 901px and wider (the blue line draws across), a column below (the line draws down).
- **The people behind it:** a card per leader (radius 20): a 96px circle (the photo when there is one, initials until then, marked placeholder), name (24px/700), role.
- **Companies that work with us:** four labelled rows (IT services, Technology, Consulting and banking, Energy, industry and public sector), a 1.5px ink top rule and hairlines between rows; logos in white tiles (84px tall, radius 14, 1px rule) in their own colours, each at a height that evens out its weight (`height` in the content). Tiles are not links: no hover. Seven tiles per row on a wide page, four ≤ 1100px, two ≤ 560px. "Logos belong to their owners."
- **Left out on purpose:** the old site's "30+ years", "30,000+ students" (they contradict the numbers) and "99.1% success" (reads as a job promise), the long welcome text, and the four-card "Practical / Career / Expert / Community" list.
---

## 11. Drawings and diagrams

Built in code (inline SVG or HTML/CSS), never generated images.
- **Show the claim literally:** three clouds → one app; a bill with the waste struck out; a pipeline lighting stage by stage; a checklist ticking.
- **Real tool logos** (Devicon; the shared sprite `packages/ui/src/sprite.ts` in the app) in white circles or tiles with a `#DCE4F5` ring. FinOps and non-tool items use drawn line icons (1.8 stroke, `currentColor`).
- **Colour roles:** blue for lines, flow and what is active; ink for the thing you build (the "Your app" box); green only for a result; amber only for waste.
- **The final state must read on its own** (reduced motion, screenshots, no JavaScript).
- `role="img"` with an `aria-label` stating the claim ("Team web's monthly bill cut from ₹1,84,000 to ₹1,24,500").
- Numbers inside drawings are placeholders until confirmed (§17).

---

## 12. Photography

- Real people only: placed learners (with consent), later real classes. The version 13 home page uses learner photos only.
- No AI-generated people. Stock only as a marked placeholder (`<!-- stock placeholder -->`).
- Alt text describes the photo; a face next to a printed name uses `alt=""`.
- **Known issue:** several placement photos carry a small sparkle mark in a corner; Shubham Kulkarni's photo shows three people. Ask for clean originals.

---

## 13. Writing

- **Outcome first:** "One app on three clouds", not "Introduction to multi-cloud".
- **Short:** one line under a heading; at most 15 words per unit line; FAQ answers at most 2 sentences.
- **Specific:** labs, months, ₹, real names. No "world-class", "cutting-edge", "unlock your potential".
- **How, never when** on the home page: "Learn it live", not "Saturdays 11 am".
- Sentence case. Plain English for second-language readers. No job guarantee, no fake urgency.

---

## 14. Accessibility (must pass)

- **Focus ring:** `outline: 3px solid #0057FB; outline-offset: 3px` on every interactive element.
- **Targets** at least 44×44px (the story card's pause button is 36px: give it a 44px hit area in the app).
- **Contrast** at least 4.5:1; `--muted` is the lightest text.
- **Semantics:** one H1; headings in order; sections labelled by their H2; month tabs as `role="tablist"` / `tab` / `tabpanel` with `aria-selected`; arrow keys move between tabs in the app; FAQ as `<details>`.
- **Moving content (WCAG 2.2.2):** the story card has a visible pause button; the learner rows pause on hover and focus and have "Pause sliding"; the how-you-learn loop pauses on hover and only runs on screen.
- **Screen readers:** the story card's slide is `aria-live="polite"` only when the user changes month; while it auto-advances, don't announce every slide (set `aria-live="off"` while playing).
- **Drawings:** `role="img"` + `aria-label`. Terminals are `aria-hidden` (the lab title says what it is).
- **Reduced motion** as in §9. Content complete without JavaScript (server-render the final states).
- External links (`wa.me`) use `target="_blank" rel="noopener noreferrer"`.

---

## 15. How to build any new screen

1. Find its structure (`node scripts/track.mjs`, `plan/mockups-learner-flows/`). Take every visual from this guide.
2. Write the brief as a comment: the screen's one job, its one filled action, the visitor's questions in order, the surface of each section (§4).
3. Build units (§3), pick components from §10, use the tokens in §5–7.
4. Add motion only from the table in §9, each with its stop and its reduced-motion state.
5. Check at 1440, 820 and 390 wide; run §18.

### Page recipes
| Route | Job | Structure |
|---|---|---|
| `/` | Sell the one program | §4 home order |
| `/pricing` | Say what it costs and when it starts | H1 → batch ticket (date, week, fee) → questions about paying + WhatsApp. Version 12 structure, version 13 tokens |
| `/courses` | Send people to CEAP while it's the only program | Redirect to the program page |
| `/courses/[slug]` | Help someone decide | Version 12 structure (hero with facts and price, months, FAQ), version 13 tokens, header and footer |
| Learner area, lesson, checkout, sign-in | — | **Version 12** ([archive](archive/15-design-and-ux-guide-v12.md)) until redesigned |
| Admin | [`mockups/admin-v19.html`](mockups/admin-v19.html) | Version 13 tokens; one title per page, white panels, one filled button in view. Every page has one place in the sidebar: add it to `_components/sections.ts`, not as a tab under another page |

---

## 16. Porting v15 (hero 1) into the app

**Done 2026-12-05 for steps 1 to 5; step 6 (owner) and step 7 are open.**
1. **Font** ✅ Figtree (400, 600, 700) in `packages/themes/aurora/src/font.ts`. Hanken Grotesk stays for the pages not ported and the learner area.
2. **Home** ✅ `home.tsx` (server) renders the sections in §4 order. The moving parts are in `home-client.tsx` (story card, count-up, program tabs, how-you-learn loop, typing lab terminals, learner marquee); the month drawings in `diagrams.tsx`; tool logos and drawn icons in `topics.tsx`; all styles in `mk.css` under `.mk`. Each client part renders its final state on the server and restarts from the beginning after hydration when motion is allowed.
3. **Content keys** ✅ in `apps/academy/lib/aurora-content.ts` and `packages/ui/src/theme.ts` (`HomeContent`): `hero` (headline, lead, `primaryCta`, `more`), `numbers`, `program.months` (`short`, `labs`, `project`, `drawing`, `modules`), `how.steps`, `labs`, `placements` (counted stats), `end`, `talk` (with `faqLead` and a link per answer). Every figure inside a drawing comes from content.
4. **Header and footer** ✅ white header with Program, Labs, Learners, Pricing, FAQ, Log in and outline "Sign up" (`account.signup`); paper footer. The home page has no phone action bar.
5. **Other marketing pages** ✅ `/pricing` (`pricing.tsx`), the program page (`course.tsx`), the catalog (`catalog.tsx`, `catalog-grid.tsx`) and "page not found" (`not-found.tsx`) use the `mk` styles. The old `site.css`, `home.css`, `course.css` and `phone.css` are deleted. The program poster image is still the old dark artwork (§17).
6. **Branding tokens** ⬜ §5 (database values, owner).
7. Update `plan/tracker.json` and PROGRESS.md as each step lands.

---

## 17. Open placeholders and questions (resolve before launch)

- **Program:** month split, part names and lab counts (12 / 8 / 14 / "34 labs") are invented; a real syllabus PDF is needed for "Full syllabus (PDF)".
- **Drawings and terminals:** the ₹1,84,000 bill, the two waste items and the ₹59,500 saving; every terminal command and output; lab titles and minutes.
- **Facts:** "8 tools on the job ads" is a claim to check; "2 mock interviews" and "1 capstone" must match the real program.
- **Consent:** every placement learner. Clean placement photos (see §12).
- **Logos:** official vector logos for NICE, Cencora, Truetech, Fabutech, SA Technologies.
- **Scope:** only the home page was mocked in version 13. Owner to confirm the learner area, checkout and sign-in should move to the new look (and get mockups).
- **Phone action bar:** dropped from the home page in v15. Owner to confirm, or bring back a bar with only WhatsApp + "Join the program" (no class times, date or price).
- **"Other courses" FAQ answer:** wording to confirm with the owner.
- **Batch and price** (on `/pricing` only): the date "12 Jan" is invented; the first instalment ₹80,000 and class times came from the owner.
- **Certificate:** the existing image prints "CloudEdufy" and must be redrawn.
- **About page:** the five numbers (2,000+, 20+, 15+, 100+, 5,000+) and "working engineers with 15+ years" come from the old site and are unconfirmed; the years 2018 and 2023 (the old site gave both as the start); "taught from Pune"; whether all 20 companies are real clients and allow their logos (Microsoft, Google, Adobe and the NHS have strict rules; Dell, Google, Shell and the United Nations are marks, not wordmarks); "Vinod Sir" (full name, and whether "Sir" stays); leader photos (initials stand in); a line of our own for each leader; whether to drop FAQ from the header for good.

---

## 18. Before you hand a screen over

- [ ] A stranger can say what this is and what to do in 5 seconds.
- [ ] No timetable, price or batch date on the home page; no search or catalog while there is one program.
- [ ] One H1 (≤ 8 words); one filled button per view; no arrows in buttons.
- [ ] Touching sections never share a surface.
- [ ] Nothing from §2.
- [ ] Only Figtree 400/600/700 (mono only in terminals), the type roles in §6, the colours in §5, the radius scale in §7.
- [ ] Every animation is in §9, shows something true, can be stopped, and has a reduced-motion state.
- [ ] Final states render without JavaScript.
- [ ] Checked at 1440, 820 and 390: no sideways overflow, 44px targets, H1 and "Join the program" in the phone's first screen.
- [ ] Focus ring visible, contrast at least 4.5:1, tabs keyboard-operable.
- [ ] Placeholders marked in code and listed in §17.
- [ ] Side by side with `home-v15.html` (hero 1), it looks like the same product.

---

## 19. Version history

| Guide version | Date | Reference mockup | What it was | Status |
|---|---|---|---|---|
| 9 | 2026-11-25 | [`mockups/homepage-v9.html`](mockups/homepage-v9.html) | Teal + yellow, rounded inset panels, month climb | Superseded: "looks AI made, a bit childish". Archived |
| — | 2026-11-26 | [`mockups/hero-redesign.html`](mockups/hero-redesign.html), [`mockups/home-photo-led.html`](mockups/home-photo-led.html) | Hero directions; full photo-led page | Explorations. Photo-led, split hero picked |
| 10 | 2026-11-26 | [`mockups/home-v10.html`](mockups/home-v10.html) | Clarity-first refinement | Superseded: "too text heavy" |
| 11 | 2026-11-26 | [`mockups/home-v11.html`](mockups/home-v11.html) | Picture + number + line units, dark hero with a real learner, month cards, number tiles, batch ticket | Superseded. Archived |
| 11.1 | 2026-11-26 | The app (`phone.css`) | Phone redesign: hiding navbar, sliding rows | Superseded |
| 12 | 2026-11-29 | The app | New logo, ink navy + logo blue; 5 Dec: fee and batch date moved to `/pricing` | **Superseded for marketing pages; still governs the learner area, checkout, sign-in and admin.** [Archived](archive/15-design-and-ux-guide-v12.md) |
| — | 2026-12-05 | [`mockups/home-v12-learners-options.html`](mockups/home-v12-learners-options.html) | Seven moving designs for the learners section | Exploration. One sliding row used in the app (v15 mocked two) |
| — | 2026-12-05 | [`mockups/home-v12.html`](mockups/home-v12.html) | "Study platform" directions: course page, weekly classroom, study guide | Rejected: "need completely new approach" |
| — | 2026-12-05 | [`mockups/home-v13.html`](mockups/home-v13.html) | From scratch: Library, Learn by doing, Roadmap, Class library | **A · Library** picked |
| — | 2026-12-05 | [`mockups/home-v14.html`](mockups/home-v14.html) | Four livelier Libraries: Colour blocks, Campus, Sticker, In motion | **4 · In motion** picked |
| **13** | **2026-12-05** | [`mockups/home-v15.html`](mockups/home-v15.html) **hero 1** | In motion reshaped for one program; hero 1 "Four months" story card; owner asked for months that grab attention and no still pause | **Current** |
| — | 2026-12-06 | [`mockups/about-v18.html`](mockups/about-v18.html) | The About page in three directions (The bridge, Three results, Meet us) and three companies layouts (Grouped, Sliding row, Grid) | **1 · The bridge with Grouped picked and built** (§10.13) |
| — | 2026-12-05 | [`mockups/app-v16.html`](mockups/app-v16.html) | The learner area after log in (flow map, log in, dashboard in 5 states, course material, live classes, lesson with notes, my notes, progress, account) in the version 13 look. Four tidy rules: one filled button per screen, a fixed 4-link bar, one avatar menu, one lesson page | **Proposal, awaiting owner review.** Until approved the learner area keeps version 12 |

**How to version:** a new mockup gets the next number (`home-v16.html`). When the owner approves it, archive this guide under `plan/archive/`, update it, bump the version, add a row here and to §20, and update the pointers in `AGENTS.md` and `plan/README.md`.

---

## 20. Decision log (do not reopen these)

Rows marked *superseded* are kept for history.

| Date | Decision | Why |
|---|---|---|
| 2026-11-23 | No AI-slop tropes; real photos; hierarchy before styling | Owner rejected gradient, aurora-style and table-heavy pages |
| 2026-11-25 | "What you get with every course" removed for good | Owner's most disliked section |
| 2026-11-25 | Visual over text; images must carry information | Text-heavy sections cause overload |
| 2026-11-25 | No prices on catalog cards | Owner request |
| 2026-11-25 | The site sells only CEAP | Owner direction |
| 2026-11-25 | Drawings in code, not generated images | Exact claims, consistent style |
| 2026-11-26 | *Superseded 2026-12-05:* dark split hero with a real learner photo; Hanken Grotesk 400/600; 3px radius; almost no motion | Replaced by the version 13 look |
| 2026-11-26 | Visible link row instead of a hamburger on phones and tablets | NN/g navigation research |
| 2026-11-26 | ₹80,000 is always the first instalment, never the whole fee | Owner request |
| 2026-11-29 | Ink navy + logo blue, flat colours, gradient only inside the logo | Owner supplied the logo |
| 2026-12-05 | No fee, no batch date and no "Next batch" section on the home page; both live on `/pricing` | Owner request |
| 2026-12-05 | No "your week" timetable on the home page | Owner request (v13 round) |
| 2026-12-05 | The home page should feel like a **study platform**, not a corporate site | Owner: "the overall website looks like a corporate" |
| 2026-12-05 | The learners section is a **marquee** at every width (one row, pausable; two rows showed the same people twice on wide screens) | Owner request. *Supersedes* "no marquee on wide screens" |
| 2026-12-05 | **In motion** style: motion that shows the work, Figtree, rounded shapes, light sky and paper surfaces | Owner picked v14 · 4 |
| 2026-12-05 | **One program on the home page:** no search, topics or paths while CEAP is the only program | Owner: "for initial few months we are gonna serve only one MVP course" |
| 2026-12-05 | Hero = the **"Four months" story card** (v15 hero 1), not the terminal or the learner deck | Owner pick |
| 2026-12-05 | Story card: eye-catching month tabs (solid blue active pill with a time sweep), about 3.8s a month with motion throughout, a **pause button instead of pause-on-hover** | Owner: "the months need to grab the attention and the pause is too much" |
| 2026-12-06 | **About page = direction 1 "The bridge" with the companies in labelled rows**; About replaces FAQ in the header | Owner pick from `about-v18.html`. The old About content (four pages, contradicting numbers) is said once, in one order |
| 2026-12-06 | "30+ years", "30,000+ students" and "99.1% success" are not shown | They contradict the other numbers; a success rate reads as a job promise |
