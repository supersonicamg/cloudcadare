-- =============================================================================
-- b4_topics_fold_fix.sql  —  a safer fold, and a way for staff to finish it by hand (plan/18 §4)
--
-- Migration 37 folded every PDF that followed a video into that video. On CEAP that put 13 loose PDFs, uploaded in one
-- batch at the end of month 1, under the last class recording. A run of material cannot be matched to a video by
-- position alone. New rule: a run of FOUR OR MORE material lessons in a row is never folded; each stays a topic of its own
-- (flagged), and staff attach each one to the right topic with attach_lesson_to_topic().
--
--   fold_one(lesson, topic)          moves one lesson into a topic as study material (notes, opened marks, classes follow)
--   fold_course_lessons(course)      the fold, with the new rule
--   unfold_topic(topic)              undoes the folds of one topic (used once below, kept for support)
--   attach_lesson_to_topic(l, t)     staff only: the same move, by hand
-- =============================================================================

create or replace function private.fold_one(p_lesson uuid, p_topic uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r       public.lessons;
  v_kind  text;
  v_res   uuid;
  v_seq   int;
begin
  perform set_config('app.fold', '1', true);
  select * into r from public.lessons where id = p_lesson and deleted_at is null;
  if not found then raise exception 'lesson_not_found' using errcode = 'P0002'; end if;
  if p_lesson = p_topic or not exists (select 1 from public.lessons t where t.id = p_topic and t.course_id = r.course_id and t.deleted_at is null) then
    raise exception 'topic_not_found' using errcode = 'P0002';
  end if;
  v_kind := case r.type when 'pdf' then 'pdf' when 'image' then 'image' when 'article' then 'article'
                        when 'external_link' then 'link' when 'lab' then 'lab' when 'document' then 'download' when 'download' then 'download'
                        when 'live' then 'recording' when 'video' then 'recording' else null end;
  if v_kind is null then raise exception 'not_study_material' using errcode = 'P0001'; end if;
  if (v_kind in ('pdf', 'image', 'download') and r.media_asset_id is null) or (v_kind = 'article' and r.body is null)
     or (v_kind = 'link' and r.external_url is null) or (v_kind = 'lab' and r.body is null and r.external_url is null)
     or (v_kind = 'recording' and r.media_asset_id is null and r.external_url is null) then
    raise exception 'lesson_is_empty' using errcode = 'P0001';
  end if;

  select coalesce(max(position), 0) + 1 into v_seq from public.lesson_resources where lesson_id = p_topic;
  insert into public.lesson_resources (tenant_id, lesson_id, kind, title, media_asset_id, external_url, body, allow_download, position)
  values (r.tenant_id, p_topic, v_kind, left(btrim(r.title), 160),
          case when v_kind in ('pdf', 'image', 'download', 'recording') then r.media_asset_id end,
          r.external_url, case when v_kind in ('article', 'lab') then r.body end, false, v_seq)
  returning id into v_res;

  update public.lesson_notes set lesson_id = p_topic, resource_id = v_res where lesson_id = p_lesson;
  if exists (select 1 from public.lesson_progress p where p.lesson_id = p_lesson) then
    insert into public.topic_item_views (tenant_id, member_id, resource_id, first_opened_at, last_opened_at)
    select p.tenant_id, p.member_id, v_res, p.first_viewed_at, p.last_viewed_at from public.lesson_progress p where p.lesson_id = p_lesson
    on conflict do nothing;
    delete from public.lesson_progress where lesson_id = p_lesson;
    update public.lessons set needs_look = true where id = p_topic;
  end if;
  update public.live_sessions set lesson_id = p_topic where lesson_id = p_lesson;
  update public.lessons set deleted_at = now(), is_published = false, needs_look = false where id = p_lesson;
  insert into public.lesson_fold_log (old_lesson_id, tenant_id, course_id, topic_id, resource_id, reason)
  values (p_lesson, r.tenant_id, r.course_id, p_topic, v_res, 'folded')
  on conflict (old_lesson_id) do update set topic_id = excluded.topic_id, resource_id = excluded.resource_id, reason = 'folded', folded_at = now();
  perform set_config('app.fold', '', true);
  return v_res;
end $$;
revoke all on function private.fold_one(uuid, uuid) from public, anon, authenticated;

create or replace function private.renumber_course_topics(p_course uuid) returns void
language sql security definer set search_path = '' as $$
  with ord as (
    select l.id, row_number() over (partition by l.section_id order by l.position, l.created_at) as rn
      from public.lessons l where l.course_id = p_course and l.deleted_at is null)
  update public.lessons l set position = o.rn from ord o where l.id = o.id and l.position is distinct from o.rn
$$;
revoke all on function private.renumber_course_topics(uuid) from public, anon, authenticated;

create or replace function private.fold_course_lessons(p_course uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  r        record;
  e        record;
  v_part   uuid;
  v_topic  uuid;
  v_folded int := 0;
  v_empty  boolean;
begin
  for r in
    with recursive tree as (
      select s.id, s.id as root, s.position as p0, array[s.position] as path
        from public.course_sections s where s.course_id = p_course and s.parent_id is null and s.deleted_at is null
      union all
      select c.id, t.root, t.p0, t.path || c.position
        from public.course_sections c join tree t on c.parent_id = t.id where c.deleted_at is null),
    seq as (
      select l.id, l.tenant_id, l.section_id, l.type, l.title, l.media_asset_id, l.external_url, l.body, t.p0, t.path, l.position, l.created_at,
             (l.type not in ('video', 'live', 'audio', 'quiz', 'test', 'assignment')) as is_material,
             sum(case when l.type in ('video', 'live', 'audio', 'quiz', 'test', 'assignment') then 1 else 0 end)
               over (partition by l.section_id order by t.path, l.position, l.created_at) as grp
        from public.lessons l join tree t on t.id = l.section_id
       where l.course_id = p_course and l.deleted_at is null)
    select s.*, count(*) filter (where s.is_material) over (partition by s.section_id, s.grp) as run_len
      from seq s order by s.p0, s.path, s.position, s.created_at
  loop
    if v_part is distinct from r.section_id then v_part := r.section_id; v_topic := null; end if;

    if r.type in ('video', 'live', 'audio') then
      v_topic := r.id;
    elsif r.type in ('quiz', 'test', 'assignment') then
      v_topic := null;
    else
      v_empty := case r.type
        when 'pdf' then r.media_asset_id is null when 'image' then r.media_asset_id is null
        when 'article' then r.body is null when 'external_link' then r.external_url is null
        when 'lab' then r.body is null and r.external_url is null
        else r.media_asset_id is null end;
      if v_topic is null or v_empty or r.run_len > 3 then
        -- nothing to attach it to, nothing in it, or too many in a row to guess: it stays a topic and staff are asked to look
        update public.lessons set needs_look = true where id = r.id;
        insert into public.lesson_fold_log (old_lesson_id, tenant_id, course_id, topic_id, reason)
        values (r.id, r.tenant_id, p_course, r.id, 'loose') on conflict do nothing;
      else
        perform private.fold_one(r.id, v_topic);
        v_folded := v_folded + 1;
      end if;
    end if;
  end loop;

  update public.lessons l set needs_look = true
   where l.course_id = p_course and l.deleted_at is null
     and (select count(*) from public.lesson_resources x where x.lesson_id = l.id and x.deleted_at is null) >= 6;

  with recursive tree as (
    select s.id, s.id as root, s.position as p0, array[s.position] as path
      from public.course_sections s where s.course_id = p_course and s.parent_id is null and s.deleted_at is null
    union all
    select c.id, t.root, t.p0, t.path || c.position
      from public.course_sections c join tree t on c.parent_id = t.id where c.deleted_at is null),
  ord as (
    select l.id, t.root, row_number() over (partition by t.root order by t.path, l.position, l.created_at) as rn
      from public.lessons l join tree t on t.id = l.section_id
     where l.course_id = p_course and l.deleted_at is null)
  update public.lessons l set section_id = o.root, position = o.rn from ord o
   where l.id = o.id and (l.section_id is distinct from o.root or l.position is distinct from o.rn);
  update public.course_sections set is_published = false where course_id = p_course and parent_id is not null and is_published;

  if v_folded > 0 then
    for e in select id from public.enrollments where course_id = p_course loop
      perform private.recompute_enrollment_progress(e.id);
    end loop;
  end if;
  return v_folded;
end $$;
revoke all on function private.fold_course_lessons(uuid) from public, anon, authenticated;

-- Undo the folds of one topic: the old lessons come back at the end of their month (in the order they were folded),
-- notes go back to them, and the study material rows are retired. "Opened" marks cannot be turned back into progress.
create or replace function private.unfold_topic(p_topic uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  f      record;
  v_n    int := 0;
  v_sec  uuid;
  v_pos  int;
  v_course uuid;
begin
  perform set_config('app.fold', '1', true);
  select section_id, course_id into v_sec, v_course from public.lessons where id = p_topic;
  for f in select * from public.lesson_fold_log where topic_id = p_topic and reason = 'folded' order by folded_at, old_lesson_id loop
    select coalesce(max(position), 0) + 1 into v_pos from public.lessons where section_id = v_sec and deleted_at is null;
    update public.lessons set deleted_at = null, is_published = true, position = v_pos, section_id = v_sec, needs_look = true where id = f.old_lesson_id;
    update public.lesson_notes set lesson_id = f.old_lesson_id, resource_id = null where resource_id = f.resource_id;
    update public.lesson_resources set deleted_at = now() where id = f.resource_id;
    delete from public.lesson_fold_log where old_lesson_id = f.old_lesson_id;
    v_n := v_n + 1;
  end loop;
  perform set_config('app.fold', '', true);
  return v_n;
end $$;
revoke all on function private.unfold_topic(uuid) from public, anon, authenticated;

-- Staff: attach a loose lesson (a PDF, picture, reading, link, lab, file or recording that is its own topic) to a topic.
create or replace function public.attach_lesson_to_topic(p_lesson uuid, p_topic uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_l public.lessons; v_res uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_l from public.lessons where id = p_lesson and deleted_at is null;
  if not found or v_l.tenant_id not in (select private.perm_tenants('course.manage')) then
    raise exception 'lesson_not_found' using errcode = 'P0002';
  end if;
  v_res := private.fold_one(p_lesson, p_topic);
  perform private.renumber_course_topics(v_l.course_id);
  return v_res;
end $$;
revoke all on function public.attach_lesson_to_topic(uuid, uuid) from public, anon;
grant execute on function public.attach_lesson_to_topic(uuid, uuid) to authenticated;

-- One-off: topics that took four or more folded items were guesses. Undo them and fold again with the new rule.
do $$
declare t record; c record;
begin
  for t in select topic_id from public.lesson_fold_log where reason = 'folded' group by topic_id having count(*) >= 4 loop
    perform private.unfold_topic(t.topic_id);
  end loop;
  for c in select id from public.courses where deleted_at is null loop
    perform private.fold_course_lessons(c.id);
    perform private.renumber_course_topics(c.id);
    for t in select id from public.enrollments where course_id = c.id loop
      perform private.recompute_enrollment_progress(t.id);
    end loop;
  end loop;
end $$;
