-- Migration 37 (plan/18): topics, study material, views, notes on a material, and folding old lessons into topics.
-- Run with `node scripts/db-test.mjs packages/db/tests/topics_fold.sql` (after migration 37 is applied). Rolled back at the end.
do $$
declare
  t   uuid := (select id from public.tenants where slug = 'cloudcadre');
  u1 uuid := gen_random_uuid();  m1 uuid;   -- enrolled learner
  u2 uuid := gen_random_uuid();  m2 uuid;   -- not enrolled
  course uuid; mon uuid; part uuid; part2 uuid;
  vid1 uuid; pdf1 uuid; img1 uuid; art1 uuid; vid2 uuid; pdf2 uuid; quiz uuid; orphan uuid; lone uuid; emptypdf uuid;
  asset_pdf uuid; asset_img uuid; asset_pdf2 uuid;
  res_pdf uuid; res_img uuid; res_art uuid; res_pdf2 uuid;
  enr uuid; n int; r text; note1 uuid; sess uuid;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (u1, 'topic-a@example.com', 'authenticated', 'authenticated', '{}'),
    (u2, 'topic-b@example.com', 'authenticated', 'authenticated', '{}');
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u1, 'A', 'topic-a@example.com', now()) returning id into m1;
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u2, 'B', 'topic-b@example.com', now()) returning id into m2;

  insert into public.courses (tenant_id, slug, title, status) values (t, 'sql-topics-course', 'SQL topics course', 'published') returning id into course;
  insert into public.course_sections (tenant_id, course_id, title, position, is_published) values (t, course, 'Month 1', 1, true) returning id into mon;
  insert into public.course_sections (tenant_id, course_id, parent_id, title, position, is_published) values (t, course, mon, 'Part A', 1, true) returning id into part;
  insert into public.course_sections (tenant_id, course_id, parent_id, title, position, is_published) values (t, course, mon, 'Part B', 2, true) returning id into part2;

  insert into public.media_assets (tenant_id, kind, provider, title, status, storage_bucket, storage_path) values (t, 'document', 'supabase', 'a.pdf', 'ready', 'course-media', 't/a.pdf') returning id into asset_pdf;
  insert into public.media_assets (tenant_id, kind, provider, title, status, storage_bucket, storage_path) values (t, 'image', 'supabase', 'a.png', 'ready', 'course-media', 't/a.png') returning id into asset_img;
  insert into public.media_assets (tenant_id, kind, provider, title, status, storage_bucket, storage_path) values (t, 'document', 'supabase', 'b.pdf', 'ready', 'course-media', 't/b.pdf') returning id into asset_pdf2;

  -- Part A: video, pdf, picture, reading   |   Part B: video, pdf, quiz, pdf (after the quiz), an empty pdf
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, part, 'video', 'Find idle servers', 1, true) returning id into vid1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, part, 'pdf', 'Reading a bill', 2, true, asset_pdf) returning id into pdf1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, part, 'image', 'Architecture', 3, true, asset_img) returning id into img1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, body) values (t, course, part, 'article', 'Cheat sheet', 4, true, '{"format":"markdown","text":"hi"}') returning id into art1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, part2, 'video', 'Tag everything', 1, true) returning id into vid2;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, part2, 'pdf', 'Tag checklist', 2, true, asset_pdf2) returning id into pdf2;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, part2, 'quiz', 'Quick quiz', 3, true) returning id into quiz;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, part2, 'pdf', 'After the quiz', 4, true, asset_pdf) returning id into orphan;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, part2, 'pdf', 'Empty pdf', 5, true) returning id into emptypdf;
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m1, course, 'admin') returning id into enr;

  -- the learner's history on the loose lessons: a note on the PDF, a completed PDF lesson, a class tied to the picture
  insert into public.lesson_notes (tenant_id, member_id, lesson_id, kind, page_no, body) values (t, m1, pdf1, 'highlight', 3, 'cost allocation') returning id into note1;
  insert into public.lesson_progress (tenant_id, enrollment_id, lesson_id, member_id, course_id, status, progress_pct, completed_at) values (t, enr, pdf1, m1, course, 'completed', 100, now());
  insert into public.live_sessions (tenant_id, course_id, lesson_id, title, starts_at, ends_at) values (t, course, img1, 'Class', now() + interval '1 day', now() + interval '1 day 2 hours') returning id into sess;

  -- ================= fold
  n := private.fold_course_lessons(course);
  if n <> 4 then raise exception 'expected 4 folded lessons (pdf, picture, reading, pdf), got %', n; end if;
  raise notice 'ok: 4 lessons folded';

  select count(*) into n from public.lesson_resources where lesson_id = vid1 and deleted_at is null;
  if n <> 3 then raise exception 'topic 1 should hold 3 study materials, has %', n; end if;
  select id into res_pdf from public.lesson_resources where lesson_id = vid1 and kind = 'pdf';
  select id into res_img from public.lesson_resources where lesson_id = vid1 and kind = 'image';
  select id into res_art from public.lesson_resources where lesson_id = vid1 and kind = 'article';
  if (select media_asset_id from public.lesson_resources where id = res_pdf) <> asset_pdf then raise exception 'the file must be reused, not copied'; end if;
  if (select array_agg(kind order by position) from public.lesson_resources where lesson_id = vid1) <> array['pdf', 'image', 'article'] then raise exception 'materials must keep their order'; end if;
  raise notice 'ok: PDF, picture and reading sit under the video, in order, same files';

  select count(*) into n from public.lesson_resources where lesson_id = vid2 and deleted_at is null;
  if n <> 1 then raise exception 'topic 2 should hold only the checklist (the quiz ends the topic), has %', n; end if;
  raise notice 'ok: a quiz ends the topic';

  if exists (select 1 from public.lessons where id in (pdf1, img1, art1, pdf2) and deleted_at is null) then raise exception 'folded lessons must be soft-deleted'; end if;
  if not exists (select 1 from public.lessons where id in (quiz, orphan, emptypdf) and deleted_at is null) then raise exception 'quiz, loose and empty lessons must stay'; end if;
  if (select count(*) from public.lessons where id in (orphan, emptypdf) and needs_look) <> 2 then raise exception 'loose and empty lessons must be flagged'; end if;
  if not (select needs_look from public.lessons where id = vid1) then raise exception 'a topic whose folded item had progress must be flagged'; end if;
  raise notice 'ok: loose, empty and touched lessons are flagged for staff';

  -- notes follow the topic and know their material
  if (select lesson_id from public.lesson_notes where id = note1) <> vid1 or (select resource_id from public.lesson_notes where id = note1) <> res_pdf then
    raise exception 'the note must move to the topic and point at its PDF';
  end if;
  -- progress becomes "opened", and is not counted twice
  if not exists (select 1 from public.topic_item_views where member_id = m1 and resource_id = res_pdf) then raise exception 'progress on a folded lesson must become an opened mark'; end if;
  if exists (select 1 from public.lesson_progress where lesson_id = pdf1) then raise exception 'folded progress must be removed'; end if;
  if (select lesson_id from public.live_sessions where id = sess) <> vid1 then raise exception 'a class must point at the topic'; end if;
  if public.resolve_old_lesson(pdf1) <> vid1 then raise exception 'old lesson address must lead to the topic'; end if;
  raise notice 'ok: notes, opened marks, classes and old addresses follow the topic';

  -- flattened: every lesson under the month, numbered 1..n
  if exists (select 1 from public.lessons where course_id = course and deleted_at is null and section_id <> mon) then raise exception 'topics must sit directly under the month'; end if;
  if (select array_agg(title order by position) from public.lessons where course_id = course and deleted_at is null) <> array['Find idle servers', 'Tag everything', 'Quick quiz', 'After the quiz', 'Empty pdf'] then
    raise exception 'topic order wrong: %', (select array_agg(title order by position) from public.lessons where course_id = course and deleted_at is null);
  end if;
  if exists (select 1 from public.course_sections where parent_id = mon and is_published) then raise exception 'parts must be unpublished'; end if;
  raise notice 'ok: parts flattened into the month, topics numbered in reading order';

  -- running it again changes nothing
  if private.fold_course_lessons(course) <> 0 then raise exception 'the fold must be repeatable'; end if;
  raise notice 'ok: folding twice is harmless';

  -- ================= study material shape rules
  begin insert into public.lesson_resources (tenant_id, lesson_id, kind, title) values (t, vid1, 'pdf', 'no file'); raise exception 'a PDF without a file must be refused';
  exception when check_violation then raise notice 'ok: a PDF needs a file'; end;
  begin insert into public.lesson_resources (tenant_id, lesson_id, kind, title, external_url) values (t, vid1, 'link', 'bad', 'http://x.example'); raise exception 'http link must be refused';
  exception when check_violation then raise notice 'ok: a link must be https'; end;
  insert into public.lesson_resources (tenant_id, lesson_id, kind, title, external_url) values (t, vid1, 'link', 'Docs', 'https://docs.example') returning id into res_pdf2;

  -- ================= what a learner can see and do
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from public.lesson_resources where lesson_id = vid1;
  if n <> 4 then raise exception 'an enrolled learner must read the topic''s 4 materials, saw %', n; end if;
  perform public.record_resource_view(res_img);
  perform public.record_resource_view(res_img);
  select count(*) into n from public.topic_item_views where resource_id = res_img;
  if n <> 1 then raise exception 'opening twice is one mark, got %', n; end if;
  begin insert into public.topic_item_views (tenant_id, member_id, resource_id) values (t, m1, res_art); raise exception 'direct writes must be refused';
  exception when insufficient_privilege then raise notice 'ok: opened marks are written only through the function'; end;
  select count(*) into n from public.topic_item_views;
  if n <> 2 then raise exception 'the learner sees their own 2 marks, saw %', n; end if;

  -- a note on a material of this topic works; on another topic's material it does not
  insert into public.lesson_notes (tenant_id, member_id, lesson_id, resource_id, kind, page_no, body) values (t, m1, vid1, res_pdf, 'note', 7, 'ok');
  begin insert into public.lesson_notes (tenant_id, member_id, lesson_id, resource_id, kind, body) values (t, m1, vid2, res_img, 'note', 'wrong topic'); raise exception 'a note on another topic''s material must be refused';
  exception when others then
    if sqlerrm <> 'resource_not_in_topic' then raise; end if;
    raise notice 'ok: a note can only name a material of its own topic'; end;
  update public.lesson_notes set lesson_id = vid2, resource_id = null where id = note1;
  if (select lesson_id from public.lesson_notes where id = note1) <> vid1 then raise exception 'a note must not move to another topic'; end if;
  raise notice 'ok: notes stay with their topic';

  -- another person: sees nothing, cannot mark anything
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  select count(*) into n from public.lesson_resources where lesson_id = vid1;
  if n <> 0 then raise exception 'a person who is not enrolled must not read study material, saw %', n; end if;
  begin perform public.record_resource_view(res_img); raise exception 'a non-learner must not mark material opened';
  exception when others then
    if sqlerrm <> 'resource_not_found' then raise; end if;
    raise notice 'ok: not enrolled, no access'; end;
  if (select count(*) from public.lesson_fold_log) <> 0 then raise exception 'the fold log is for staff only'; end if;

  -- a learner cannot write material
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin insert into public.lesson_resources (tenant_id, lesson_id, kind, title, external_url) values (t, vid1, 'link', 'mine', 'https://x.example'); raise exception 'learner write must be refused';
  exception when insufficient_privilege or others then
    if sqlerrm like '%must be refused' then raise; end if;
    raise notice 'ok: a learner cannot add study material'; end;
