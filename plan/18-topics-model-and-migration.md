# 18 · Topics: one video plus its study material (model, migration, build order)

> **Status (2026-12-06):** the owner accepted the six defaults in §7 and asked to build. **Built:** migrations 37 and 38, learner Topics and Topic page, staff Curriculum and Edit topic. **Differences from the proposal below:** the number is derived in the app (no `topic_numbers` view), there is no `move_topic` (up and down moves rewrite positions as before), the fold's rule changed in migration 38 (a run of four or more loose files is never folded), and staff can attach a loose topic with `attach_lesson_to_topic`. The learner shell is still the v11 look.
> **Asked by the owner (2026-12-06):** videos and every other study material are grouped under a **topic**. A topic has its own video and its attached study material. Learners study by topic or lesson number. Staff must be able to edit this properly. Redo the UI/UX with the version 13 guide, with a clearer visual and font hierarchy.
> **Look:** [15-design-and-ux-guide.md](15-design-and-ux-guide.md) version 13. The v17 type ladder and surfaces (screen T1) are a **proposal** for the learner and staff part of the guide; port them to the guide only after approval.

## 1. The idea in one picture

```
Month 2  A smaller cloud bill                (course_sections, top level)
 └─ Topic 2.5  Find idle servers in a real bill   (lessons row = the topic)
     ├─ Video                 lessons.media_asset_id  (upload / server file / Teams link, as today)
     ├─ Study material ×n     lesson_resources        (PDF, picture, reading, link, lab, class recording)
     ├─ Quick check           lessons.test_id         (optional, as today)
     ├─ Your notes            lesson_notes            (+ resource_id: which PDF/picture)
     └─ Progress              lesson_progress         (one row per topic, as today)
```

The number **2.5** is shown, never stored: month = position of the section among the course's months, topic = position of the lesson among the month's published topics. Moving a topic renumbers by itself, and notes follow the topic id.

## 2. What already exists (so the change is small)

| Need | Already in the schema |
|---|---|
| Topic = lesson | `public.lessons` (title, summary, `media_asset_id`, `completion_rule`, `unlock_rule`, `is_preview`, `position`) |
| Attached material | `public.lesson_resources` (exists since migration 3, **unused by the app**): `lesson_id`, `media_asset_id`, `title`, `allow_download`, `position`, RLS `course.manage` |
| Recording belongs to a topic | `live_sessions.lesson_id` |
| Notes, progress, drip, sequential unlock | `lesson_notes`, `lesson_progress`, `record_lesson_progress` (keep unchanged) |

## 3. Migration `…37_b3_topics` (proposal)

1. **`lesson_resources` grows up**
   - `kind text not null default 'pdf' check (kind in ('pdf','image','article','link','lab','recording','download'))`
   - `media_asset_id` becomes nullable; `external_url text`, `body jsonb` (reading and lab instructions, same shape as `lessons.body`), `deleted_at`
   - check: `pdf/image/download/recording` need `media_asset_id`; `link` needs `external_url`; `article/lab` need `body`
   - `recording` rows may point to `live_session_id` (nullable FK) instead of a media asset
   - index `(lesson_id, position) where deleted_at is null`
2. **`topic_item_views`** `(tenant_id, member_id, resource_id, first_opened_at, last_opened_at)`, primary key `(member_id, resource_id)`. Written only by `public.record_resource_view(p_resource uuid)` (security definer; checks the learner can read the lesson, idempotent). Feeds "Opened / Not opened" and "1 of 5 opened". **Never** blocks completion.
3. **`lesson_notes.resource_id`** nullable FK to `lesson_resources` (`on delete set null`); constraint: `page_no` only when the resource is a PDF; `position_seconds` only on the video or a recording.
4. ~~`public.topic_numbers`~~ (not built; derived in `lib/learn.ts` and the staff outline): view or function: `(course_id, lesson_id, month_no, topic_no, label)` for published, non-deleted lessons. Used by the learner list, notes, live and the admin list.
5. ~~`public.move_topic`~~ (not built; the existing up/down actions renumber the month).
6. **Fold the old lessons into topics** (data step, see §4), with `public.lesson_fold_log (old_lesson_id, topic_id, resource_id, reason)` kept for rollback and for redirecting old links.
7. `lessons.lesson_count` trigger: no change in meaning (it now counts topics). Check `my_access` and the dashboard counts after the fold.
8. RLS: `lesson_resources` already uses `rls_member_read_staff_write`; confirm a learner reads a resource only when RLS lets them read its lesson (free previews included). Add the same for `topic_item_views` (owner only).

## 4. Folding old lessons into topics

Run once per course, inside the migration, in order of (month, part, lesson position).

