-- =============================================================================
-- b3_topics.sql  —  a topic is one video plus the study material that belongs to it (plan/18)
--
-- A topic is a `lessons` row. Its video is `lessons.media_asset_id` (or a Teams link in `external_url`), its study
-- material is `lesson_resources` (PDF, picture, reading, link, lab, class recording, file). Learners study by topic
-- number: month position . position among the month's published topics (2.5). The number is computed, never stored.
--
--  1. lesson_resources grows: kind, link/reading/lab content, class recording; a file is no longer required.
--  2. topic_item_views: which study material a learner has opened ("Opened" / "1 of 5 opened"). Never blocks completion.
--  3. lesson_notes.resource_id: which PDF or picture a note was written on.
--  4. lessons.needs_look: set by the fold below, cleared when staff save the topic.
--  5. Fold: every course's loose PDFs, pictures, readings, links and labs move into the topic (video) before them.
--     Nothing is deleted: the old lessons are soft-deleted and listed in lesson_fold_log, notes follow the topic,
--     class links keep working through resolve_old_lesson().
-- =============================================================================

-- ------------------------------------------------------------ 1. lesson_resources
alter table public.lesson_resources
  add column if not exists kind            text not null default 'pdf',
  add column if not exists external_url    text,
  add column if not exists body            jsonb,
  add column if not exists live_session_id uuid,
  add column if not exists deleted_at      timestamptz,
  add column if not exists created_at      timestamptz not null default now();
alter table public.lesson_resources alter column media_asset_id drop not null;

alter table public.lesson_resources
  add constraint lesson_resources_kind_ok check (kind in ('pdf', 'image', 'article', 'link', 'lab', 'recording', 'download')),
  add constraint lesson_resources_url_https check (external_url is null or external_url ~ '^https://'),
  add constraint lesson_resources_shape check (case kind
    when 'pdf' then media_asset_id is not null
    when 'image' then media_asset_id is not null
    when 'download' then media_asset_id is not null
    when 'link' then external_url is not null
    when 'article' then body is not null
    when 'lab' then body is not null or external_url is not null
    when 'recording' then media_asset_id is not null or external_url is not null or live_session_id is not null
  end),
  add constraint lesson_resources_session_fk foreign key (tenant_id, live_session_id)
    references public.live_sessions (tenant_id, id) on delete set null (live_session_id),
  add constraint lesson_resources_title_len check (char_length(btrim(title)) between 1 and 160);

create index if not exists lesson_resources_lesson_live_idx on public.lesson_resources (lesson_id, position) where deleted_at is null;
create index if not exists lesson_resources_session_fk_idx on public.lesson_resources (live_session_id) where live_session_id is not null;

-- ------------------------------------------------------------ 2. what a learner has opened
create table public.topic_item_views (
  tenant_id       uuid not null,
  member_id       uuid not null,
  resource_id     uuid not null references public.lesson_resources (id) on delete cascade,
  first_opened_at timestamptz not null default now(),
  last_opened_at  timestamptz not null default now(),
  primary key (member_id, resource_id),
  foreign key (tenant_id, member_id) references public.tenant_members (tenant_id, id) on delete cascade
);
create index topic_item_views_resource_idx on public.topic_item_views (resource_id);
alter table public.topic_item_views enable row level security;
create policy topic_item_views_owner_select on public.topic_item_views for select to authenticated
  using (member_id in (select private.my_member_ids()));
grant select on public.topic_item_views to authenticated;