end $$;

-- ================= migration 38: a run of four or more is never folded; staff attach by hand
do $$
declare
  t   uuid := (select id from public.tenants where slug = 'cloudcadre');
  staff uuid;
  u9  uuid := gen_random_uuid();  m9 uuid;
  course uuid; mon uuid; v3 uuid; v4 uuid; p1 uuid; p2 uuid; p3 uuid; p4 uuid; short uuid;
  a1 uuid; n int; r text;
begin
  reset role;
  select m.user_id into staff from public.member_roles mr
    join public.role_permissions rp on rp.role_id = mr.role_id and rp.permission_key = 'course.manage'
    join public.tenant_members m on m.id = mr.member_id
   where mr.tenant_id = t and mr.scope_type = 'tenant' and m.user_id is not null limit 1;
  if staff is null then raise exception 'test needs a staff member with course.manage'; end if;
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values (u9, 'topic-z@example.com', 'authenticated', 'authenticated', '{}');
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u9, 'Z', 'topic-z@example.com', now()) returning id into m9;

  insert into public.courses (tenant_id, slug, title, status) values (t, 'sql-topics-run', 'Run course', 'published') returning id into course;
  insert into public.course_sections (tenant_id, course_id, title, position, is_published) values (t, course, 'Month 1', 1, true) returning id into mon;
  insert into public.media_assets (tenant_id, kind, provider, title, status, storage_bucket, storage_path) values (t, 'document', 'supabase', 'r.pdf', 'ready', 'course-media', 't/r.pdf') returning id into a1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, mon, 'video', 'V3', 1, true) returning id into v3;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, mon, 'pdf', 'P1', 2, true, a1) returning id into p1;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, mon, 'pdf', 'P2', 3, true, a1) returning id into p2;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, mon, 'pdf', 'P3', 4, true, a1) returning id into p3;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, mon, 'pdf', 'P4', 5, true, a1) returning id into p4;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, mon, 'video', 'V4', 6, true) returning id into v4;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, media_asset_id) values (t, course, mon, 'pdf', 'Short', 7, true, a1) returning id into short;

  n := private.fold_course_lessons(course);
  if n <> 1 then raise exception 'only the single PDF after V4 may fold, folded %', n; end if;
  if exists (select 1 from public.lesson_resources where lesson_id = v3) then raise exception 'a run of four must not be folded into the video'; end if;
  if (select count(*) from public.lessons where id in (p1, p2, p3, p4) and deleted_at is null and needs_look) <> 4 then raise exception 'the four loose PDFs must stay and be flagged'; end if;
  if not exists (select 1 from public.lesson_resources where lesson_id = v4 and title = 'Short') then raise exception 'a lone PDF after a video folds'; end if;
  raise notice 'ok: four in a row stay loose, one folds';

  -- staff attach one by hand; the topics renumber
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', staff, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.attach_lesson_to_topic(p2, v3);
  reset role;
  if not exists (select 1 from public.lesson_resources where lesson_id = v3 and title = 'P2') then raise exception 'P2 must be under V3'; end if;
  if (select array_agg(title order by position) from public.lessons where course_id = course and deleted_at is null) <> array['V3', 'P1', 'P3', 'P4', 'V4'] then
    raise exception 'topics must renumber: %', (select array_agg(title order by position) from public.lessons where course_id = course and deleted_at is null);
  end if;
  raise notice 'ok: staff can attach a loose lesson, numbers close the gap';

  -- a learner cannot
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u9, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  begin perform public.attach_lesson_to_topic(p3, v3); raise exception 'a learner must not attach';
  exception when others then
    if sqlerrm <> 'lesson_not_found' then raise; end if;
    raise notice 'ok: a learner cannot attach'; end;
  reset role;
end $$;
