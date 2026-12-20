-- =============================================================================
-- b6_batch_content.sql  —  each batch of a course sees only its own recordings
--
-- The course is shared. A learner's batch is enrollments.batch_id. Content carries an optional batch:
--   lessons.batch_id / lesson_resources.batch_id
--     set                      -> only learners of that batch
--     empty, class recording   -> everyone, UNTIL the course has its first batch (batch_courses); then nobody
--     empty, anything else     -> everyone enrolled in the course
-- Staff see everything. A course with no batch behaves exactly as before.
--
--  1. The two columns.
--  2. The rule, and the read policies that use it (lessons, study material, scheduled classes).
--  3. The SECURITY DEFINER functions that bypass row-level security: progress, opened material, joining a class.
--  4. Counting: progress and lesson totals leave out what a learner cannot see.
--  5. Staff: open a batch for a course, move students between batches.
-- =============================================================================

-- ------------------------------------------------------------ 1. columns
alter table public.lessons add column if not exists batch_id uuid;
alter table public.lesson_resources add column if not exists batch_id uuid;

-- NO ACTION: a batch that still owns content cannot be deleted, which would otherwise open that content to others.
alter table public.lessons
  add constraint lessons_batch_fk foreign key (tenant_id, batch_id) references public.batches (tenant_id, id),
  add constraint lessons_batch_not_quiz check (batch_id is null or type not in ('quiz', 'test', 'assignment'));
alter table public.lesson_resources
  add constraint lesson_resources_batch_fk foreign key (tenant_id, batch_id) references public.batches (tenant_id, id);

create index if not exists lessons_batch_id_fk_idx on public.lessons (batch_id) where batch_id is not null;
create index if not exists lesson_resources_batch_id_fk_idx on public.lesson_resources (batch_id) where batch_id is not null;

-- ------------------------------------------------------------ 2. the rule
create or replace function private.course_uses_batches(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.batch_courses bc where bc.course_id = p_course)
$$;

