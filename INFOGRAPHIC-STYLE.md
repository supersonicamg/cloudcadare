# Card explainer style

A way to make one tall image that explains a process, a plan or a list of requirements to someone with no technical background. It is built in HTML and exported as a PNG, so text stays sharp and edits take seconds.

## The idea

**Someone scanning on a phone should get it without reading every word.**

1. **Show first, then explain.** Logos, arrows and ticks carry the meaning. Text confirms it.
2. **One idea per card.** A card has one title, one short line and one visual.
3. **Always say who does what.** A coloured label on each item: the reader, someone else, or automatic.
4. **Use real things.** Real product logos, a mock address bar for "copy this link", the actual email address to use.
5. **Show right against wrong.** A green row and a red row beat a paragraph of explanation.
6. **Answer the worries.** Cost, what you can and cannot access, and the honest limitation each get a visible place.

## Page order

Use the blocks you need, in this order.

| # | Block | Purpose |
|---|---|---|
| 1 | Dark header | Brand pill, big title, one-line promise |
| 2 | Flow strip | The whole process in 3 to 5 logos with arrows, overlapping the header |
| 3 | Numbered steps | One card per step: icon, title, one line, "who" label. Last one filled in the accent colour |
| 4 | What's needed | One card per requirement, each with its own small visual |
| 5 | Warning band | The one thing they must not miss (amber) |
| 6 | Big number | Price, time or another headline figure |
| 7 | Footnote | The honest limitation, and where figures come from |

If the image gets very long, split it in two: **"How it works"** (blocks 1–3, 6, 7) and **"What I need from you"** (blocks 1, 4, 5).

## Visuals for requirement cards

| To explain | Draw |
|---|---|
| "Send me a link" | A mock browser bar with the address highlighted and a copy icon |
| "Sign up and set it up" | Three boxes joined by arrows: icon, two-word action, short detail |
| "Do it this way, not that way" | A green row with a tick above a red row with a cross, each showing cause → result |
| "What access is this?" | Three tiles: one green "can", two red "cannot" |
| "Use this exact value" | The value, large, inside a dashed accent border |

## Colours

| Role | Value |
|---|---|
| Ink (header, titles) | `#0B1226` |
| Accent (numbers, arrows, highlights) | `#0057FF`, or the brand's own colour |
| Page background | `#EEF3FF` |
| Soft tile behind icons | `#F4F7FF` |
| Card | `#FFFFFF` |
| Body text | `#4A5268` |
| Text on dark | `#B9C3DA` |
| Yes / automatic | `#12894A` on `#E6F8EE` |
| No | `#C8392B` on `#FFF0EE` |
| You / warning | `#8A5200` on `#FFF0D6` |
| Someone else | `#4B2BB5` on `#EDE6FF` |

Colour always means something. Never use it only as decoration, and always pair it with a word or an icon.

## Type and spacing

- **Font:** Figtree (free on Google Fonts). One family only.
- **Sizes** at 1080 px width: title 60, section heading 34, card title 30, body 22, labels 19, footnote 18. Nothing smaller.
- **Corners:** cards 28, icon tiles 24, inner boxes 18, labels fully round.
- **Spacing:** 48 at the page edges, 30 inside cards, 24 between cards.
- **Export:** 1080 px wide at 2× scale, full page height.

## Icons and logos

- Product logos: the official SVG from the company's site, Wikimedia Commons or Simple Icons. Keep their colours and shape.
- Everything else: one line-icon family (Lucide style, 24 px grid, 2 px stroke, round ends).
- No emoji, no stock photos, no mixed icon styles.

## Writing

- Plain words. If a 12-year-old would stop at a word, change it.
- Title says what the reader gets: "How your order reaches you", "4 things I need from you".
- Card titles: 2 to 6 words. Explanation: one sentence.
- Speak to the reader as "you". Use "I" if you work alone and "we" if you're a team.
- Label examples as examples.
- Only state prices and limits you have checked, with the date.

## Avoid

Gradient text, glowing backgrounds, fake dashboards, monospace labels, decorative shapes, shadows on everything, paragraphs inside cards.

## Starter template

