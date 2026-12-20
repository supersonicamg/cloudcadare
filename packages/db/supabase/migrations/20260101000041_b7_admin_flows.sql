-- =============================================================================
-- b7_admin_flows.sql  —  plan/20 step 0: the gaps behind the admin's daily jobs
--
--  1. A student who pays (or claims an invite) with no batch chosen joins the batch now taking students, so they see
--     their class recordings. Before this, a paid student saw none until staff moved them by hand.
--  2. restore_enrollment: undo "remove access" on the same record, so progress and notes are still there.
--  3. An invite for someone who already has the course is closed instead of staying "not joined" for ever.
--  4. access_whitelist.phone: a number to message an invited person on.
--
-- Safe to apply before the new app is deployed: it only adds (a column, two functions, a trigger) and tidies claiming.
-- =============================================================================

alter table public.access_whitelist add column if not exists phone text;

-- ------------------------------------------------------------ 1. which batch takes new students
-- The one staff marked (batches.settings.takes_new), otherwise the latest start date; finished batches never.
create or replace function private.intake_batch(p_course uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select b.id
    from public.batch_courses bc
    join public.batches b on b.id = bc.batch_id
   where bc.course_id = p_course and b.status not in ('completed', 'cancelled')
   order by (coalesce(b.settings ->> 'takes_new', '') = 'true') desc, b.start_date desc nulls last, b.created_at desc, b.id desc
   limit 1
$$;
revoke all on function private.intake_batch(uuid) from public, anon, authenticated;

-- The same answer for the staff screens (the approval panel says which batch a payment will join).
create or replace function public.intake_batch(p_course uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_tenant uuid;
begin
  select c.tenant_id into v_tenant from public.courses c where c.id = p_course and c.deleted_at is null;
  if v_tenant is null or v_tenant not in (select private.my_tenant_ids()) then return null; end if;
  return private.intake_batch(p_course);
end $$;
revoke all on function public.intake_batch(uuid) from public, anon;
grant execute on function public.intake_batch(uuid) to authenticated;

create or replace function private.enrollment_default_batch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_until text;
begin
  -- Staff choose the batch themselves when they give access; only self-serve and invite arrivals are placed here.
  if new.batch_id is null and new.source in ('purchase', 'coupon', 'free', 'import')
     and private.feature_enabled(new.tenant_id, 'cohort.batches') then
    new.batch_id := private.intake_batch(new.course_id);
    if new.batch_id is not null and new.expires_at is null then
      select b.settings ->> 'access_until' into v_until from public.batches b where b.id = new.batch_id;
      if v_until ~ '^\d{4}-\d{2}-\d{2}$' then
        new.expires_at := ((v_until::date + 1)::timestamp at time zone 'Asia/Kolkata') - interval '1 second';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.enrollment_default_batch() from public, anon, authenticated;

drop trigger if exists enrollments_default_batch_trg on public.enrollments;
create trigger enrollments_default_batch_trg before insert on public.enrollments
  for each row execute function private.enrollment_default_batch();

-- ------------------------------------------------------------ 2. give access back to the same record
-- "Undo" for removing access: the same record comes back, so progress and notes count again. Giving access afresh
-- (grant_enrollment) still starts a new record, as before.
create or replace function public.restore_enrollment(p_enrollment_id uuid, p_expires_at timestamptz default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrollments;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_e from public.enrollments e where e.id = p_enrollment_id;
  if not found then raise exception 'enrollment_not_found' using errcode = 'P0002'; end if;
  if not private.has_perm(v_e.tenant_id, 'enrollment.manage') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal', '') <> 'aal2' then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  if v_e.status not in ('cancelled', 'expired') then return v_e.id; end if;
  if not exists (select 1 from public.tenant_members m where m.id = v_e.member_id and m.status = 'active') then
    raise exception 'member_not_found' using errcode = 'P0002';
  end if;
  -- A newer record for the same course is the live one.
  if exists (select 1 from public.enrollments o where o.member_id = v_e.member_id and o.course_id = v_e.course_id
             and o.status in ('active', 'paused', 'completed')) then
    raise exception 'already_has_access' using errcode = 'P0001';
  end if;
  update public.enrollments
     set status = 'active', expires_at = coalesce(p_expires_at, case when expires_at > now() then expires_at end), notes = null
   where id = v_e.id;
  perform private.recompute_enrollment_progress(v_e.id);
  insert into public.outbox_events (tenant_id, event_type, aggregate_type, aggregate_id, payload)
  values (v_e.tenant_id, 'enrollment.created', 'enrollment', v_e.id,
          jsonb_build_object('member_id', v_e.member_id, 'course_id', v_e.course_id, 'source', 'admin'));
  return v_e.id;
end $$;
revoke all on function public.restore_enrollment(uuid, timestamptz) from public, anon;
grant execute on function public.restore_enrollment(uuid, timestamptz) to authenticated;

-- ------------------------------------------------------------ 3. claiming an invite
create or replace function private.claim_whitelist(p_member_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_m   public.tenant_members;
  v_w   public.access_whitelist;
  v_c   public.courses;
  v_enr uuid;
  v_from timestamptz;
begin
  select * into v_m from public.tenant_members where id = p_member_id and status = 'active' for update;
  if not found or v_m.email is null then return 'not_listed'; end if;
  -- An email nobody has proven is never matched (plan/16 §4.1).
  if v_m.email_verified_at is null then return 'not_listed'; end if;

  update public.access_whitelist set status = 'expired'
   where tenant_id = v_m.tenant_id and email_norm = lower(btrim(v_m.email::text)) and status = 'waiting'
     and expires_at is not null and expires_at <= now();

  select * into v_w from public.access_whitelist
  where tenant_id = v_m.tenant_id and email_norm = lower(btrim(v_m.email::text)) and status = 'waiting'
  order by created_at limit 1 for update;
  if not found then return 'not_listed'; end if;

  select * into v_c from public.courses where tenant_id = v_m.tenant_id and id = v_w.course_id and deleted_at is null;
  if not found then return 'not_listed'; end if;

  if v_m.phone is null and v_w.phone is not null then
    update public.tenant_members set phone = v_w.phone where id = v_m.id;
  end if;

  select e.id into v_enr from public.enrollments e
   where e.member_id = v_m.id and e.course_id = v_w.course_id and e.status in ('active', 'paused')
   limit 1;
  if found then
    update public.access_whitelist
       set status = 'claimed', claimed_by = v_m.id, claimed_at = now(), enrollment_id = v_enr
     where id = v_w.id;
    return 'already_enrolled';
  end if;

  -- Someone joining a batch that is already running starts when the batch did, so the months that have opened for the
  -- batch are open for them too ("days after enrolment" unlock rules count from here).
  select b.start_date::timestamp at time zone 'Asia/Kolkata' into v_from
  from public.batches b where b.tenant_id = v_m.tenant_id and b.id = v_w.batch_id;

  insert into public.enrollments (tenant_id, member_id, course_id, batch_id, source, status, started_at, expires_at, lessons_total)
  values (v_m.tenant_id, v_m.id, v_w.course_id, v_w.batch_id, 'import', 'active', least(coalesce(v_from, now()), now()), v_w.expires_at, v_c.lesson_count)
  returning id into v_enr;

  update public.access_whitelist
     set status = 'claimed', claimed_by = v_m.id, claimed_at = now(), enrollment_id = v_enr
   where id = v_w.id;

  insert into public.audit_logs (tenant_id, actor_user_id, actor_member_id, action, entity_type, entity_id, changes)
  values (v_m.tenant_id, v_m.user_id, v_m.id, 'learner_list.claimed', 'access_whitelist', v_w.id,
          jsonb_build_object('enrollment_id', v_enr, 'course_id', v_w.course_id));
  insert into public.outbox_events (tenant_id, event_type, aggregate_type, aggregate_id, payload)
  values (v_m.tenant_id, 'whitelist.claimed', 'enrollment', v_enr,
          jsonb_build_object('member_id', v_m.id, 'course_id', v_w.course_id));
  return 'claimed';
end $$;
revoke all on function private.claim_whitelist(uuid) from public, anon, authenticated;
