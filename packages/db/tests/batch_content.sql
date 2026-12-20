-- Migration 40: each batch of a course sees only its own recordings.
-- Run with `node scripts/db-test.mjs packages/db/tests/batch_content.sql` (after migration 40 is applied). Rolled back at the end.
do $$
declare
  t     uuid := (select id from public.tenants where slug = 'cloudcadre');
  staff uuid;
  u1 uuid := gen_random_uuid();  m1 uuid;  e1 uuid;   -- ends up in batch 1
  u2 uuid := gen_random_uuid();  m2 uuid;  e2 uuid;   -- batch 2
  u3 uuid := gen_random_uuid();  m3 uuid;  e3 uuid;   -- no batch (joined after batches existed)
  course uuid; mon uuid; vid uuid; rec_old uuid; rec_two uuid; item_old uuid; item_pdf uuid; asset uuid;
  b1 uuid; b2 uuid; s1 uuid; n int; r text;
begin
  select m.user_id into staff from public.member_roles mr
    join public.role_permissions rp on rp.role_id = mr.role_id and rp.permission_key = 'batch.manage'
    join public.tenant_members m on m.id = mr.member_id
   where mr.tenant_id = t and mr.scope_type = 'tenant' and m.user_id is not null limit 1;
  if staff is null then raise exception 'test needs a staff member with batch.manage'; end if;
  insert into public.tenant_entitlements (tenant_id, feature_key, enabled) values (t, 'cohort.batches', true)
  on conflict (tenant_id, feature_key) do update set enabled = true;

  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (u1, 'batch-1@example.com', 'authenticated', 'authenticated', '{}'),
    (u2, 'batch-2@example.com', 'authenticated', 'authenticated', '{}'),
    (u3, 'batch-3@example.com', 'authenticated', 'authenticated', '{}');
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u1, 'One', 'batch-1@example.com', now()) returning id into m1;
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u2, 'Two', 'batch-2@example.com', now()) returning id into m2;
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u3, 'Three', 'batch-3@example.com', now()) returning id into m3;

  insert into public.courses (tenant_id, slug, title, status) values (t, 'sql-batch-course', 'SQL batch course', 'published') returning id into course;
  insert into public.course_sections (tenant_id, course_id, title, position, is_published) values (t, course, 'Month 1', 1, true) returning id into mon;
  insert into public.media_assets (tenant_id, kind, provider, title, status, storage_bucket, storage_path) values (t, 'document', 'supabase', 'a.pdf', 'ready', 'course-media', 't/batch.pdf') returning id into asset;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published) values (t, course, mon, 'video', 'Course video', 1, true) returning id into vid;
  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, external_url) values (t, course, mon, 'live', 'Class of batch 1', 2, true, 'https://teams.microsoft.com/l/1') returning id into rec_old;
  insert into public.lesson_resources (tenant_id, lesson_id, kind, title, external_url, position) values (t, vid, 'recording', 'Doubt class', 'https://teams.microsoft.com/l/2', 1) returning id into item_old;
  insert into public.lesson_resources (tenant_id, lesson_id, kind, title, media_asset_id, position) values (t, vid, 'pdf', 'Notes for all', asset, 2) returning id into item_pdf;
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m1, course, 'admin') returning id into e1;

  -- ================= before any batch: nothing changes
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if (select count(*) from public.lessons where course_id = course) <> 2 then raise exception 'without batches the learner sees the video and the recording'; end if;
  if (select count(*) from public.lesson_resources where lesson_id = vid) <> 2 then raise exception 'without batches the learner sees both materials'; end if;
  raise notice 'ok: a course without batches behaves as before';

  begin perform public.open_batch(course, null, 'Sneaky', null, true); raise exception 'a learner must not open a batch';
  exception when others then
    if sqlerrm <> 'not_allowed' then raise; end if;
    raise notice 'ok: a learner cannot create a batch'; end;

  -- ================= staff open batch 1 (taking what exists) and batch 2
  perform set_config('request.jwt.claims', json_build_object('sub', staff, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  b1 := public.open_batch(course, null, 'SQL Batch 1', null, true);
  b2 := public.open_batch(course, null, 'SQL Batch 2', null, false);
  reset role;
  -- both batches were born in this transaction; make "first" unambiguous
  update public.batches set created_at = now() - interval '1 day' where id = b1;
  if (select batch_id from public.enrollments where id = e1) <> b1 then raise exception 'the existing student moves into batch 1'; end if;
  if (select batch_id from public.lessons where id = rec_old) <> b1 then raise exception 'the existing recording moves into batch 1'; end if;
  if (select batch_id from public.lesson_resources where id = item_old) <> b1 then raise exception 'the recording attached to a topic moves into batch 1'; end if;
  if (select batch_id from public.lessons where id = vid) is not null or (select batch_id from public.lesson_resources where id = item_pdf) is not null then
    raise exception 'course videos and notes stay shared';
  end if;
  raise notice 'ok: the first batch takes existing students and recordings, the rest stays shared';

  insert into public.lessons (tenant_id, course_id, section_id, type, title, position, is_published, external_url, batch_id, completion_rule)
  values (t, course, mon, 'live', 'Class of batch 2', 3, true, 'https://teams.microsoft.com/l/3', b2, '{"type":"watch_pct","pct":90}') returning id into rec_two;
  insert into public.enrollments (tenant_id, member_id, course_id, source, batch_id) values (t, m2, course, 'admin', b2) returning id into e2;
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m3, course, 'admin') returning id into e3;
  insert into public.live_sessions (tenant_id, course_id, batch_id, title, starts_at, ends_at, join_url)
  values (t, course, b1, 'Batch 1 class', now() - interval '5 minutes', now() + interval '1 hour', 'https://teams.microsoft.com/l/4') returning id into s1;

  -- ================= batch 2 cannot reach batch 1
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u2, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if (select array_agg(title order by position) from public.lessons where course_id = course) <> array['Course video', 'Class of batch 2'] then
    raise exception 'batch 2 sees the video and its own recording only, got %', (select array_agg(title) from public.lessons where course_id = course);
  end if;
  if (select array_agg(title) from public.lesson_resources where lesson_id = vid) <> array['Notes for all'] then raise exception 'batch 2 must not see batch 1 material'; end if;
  begin perform public.record_lesson_progress(rec_old, null, 0, 100, false); raise exception 'batch 2 must not record progress on batch 1';
  exception when others then
    if sqlerrm <> 'lesson_locked' then raise; end if; end;
  begin perform public.record_resource_view(item_old); raise exception 'batch 2 must not open batch 1 material';
  exception when others then
    if sqlerrm <> 'resource_not_found' then raise; end if; end;
  if exists (select 1 from public.live_sessions where id = s1) then raise exception 'batch 2 must not see the batch 1 class'; end if;
  begin perform public.join_live_session(s1); raise exception 'batch 2 must not join';
  exception when others then
    if sqlerrm <> 'session_not_found' then raise; end if; end;
  begin insert into public.lesson_notes (tenant_id, member_id, lesson_id, kind, body) values (t, m2, rec_old, 'note', 'x'); raise exception 'batch 2 must not write a note on batch 1';
  exception when others then
    if sqlerrm like '%must not write%' then raise; end if; end;
  if exists (select 1 from public.my_lesson_locks(course)) then raise exception 'hidden lessons must not be listed as locks'; end if;
  raise notice 'ok: batch 2 cannot read, open, progress, note or join anything of batch 1';

  -- its own progress counts only what it can see: video + its recording
  perform public.record_lesson_progress(vid, null, 0, 100, false);
  perform public.record_lesson_progress(rec_two, null, 0, 100, false);
  reset role;
  if (select lessons_total from public.enrollments where id = e2) <> 2 or (select progress_pct from public.enrollments where id = e2) <> 100 then
    raise exception 'batch 2 must be able to finish, got % of %', (select lessons_completed from public.enrollments where id = e2), (select lessons_total from public.enrollments where id = e2);
  end if;
  raise notice 'ok: progress counts only the lessons of this batch';

  -- ================= batch 1 and a student with no batch
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if (select array_agg(title order by position) from public.lessons where course_id = course) <> array['Course video', 'Class of batch 1'] then raise exception 'batch 1 sees its own'; end if;
  if (select count(*) from public.lesson_resources where lesson_id = vid) <> 2 then raise exception 'batch 1 sees its material and the shared notes'; end if;
  if public.join_live_session(s1) <> 'https://teams.microsoft.com/l/4' then raise exception 'batch 1 joins its class'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if (select array_agg(title) from public.lessons where course_id = course) <> array['Course video'] then raise exception 'no batch means no recordings'; end if;
  if (select array_agg(title) from public.lesson_resources where lesson_id = vid) <> array['Notes for all'] then raise exception 'no batch means shared material only'; end if;
  raise notice 'ok: batch 1 sees its own; a student with no batch sees only shared content';

  begin perform public.set_student_batch(course, b1, array[e3], '{}'); raise exception 'a learner must not move students';
  exception when others then
    if sqlerrm <> 'not_allowed' then raise; end if; end;

  -- ================= staff move a student
  perform set_config('request.jwt.claims', json_build_object('sub', staff, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  n := public.set_student_batch(course, b2, array[e3], '{}');
  if n <> 1 then raise exception 'one student should have moved, got %', n; end if;
  if (select count(*) from public.lessons where course_id = course) <> 3 then raise exception 'staff see every batch'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u3, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  if (select array_agg(title order by position) from public.lessons where course_id = course) <> array['Course video', 'Class of batch 2'] then
    raise exception 'after the move the student sees batch 2';
  end if;
  raise notice 'ok: the admin moves a student and their content follows';
  reset role;

  -- the video and batch 1's class; batch 2's is not part of the public syllabus
  if (select lesson_count from public.courses where id = course) <> 2 then raise exception 'the public lesson count is shared plus the first batch, got %', (select lesson_count from public.courses where id = course); end if;
  begin delete from public.batches where id = b1; raise exception 'a batch with content must not be deleted';
  exception when foreign_key_violation then raise notice 'ok: a batch with content cannot be deleted'; end;

  raise exception 'batch_content_ok';
exception when others then
  if sqlerrm <> 'batch_content_ok' then raise; end if;
  raise notice 'PASS batch_content';
end $$;