Save as `page.html`, replace the text, delete the blocks you don't need.

```html
<!doctype html>
<meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;700;800&display=swap" rel="stylesheet">
<style>
:root{--ink:#0B1226;--accent:#0057FF;--bg:#EEF3FF;--tile:#F4F7FF;--text:#4A5268}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;background:var(--bg);color:var(--ink);font-family:Figtree,sans-serif}
.i{width:24px;height:24px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}

header{background:var(--ink);color:#fff;text-align:center;padding:48px 56px 170px}
.brand{display:inline-block;background:#fff;color:var(--ink);border-radius:99px;padding:14px 28px;font-size:24px;font-weight:800}
h1{font-size:60px;line-height:1.12;letter-spacing:-.02em;margin:30px auto 0;max-width:880px}
header p{font-size:26px;color:#B9C3DA;margin-top:14px}

.flow{margin:-118px 48px 0;background:#fff;border-radius:32px;box-shadow:0 18px 48px rgba(11,18,38,.14);padding:34px;display:flex;justify-content:space-between}
.node{width:180px;text-align:center;font-size:23px;font-weight:700}
.node .tile{width:128px;height:128px;margin:0 auto 14px;border-radius:32px;background:var(--tile);display:grid;place-items:center;color:var(--accent)}
.node .tile .i{width:64px;height:64px;stroke-width:1.6}
.go{margin-top:42px;width:44px;height:44px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center}

main{padding:0 48px 44px}
h3{font-size:34px;text-align:center;margin:54px 0 24px}
.card{background:#fff;border-radius:28px;padding:30px;margin-top:24px}
.head{display:grid;grid-template-columns:92px 1fr auto;gap:22px;align-items:center}
.ic{width:92px;height:92px;border-radius:24px;background:var(--tile);color:var(--accent);display:grid;place-items:center;position:relative}
.ic .i{width:46px;height:46px;stroke-width:1.8}
.num{position:absolute;top:-10px;left:-10px;width:36px;height:36px;border-radius:50%;background:var(--accent);color:#fff;border:3px solid #fff;font-size:18px;font-weight:800;display:grid;place-items:center}
h2{font-size:30px;letter-spacing:-.01em}
.head p{font-size:22px;color:var(--text);margin-top:6px;line-height:1.35}
.tag{display:inline-flex;align-items:center;gap:8px;border-radius:99px;padding:9px 18px;font-size:19px;font-weight:700;white-space:nowrap}
.you{background:#FFF0D6;color:#8A5200}.auto{background:#E6F8EE;color:#0B6B3A}.other{background:#EDE6FF;color:#4B2BB5}
.card.done{background:var(--accent);color:#fff}.done p{color:#DCE6FF}.done .ic{background:#fff}

.way{display:flex;align-items:center;gap:16px;border-radius:18px;padding:20px 22px;margin-top:20px;font-size:22px;font-weight:700}
.way .mark{margin-left:auto;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;color:#fff}
.good{background:#E6F8EE}.good .mark{background:#12894A}
.bad{background:#FFF0EE;margin-top:14px}.bad .mark{background:#C8392B}

.value{margin-top:20px;border:3px dashed var(--accent);border-radius:18px;padding:18px;text-align:center;font-size:27px;font-weight:800}
.warn{display:flex;gap:22px;align-items:center;background:#FFF0D6;color:#6B4000;border-radius:28px;padding:26px 30px;margin-top:24px;font-size:22px;line-height:1.4}
.warn .i{width:50px;height:50px}
.big{display:flex;gap:32px;align-items:center;background:var(--ink);color:#fff;border-radius:28px;padding:28px 40px;margin-top:24px;font-size:24px}
.big strong{font-size:80px;line-height:1;color:#6FE3A5}
.note{font-size:18px;color:#5B6478;line-height:1.5;margin-top:26px}
</style>

<!-- icons: define once, reuse with <use> -->
<svg style="display:none">
  <symbol id="user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></symbol>
  <symbol id="file" viewBox="0 0 24 24"><path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5M9 13h7M9 17h5"/></symbol>
  <symbol id="bolt" viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></symbol>
  <symbol id="check" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></symbol>
  <symbol id="cross" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
  <symbol id="arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
  <symbol id="clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
</svg>

<header>
  <div class="brand">Your Brand</div>
  <h1>How your request will be handled</h1>
  <p>You send it once. The rest mostly happens by itself.</p>
</header>

<div class="flow">
  <div class="node"><div class="tile"><svg class="i"><use href="#file"/></svg></div>Send</div>
  <div class="go"><svg class="i"><use href="#arrow"/></svg></div>
  <div class="node"><div class="tile"><svg class="i"><use href="#bolt"/></svg></div>Process</div>
  <div class="go"><svg class="i"><use href="#arrow"/></svg></div>
  <div class="node"><div class="tile"><svg class="i"><use href="#check"/></svg></div>Done</div>
</div>

<main>
  <h3>Step by step</h3>
  <div class="card"><div class="head">
    <div class="ic"><svg class="i"><use href="#file"/></svg><span class="num">1</span></div>
    <div><h2>You send the details</h2><p>One short form.</p></div>
    <span class="tag you"><svg class="i"><use href="#user"/></svg>You</span>
  </div></div>
  <div class="card"><div class="head">
    <div class="ic"><svg class="i"><use href="#bolt"/></svg><span class="num">2</span></div>
    <div><h2>It gets processed</h2><p>Nothing for you to do here.</p></div>
    <span class="tag auto"><svg class="i"><use href="#bolt"/></svg>Automatic</span>
  </div></div>
  <div class="card done"><div class="head">
    <div class="ic"><svg class="i"><use href="#check"/></svg><span class="num">3</span></div>
    <div><h2>You get the result</h2><p>By email, the same day.</p></div>
  </div></div>

  <h3>What I need from you</h3>
  <div class="card">
    <div class="head">
      <div class="ic"><svg class="i"><use href="#file"/></svg><span class="num">1</span></div>
      <div><h2>The right file type</h2><p>So it can be read without errors.</p></div>
      <span class="tag you"><svg class="i"><use href="#user"/></svg>You</span>
    </div>
    <div class="way good">The original file <svg class="i"><use href="#arrow"/></svg> Works <span class="mark"><svg class="i"><use href="#check"/></svg></span></div>
    <div class="way bad">A photo of it <svg class="i"><use href="#arrow"/></svg> Cannot be read <span class="mark"><svg class="i"><use href="#cross"/></svg></span></div>
  </div>
  <div class="card">
    <div class="head">
      <div class="ic"><svg class="i"><use href="#user"/></svg><span class="num">2</span></div>
      <div><h2>Send it here</h2><p>Use this address (example).</p></div>
      <span class="tag other"><svg class="i"><use href="#user"/></svg>Your team</span>
    </div>
    <div class="value">hello@example.com</div>
  </div>

  <div class="warn"><svg class="i"><use href="#clock"/></svg><div><b>Send it before Friday.</b><br>Later requests move to the next week.</div></div>
  <div class="big"><strong>$0</strong><div>Setup cost (example figure)</div></div>
  <p class="note">Put the honest limitation here, and say where your figures come from.</p>
</main>
```

## Export to PNG

Install once: `npm i playwright && npx playwright install chromium`

Save as `render.mjs`, then run `node render.mjs page.html image.png`.

```js
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [input, output = 'image.png'] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 800 }, deviceScaleFactor: 2 })
await page.goto(pathToFileURL(resolve(input)).href, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: output, fullPage: true })
await browser.close()
```

## Check before sending

- [ ] Understandable from titles, logos and colours alone
- [ ] Readable on a phone without zooming into body text
- [ ] No overlapping, cut-off or awkwardly wrapped text
- [ ] Every logo loaded
- [ ] Names, emails, links and prices are correct
- [ ] Send it as a document if the chat app blurs it as a photo

## Prompt to reuse with an AI assistant

> Make me an image that explains **[topic]** to **[who will read it]**. Follow `INFOGRAPHIC-STYLE.md`. Build it in HTML, export it as a PNG, look at the result, and fix any layout problems before showing me.
>
> What it needs to say: **[your points]**
> Brand name, colour and logo: **[details]**