-- The only way to write a view: the learner must be able to read the topic (enrolled and not expired, or a free preview).
create or replace function public.record_resource_view(p_resource uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_r public.lesson_resources;
  v_l public.lessons;
  v_m uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_r from public.lesson_resources where id = p_resource and deleted_at is null;
  if not found then raise exception 'resource_not_found' using errcode = 'P0002'; end if;
  select * into v_l from public.lessons where id = v_r.lesson_id and is_published and deleted_at is null;
  if not found then raise exception 'resource_not_found' using errcode = 'P0002'; end if;
  select m.id into v_m from public.tenant_members m
   where m.tenant_id = v_l.tenant_id and m.user_id = (select auth.uid()) and m.status = 'active';
  if v_m is null then raise exception 'resource_not_found' using errcode = 'P0002'; end if;
  if not (v_l.is_preview or v_l.course_id in (select private.my_course_ids())) then
    raise exception 'resource_not_found' using errcode = 'P0002';
  end if;
  insert into public.topic_item_views (tenant_id, member_id, resource_id)
  values (v_l.tenant_id, v_m, p_resource)
  on conflict (member_id, resource_id) do update set last_opened_at = now();
end $$;
revoke all on function public.record_resource_view(uuid) from public, anon;
grant execute on function public.record_resource_view(uuid) to authenticated;

-- ------------------------------------------------------------ 3. notes know their material
alter table public.lesson_notes
  add column if not exists resource_id uuid references public.lesson_resources (id) on delete set null;
create index if not exists lesson_notes_resource_idx on public.lesson_notes (resource_id) where resource_id is not null;

-- A note's owner, tenant, topic and kind never change. A note may name a study material only if it belongs to that topic.
-- (The fold below sets app.fold to move notes between topics once; nothing else can.)
create or replace function private.lesson_notes_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.lesson_notes n where n.member_id = new.member_id and n.lesson_id = new.lesson_id) >= 500 then
      raise exception 'too_many_notes' using errcode = 'P0001';
    end if;
    if new.resource_id is not null and not exists (
      select 1 from public.lesson_resources r where r.id = new.resource_id and r.lesson_id = new.lesson_id and r.deleted_at is null) then
      raise exception 'resource_not_in_topic' using errcode = 'P0001';
    end if;
  else
    if coalesce(current_setting('app.fold', true), '') <> '1' then
      new.lesson_id := old.lesson_id; new.resource_id := old.resource_id;
    end if;
    new.member_id := old.member_id; new.tenant_id := old.tenant_id; new.kind := old.kind;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ------------------------------------------------------------ 4. flag for staff
alter table public.lessons add column if not exists needs_look boolean not null default false;

-- ------------------------------------------------------------ 5. fold old lessons into topics
create table public.lesson_fold_log (
  old_lesson_id uuid primary key,
  tenant_id     uuid not null,
  course_id     uuid not null,
  topic_id      uuid not null,
  resource_id   uuid,
  reason        text not null check (reason in ('folded', 'loose')),
  folded_at     timestamptz not null default now()
);
create index lesson_fold_log_topic_idx on public.lesson_fold_log (topic_id);
alter table public.lesson_fold_log enable row level security;
call private.rls_staff_only('lesson_fold_log', 'course.manage');