| Old lesson | Becomes |
|---|---|
| `video` | starts a **new topic** |
| `live` class recording | its **own topic** (as 2.3 in the mockup). Staff can merge it into a topic later |
| `pdf`, `document`, `download`, `image`, `article`, `external_link`, `lab` that follows a video **in the same part** | a **study material** of the latest topic of that part |
| the same kinds with no video before them in the part | their **own reading-only topic** (type `article`), flagged "needs a look" |
| `quiz`, `test`, `assignment` | stay **standalone topics** (a quiz is a topic with a "Quiz" tag). Not folded |
| Month › Part (nested sections) | parts are flattened: topics are re-parented to the month in (part, position) order. Part rows are kept, hidden, nothing deleted |

For each folded lesson:
- create the resource row **reusing the same `media_asset_id`** (no file is copied or moved);
- notes: `lesson_id` → topic id, `resource_id` → the new resource;
- `lesson_progress`: converted to a `topic_item_views` row, then removed so completion is not counted twice. The topic's own row is untouched;
- `live_sessions.lesson_id` → topic id;
- the old lesson is soft-deleted and logged in `lesson_fold_log`. `/learn/[slug]/[oldLessonId]` redirects to the topic.

"Needs a look" = reading-only topics, topics that took 6 or more folded items, and any topic whose folded items had learner progress. The staff banner in S1 lists them.

**What really happened:** the dev project holds CEAP with 20 lessons (6 class recordings, 14 PDFs). Migration 37's rule (every PDF after a video belongs to it) put 13 PDFs, uploaded in one batch, under the last recording. Migration 38 undid that and added the rule: **a run of four or more loose material lessons is never folded**; each stays a flagged topic and staff attach it by hand.

## 5. App changes

**Learner** (`apps/academy/app/[tenant]/learn/**`, styles `lx.css` / `learner.css`)
- `/learn/[slug]/topics` replaces `/material` (301). Row = number tile, title, contents line (counts per kind), state. Filter by state, search by title or number.
- `/learn/[slug]/[topicId]` replaces the lesson page. `?item=<resourceId>` opens a study material in the viewer; the video is the default. Existing viewers are reused: HTML5/hls/YouTube player, pdf.js reader, picture viewer. New: reading (Markdown, as `article` today), link, lab card.
- Notes panel shows all notes of the topic, chip says the source; `lesson_notes` write path gets `resource_id`.
- Done rule from `completion_rule`: default `{"type":"watch_pct","pct":90}` on the video; topics without a video use `{"type":"manual"}`. Study material never required.
- Dashboard Continue, Your four months, Live recordings, Notes and Progress switch their wording and counts to topics (`lib/dashboard.ts`, `lib/live.ts`).
- File route `/api/lesson-file/[lessonId]` becomes `/api/topic-file/[resourceId]` (same RLS check, same 60 s signed URL).

**Staff** (`admin/courses/[id]/**`)
- S1 Curriculum: replaces the section/lesson tree. Months left, topics right, drag to reorder (`move_topic`), status, bulk video upload (one draft topic per file, using the existing resumable upload).
- S2 Edit topic: replaces the lesson editor. Sections: Topic, Video, Study material (add PDF / picture / reading / link / lab / class recording, drag to order, "Download" switch), side panel (free preview, done rule, opens). Uses `useKeepForm` for long forms.
- The lesson-type picker in the old editor goes away.

**Look** (guide version 13 + the v17 ladder): type 44 / 24 / 18 / 16 / 14 / 13; surfaces paper, white panel, sky (one per screen); spacing 8, 16, 24, 40, 64; rows flat inside panels; the topic number tile is the anchor of every list. Port tokens once, not per page.

## 6. Build order (each slice ends with lint, typecheck, tests green)

1. **Migration 37** + SQL tests (`packages/db/tests/topics_fold.sql`: fold rules, notes follow, progress not double counted, renumbering, RLS for resources and views). Regenerate DB types.
2. **Staff**: S2 Edit topic, then S1 Curriculum (the data has to exist before learners can see it).
3. **Learner**: Topics list, Topic page, `record_resource_view`.
4. **Wording and counts**: dashboard, live recordings, notes, progress.
5. **e2e** specs that open the old lesson page (`learn.spec.ts`, `content.spec.ts`, `engagement.spec.ts`, `quiz.spec.ts`) updated; browser pass at 1440, 820 and 390.

## 7. Questions for the owner (the mockup assumes the first answer in each)

1. **Flatten Month › Part?** Yes: month, then topics 1…n. (Parts disappear from the learner UI.)
2. **A topic is done when** the video is watched to 90%. Study material is recommended, not required. Staff can change it per topic.
3. **Numbering** "2.5" (month.topic), not one running number 1 to 46.
4. **Class recordings** are their own topic by default and can also be attached to a topic as study material.
5. **Quizzes** stay their own topics with a "Quiz" tag.
6. **Nav label** "Topics" (was "Course material").