-- For one enrolment: may a learner of p_member_batch see an item of p_batch?
create or replace function private.batch_can_see(p_course uuid, p_batch uuid, p_recording boolean, p_member_batch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_batch is not null then coalesce(p_batch = p_member_batch, false)
    when p_recording then not private.course_uses_batches(p_course)
    else true
  end
$$;

-- The same question for the signed-in person (used by the read policies).
create or replace function private.my_batch_sees(p_course uuid, p_batch uuid, p_recording boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_batch is not null then exists (
      select 1 from public.enrollments e
       where e.member_id in (select private.my_member_ids()) and e.course_id = p_course and e.batch_id = p_batch
         and e.status in ('active', 'completed') and (e.expires_at is null or e.expires_at > now()))
    when p_recording then not private.course_uses_batches(p_course)
    else true
  end
$$;

-- Scheduled classes. A batch's class is for that batch once the course has batches; otherwise the old rule.
create or replace function private.my_session_visible(p_course uuid, p_batch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_batch is not null and (p_course is null or private.course_uses_batches(p_course)) then exists (
      select 1 from public.enrollments e
       where e.member_id in (select private.my_member_ids()) and e.batch_id = p_batch
         and e.status in ('active', 'completed') and (e.expires_at is null or e.expires_at > now()))
    else coalesce(p_batch in (select private.my_batch_ids()), false)
      or coalesce(p_course in (select private.my_course_ids()), false)
  end
$$;

revoke all on function private.course_uses_batches(uuid), private.batch_can_see(uuid, uuid, boolean, uuid),
  private.my_batch_sees(uuid, uuid, boolean), private.my_session_visible(uuid, uuid) from public, anon, authenticated;
grant execute on function private.my_batch_sees(uuid, uuid, boolean), private.my_session_visible(uuid, uuid) to authenticated;

drop policy if exists lessons_select on public.lessons;
create policy lessons_select on public.lessons for select to authenticated using (
  (tenant_id in (select private.my_tenant_ids()) and is_published and deleted_at is null and (
     (is_preview and batch_id is null)
     or (course_id in (select private.my_course_ids()) and private.my_batch_sees(course_id, batch_id, type = 'live'))))
  or tenant_id in (select private.perm_tenants('course.view_all')));

-- Study material: the topic must be readable (the subquery obeys the policy above) and the item's batch must match.
drop policy if exists lesson_resources_select on public.lesson_resources;
create policy lesson_resources_select on public.lesson_resources for select to authenticated using (
  (tenant_id in (select private.my_tenant_ids()) and exists (
     select 1 from public.lessons l where l.id = lesson_resources.lesson_id
        and private.my_batch_sees(l.course_id, coalesce(lesson_resources.batch_id, l.batch_id), lesson_resources.kind = 'recording')))
  or tenant_id in (select private.perm_tenants('course.view_all')));

drop policy if exists live_sessions_select on public.live_sessions;
create policy live_sessions_select on public.live_sessions for select to authenticated using (
  (tenant_id in (select private.my_tenant_ids()) and private.my_session_visible(course_id, batch_id))
  or tenant_id in (select private.perm_tenants('live.manage')));

-- ------------------------------------------------------------ 3. functions that bypass row-level security
-- Another batch's lessons come back as reason 'batch', so record_lesson_progress refuses them; they never block the
-- order of a sequential course.
create or replace function private.lesson_locks(p_enrollment_id uuid)
returns table (lesson_id uuid, reason text, blocking_lesson_id uuid, unlocks_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with e as (
    select en.* from public.enrollments en where en.id = p_enrollment_id
  ),
  course as (
    select c.id, coalesce((c.settings ->> 'sequential')::boolean, false) as sequential from public.courses c join e on e.course_id = c.id
  ),
  mine as (
    select l.*, private.batch_can_see(l.course_id, l.batch_id, l.type = 'live', e.batch_id) as visible
    from public.lessons l join e on e.course_id = l.course_id
    where l.is_published and l.deleted_at is null
  ),
  ordered as (
    select l.id, l.is_mandatory, l.unlock_rule,
           row_number() over (order by s.position, l.position, l.created_at) as rn,
           (lp.status = 'completed') as done
    from mine l
    join public.course_sections s on s.id = l.section_id and s.deleted_at is null and s.is_published
    cross join e
    left join public.lesson_progress lp on lp.enrollment_id = e.id and lp.lesson_id = l.id
    where l.visible
  ),
  judged as (
    select o.id,
           case when coalesce(o.unlock_rule ->> 'type', 'always') = 'days_after_enrolment'
                then e.started_at + make_interval(days => coalesce((o.unlock_rule ->> 'days')::int, 0)) end as drip_at,
           (select p.id from ordered p where (select sequential from course) and p.rn < o.rn and p.is_mandatory and not coalesce(p.done, false) order by p.rn limit 1) as blocker
    from ordered o cross join e
    where not coalesce(o.done, false)
  )
  select j.id,
         case when j.drip_at is not null and j.drip_at > now() then 'drip' else 'sequential' end,
         case when j.drip_at is not null and j.drip_at > now() then null else j.blocker end,
         case when j.drip_at is not null and j.drip_at > now() then j.drip_at end
  from judged j
  where (j.drip_at is not null and j.drip_at > now()) or j.blocker is not null
  union all
  select m.id, 'batch', null::uuid, null::timestamptz from mine m where not m.visible
$$;

create or replace function public.my_lesson_locks(p_course_id uuid)
returns table (lesson_id uuid, reason text, blocking_lesson_id uuid, unlocks_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select k.*
  from public.enrollments e
  join public.tenant_members m on m.id = e.member_id and m.user_id = (select auth.uid())
  cross join lateral private.lesson_locks(e.id) k
  where e.course_id = p_course_id and e.status in ('active', 'completed') and (e.expires_at is null or e.expires_at > now())
    and k.reason <> 'batch'
$$;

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
  if not ((v_l.is_preview and v_l.batch_id is null)
          or (v_l.course_id in (select private.my_course_ids()) and private.my_batch_sees(v_l.course_id, v_l.batch_id, v_l.type = 'live')))
     or not private.my_batch_sees(v_l.course_id, coalesce(v_r.batch_id, v_l.batch_id), v_r.kind = 'recording') then
    raise exception 'resource_not_found' using errcode = 'P0002';
  end if;
  insert into public.topic_item_views (tenant_id, member_id, resource_id)
  values (v_l.tenant_id, v_m, p_resource)
  on conflict (member_id, resource_id) do update set last_opened_at = now();
end $$;

create or replace function public.join_live_session(p_session uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_s public.live_sessions;
  v_m public.tenant_members;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_s from public.live_sessions where id = p_session;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  select * into v_m from public.tenant_members where tenant_id = v_s.tenant_id and user_id = (select auth.uid()) and status = 'active';
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  -- the same rule as who may read the session
  if not private.my_session_visible(v_s.course_id, v_s.batch_id) then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  if v_s.status = 'cancelled' then raise exception 'session_cancelled' using errcode = 'P0001'; end if;
  if now() < v_s.starts_at - interval '10 minutes' then raise exception 'not_open_yet' using errcode = 'P0001'; end if;
  if now() > v_s.ends_at then raise exception 'session_over' using errcode = 'P0001'; end if;
  if v_s.join_url is null then raise exception 'no_link' using errcode = 'P0001'; end if;

  insert into public.attendance_records (tenant_id, live_session_id, member_id, status, joined_at, source)
  values (v_s.tenant_id, v_s.id, v_m.id, case when now() > v_s.starts_at + interval '10 minutes' then 'late' else 'present' end, now(), 'auto')
  on conflict (live_session_id, member_id) do nothing;
  return v_s.join_url;
end $$;

-- ------------------------------------------------------------ 4. counting
create or replace function private.recompute_enrollment_progress(p_enrollment uuid)
returns numeric
language plpgsql security definer set search_path = '' as $$
declare
  v_e         public.enrollments;
  v_total     int;
  v_done      int;
  v_pct       numeric(5,2);
  v_threshold numeric;
begin
  select * into v_e from public.enrollments where id = p_enrollment;

  select count(*) filter (where l.is_mandatory),
         count(*) filter (where l.is_mandatory and lp.status = 'completed')
    into v_total, v_done
  from public.lessons l
  left join public.lesson_progress lp on lp.lesson_id = l.id and lp.enrollment_id = p_enrollment
  where l.course_id = v_e.course_id and l.is_published and l.deleted_at is null
    and private.batch_can_see(l.course_id, l.batch_id, l.type = 'live', v_e.batch_id);

  v_pct := case when v_total = 0 then 0 else round(v_done * 100.0 / v_total, 2) end;
  select coalesce((c.settings ->> 'completion_threshold_pct')::numeric, 100) into v_threshold
  from public.courses c where c.id = v_e.course_id;

  update public.enrollments
     set lessons_total = v_total, lessons_completed = v_done, progress_pct = v_pct,
         status       = case when v_pct >= v_threshold and status = 'active' then 'completed' else status end,
         completed_at = case when v_pct >= v_threshold and completed_at is null then now() else completed_at end
   where id = p_enrollment;

  if v_pct >= v_threshold and v_e.completed_at is null then
    insert into public.outbox_events (tenant_id, event_type, aggregate_type, aggregate_id, payload)
    values (v_e.tenant_id, 'course.completed', 'enrollment', p_enrollment,
            jsonb_build_object('member_id', v_e.member_id, 'course_id', v_e.course_id));
    perform private.award_xp(v_e.tenant_id, v_e.member_id, 100, 'course.completed', 'course', v_e.course_id,
                             'course:' || v_e.course_id || ':' || v_e.member_id);
  end if;
  return v_pct;
end $$;

-- A learner who joins or changes batch has a different set of lessons.
create or replace function private.enrollment_batch_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and ((tg_op = 'INSERT' and new.batch_id is not null)
                                or (tg_op = 'UPDATE' and new.batch_id is distinct from old.batch_id)) then
    perform private.recompute_enrollment_progress(new.id);
  end if;
  return null;
end $$;
revoke all on function private.enrollment_batch_changed() from public, anon, authenticated;
create trigger enrollments_batch_trg after insert or update of batch_id
  on public.enrollments for each row execute function private.enrollment_batch_changed();

-- The public syllabus (titles on the course page, the lesson count) is the shared lessons plus those of the course's
-- FIRST batch, so it neither empties when recordings move into a batch nor repeats itself with every new batch.
create or replace function private.syllabus_batch(p_course uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b.id from public.batch_courses bc join public.batches b on b.id = bc.batch_id
   where bc.course_id = p_course order by b.created_at, b.id limit 1
$$;
revoke all on function private.syllabus_batch(uuid) from public, anon, authenticated;

create or replace function private.maintain_course_lesson_count()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_course uuid := coalesce(new.course_id, old.course_id);
begin
  update public.courses c set lesson_count = (
    select count(*) from public.lessons l
    where l.course_id = v_course and l.is_published and l.is_mandatory and l.deleted_at is null
      and (l.batch_id is null or l.batch_id = private.syllabus_batch(v_course))
  ) where c.id = v_course;
  return null;
end $$;
drop trigger if exists lessons_count_trg on public.lessons;
create trigger lessons_count_trg after insert or delete or update of is_published, is_mandatory, deleted_at, course_id, batch_id
  on public.lessons for each row execute function private.maintain_course_lesson_count();

-- ------------------------------------------------------------ 5. staff
-- Creates a batch (p_batch null) or takes an existing one, and links it to the course. With p_take_existing, the
-- course's recordings and students that have no batch yet move into it, so switching batches on hides nothing from them.
create or replace function public.open_batch(
  p_course uuid, p_batch uuid, p_name text, p_start date, p_take_existing boolean
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_course public.courses;
  v_batch  uuid := p_batch;
  v_name   text := nullif(left(btrim(coalesce(p_name, '')), 80), '');
  v_staff  uuid;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_course from public.courses c where c.id = p_course and c.deleted_at is null;
  if not found then raise exception 'course_not_found' using errcode = 'P0002'; end if;
  v_staff := private.require_list_staff(v_course.tenant_id);   -- enrollment.manage and a two-step session
  if not (private.has_perm(v_course.tenant_id, 'batch.manage') and private.has_perm(v_course.tenant_id, 'course.manage')
          and private.feature_enabled(v_course.tenant_id, 'cohort.batches')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  if v_batch is null then
    if v_name is null then raise exception 'name_required' using errcode = '22023'; end if;
    if exists (select 1 from public.batches b where b.tenant_id = v_course.tenant_id and lower(b.name) = lower(v_name)) then
      raise exception 'name_taken' using errcode = '23505';
    end if;
    insert into public.batches (tenant_id, code, name, start_date, status)
    values (v_course.tenant_id, 'b-' || substr(md5(gen_random_uuid()::text), 1, 8), v_name, p_start,
            case when p_start > current_date then 'upcoming' else 'ongoing' end)
    returning id into v_batch;
  elsif not exists (select 1 from public.batches b where b.tenant_id = v_course.tenant_id and b.id = v_batch) then
    raise exception 'batch_not_found' using errcode = 'P0002';
  end if;

  insert into public.batch_courses (tenant_id, batch_id, course_id) values (v_course.tenant_id, v_batch, p_course)
  on conflict do nothing;

  if p_take_existing then
    update public.lessons set batch_id = v_batch
     where course_id = p_course and type = 'live' and batch_id is null and not is_preview and deleted_at is null;
    update public.lesson_resources r set batch_id = v_batch
      from public.lessons l
     where l.id = r.lesson_id and l.course_id = p_course and l.batch_id is null
       and r.kind = 'recording' and r.batch_id is null and r.deleted_at is null;
    update public.enrollments set batch_id = v_batch
     where course_id = p_course and batch_id is null and status in ('active', 'paused', 'completed');
    update public.access_whitelist set batch_id = v_batch
     where course_id = p_course and batch_id is null and status = 'waiting';
  end if;

  insert into public.audit_logs (tenant_id, actor_user_id, actor_member_id, action, entity_type, entity_id, changes)
  values (v_course.tenant_id, (select auth.uid()), v_staff, 'batch.opened', 'batch', v_batch,
          jsonb_build_object('course_id', p_course, 'took_existing', p_take_existing));
  return v_batch;
end $$;

-- Puts students of one course into a batch (p_batch null takes them out). Both people who have access and people on the
-- learner list who have not joined yet. Returns how many changed.
create or replace function public.set_student_batch(
  p_course uuid, p_batch uuid, p_enrollments uuid[], p_list uuid[]
) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_course public.courses;
  v_staff  uuid;
  v_a      int;
  v_b      int;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_course from public.courses c where c.id = p_course and c.deleted_at is null;
  if not found then raise exception 'course_not_found' using errcode = 'P0002'; end if;
  v_staff := private.require_list_staff(v_course.tenant_id);
  if not private.feature_enabled(v_course.tenant_id, 'cohort.batches') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_batch is not null and not exists (
    select 1 from public.batch_courses bc where bc.tenant_id = v_course.tenant_id and bc.batch_id = p_batch and bc.course_id = p_course) then
    raise exception 'batch_not_found' using errcode = 'P0002';
  end if;

  update public.enrollments set batch_id = p_batch
   where id = any (coalesce(p_enrollments, '{}')) and course_id = p_course
     and status in ('active', 'paused', 'completed') and batch_id is distinct from p_batch;
  get diagnostics v_a = row_count;
  update public.access_whitelist set batch_id = p_batch
   where id = any (coalesce(p_list, '{}')) and course_id = p_course and status = 'waiting' and batch_id is distinct from p_batch;
  get diagnostics v_b = row_count;

  insert into public.audit_logs (tenant_id, actor_user_id, actor_member_id, action, entity_type, entity_id, changes)
  values (v_course.tenant_id, (select auth.uid()), v_staff, 'batch.students_set', 'course', p_course,
          jsonb_build_object('batch_id', p_batch, 'students', v_a, 'listed', v_b));
  return v_a + v_b;
end $$;

revoke all on function public.open_batch(uuid, uuid, text, date, boolean), public.set_student_batch(uuid, uuid, uuid[], uuid[]) from public, anon;
grant execute on function public.open_batch(uuid, uuid, text, date, boolean), public.set_student_batch(uuid, uuid, uuid[], uuid[]) to authenticated;