-- Old addresses (/learn/ceap/<old lesson id>) lead to the topic the lesson became. Returns only an id: the page that
-- opens it applies the usual row-level security.
create or replace function public.resolve_old_lesson(p_lesson uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select f.topic_id from public.lesson_fold_log f where f.old_lesson_id = p_lesson and f.reason = 'folded' limit 1
$$;
revoke all on function public.resolve_old_lesson(uuid) from public, anon;
grant execute on function public.resolve_old_lesson(uuid) to authenticated;

-- One course. Reading order: month, part, position. A video, class recording or audio lesson starts a topic. A PDF,
-- picture, reading, link, lab or file that follows it in the same part becomes its study material. The same kinds with no
-- video before them stay topics of their own (flagged). Quizzes, tests and assignments stay topics. Parts are flattened:
-- topics sit directly under their month, and the part rows are unpublished (kept, not deleted). Safe to run again.
create or replace function private.fold_course_lessons(p_course uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  r        record;
  e        record;
  v_part   uuid;
  v_topic  uuid;
  v_kind   text;
  v_res    uuid;
  v_seq    int;
  v_folded int := 0;
  v_empty  boolean;
begin
  perform set_config('app.fold', '1', true);

  for r in
    with recursive tree as (
      select s.id, s.id as root, s.position as p0, array[s.position] as path
        from public.course_sections s where s.course_id = p_course and s.parent_id is null and s.deleted_at is null
      union all
      select c.id, t.root, t.p0, t.path || c.position
        from public.course_sections c join tree t on c.parent_id = t.id where c.deleted_at is null)
    select l.id, l.tenant_id, l.section_id, l.type, l.title, l.media_asset_id, l.external_url, l.body
      from public.lessons l join tree t on t.id = l.section_id
     where l.course_id = p_course and l.deleted_at is null
     order by t.p0, t.path, l.position, l.created_at
  loop
    if v_part is distinct from r.section_id then v_part := r.section_id; v_topic := null; end if;

    if r.type in ('video', 'live', 'audio') then
      v_topic := r.id;
    elsif r.type in ('quiz', 'test', 'assignment') then
      v_topic := null;
    else
      v_kind := case r.type when 'pdf' then 'pdf' when 'image' then 'image' when 'article' then 'article'
                            when 'external_link' then 'link' when 'lab' then 'lab' else 'download' end;
      v_empty := case v_kind
        when 'pdf' then r.media_asset_id is null when 'image' then r.media_asset_id is null when 'download' then r.media_asset_id is null
        when 'article' then r.body is null when 'link' then r.external_url is null
        else r.body is null and r.external_url is null end;

      if v_topic is null or v_empty then
        -- nothing to attach it to, or nothing in it to attach: it stays a topic and staff are asked to look
        update public.lessons set needs_look = true where id = r.id;
        insert into public.lesson_fold_log (old_lesson_id, tenant_id, course_id, topic_id, reason)
        values (r.id, r.tenant_id, p_course, r.id, 'loose') on conflict do nothing;
        continue;
      end if;

      select coalesce(max(position), 0) + 1 into v_seq from public.lesson_resources where lesson_id = v_topic;
      insert into public.lesson_resources (tenant_id, lesson_id, kind, title, media_asset_id, external_url, body, allow_download, position)
      values (r.tenant_id, v_topic, v_kind, left(btrim(r.title), 160),
              case when v_kind in ('pdf', 'image', 'download') then r.media_asset_id end,
              r.external_url, case when v_kind in ('article', 'lab') then r.body end, false, v_seq)
      returning id into v_res;

      update public.lesson_notes set lesson_id = v_topic, resource_id = v_res where lesson_id = r.id;

      if exists (select 1 from public.lesson_progress p where p.lesson_id = r.id) then
        insert into public.topic_item_views (tenant_id, member_id, resource_id, first_opened_at, last_opened_at)
        select p.tenant_id, p.member_id, v_res, p.first_viewed_at, p.last_viewed_at from public.lesson_progress p where p.lesson_id = r.id
        on conflict do nothing;
        delete from public.lesson_progress where lesson_id = r.id;
        update public.lessons set needs_look = true where id = v_topic;
      end if;

      update public.live_sessions set lesson_id = v_topic where lesson_id = r.id;
      update public.lessons set deleted_at = now(), is_published = false where id = r.id;
      insert into public.lesson_fold_log (old_lesson_id, tenant_id, course_id, topic_id, resource_id, reason)
      values (r.id, r.tenant_id, p_course, v_topic, v_res, 'folded') on conflict do nothing;
      v_folded := v_folded + 1;
    end if;
  end loop;

  -- a topic that took six or more items is worth a look
  update public.lessons l set needs_look = true
   where l.course_id = p_course and l.deleted_at is null
     and (select count(*) from public.lesson_resources x where x.lesson_id = l.id and x.deleted_at is null) >= 6;

  -- flatten: every remaining lesson sits directly under its month, numbered 1..n in reading order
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
  perform set_config('app.fold', '', true);
  return v_folded;
end $$;
revoke all on function private.fold_course_lessons(uuid) from public, anon, authenticated;

do $$
declare c record;
begin
  for c in select id from public.courses where deleted_at is null loop
    perform private.fold_course_lessons(c.id);
  end loop;
end $$;
