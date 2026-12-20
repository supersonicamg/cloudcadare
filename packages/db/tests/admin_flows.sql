-- Migration 41 (plan/20 step 0): a paying student gets a batch, access given back keeps the record, a stale invite closes.
-- Runs on the throwaway local database (needs the smoke test's academies): run_local.sh runs it for you.
\set ON_ERROR_STOP 1
\set QUIET 1
do $$
declare
  t     uuid := (select id from public.tenants where slug = 'rankers-neet');
  staff uuid;
  u1 uuid := gen_random_uuid();  m1 uuid;
  u2 uuid := gen_random_uuid();  m2 uuid;
  u3 uuid := gen_random_uuid();  m3 uuid;
  course uuid; b_old uuid; b_new uuid; b_done uuid; e1 uuid; e2 uuid; e3 uuid; w uuid; r text;
begin
  select m.user_id into staff from public.member_roles mr
    join public.roles ro on ro.id = mr.role_id and ro.key = 'owner'
    join public.tenant_members m on m.id = mr.member_id
   where mr.tenant_id = t limit 1;
  if staff is null then raise exception 'test needs the academy owner from the smoke test'; end if;
  if not private.feature_enabled(t, 'cohort.batches') then raise exception 'test needs an academy with batches'; end if;

  insert into auth.users (id, email) values (u1, 'flow-1@example.com'), (u2, 'flow-2@example.com'), (u3, 'flow-3@example.com');
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u1, 'One', 'flow-1@example.com', now()) returning id into m1;
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u2, 'Two', 'flow-2@example.com', now()) returning id into m2;
  insert into public.tenant_members (tenant_id, user_id, display_name, email, email_verified_at) values (t, u3, 'Three', 'flow-3@example.com', now()) returning id into m3;
  insert into public.courses (tenant_id, slug, title, status) values (t, 'sql-flow-course', 'SQL flow course', 'published') returning id into course;

  -- ================= no batches yet: a purchase has none
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m1, course, 'purchase') returning id into e1;
  if (select batch_id from public.enrollments where id = e1) is not null then raise exception 'no batch exists, so none is set'; end if;
  delete from public.enrollments where id = e1;

  insert into public.batches (tenant_id, code, name, start_date, status, settings) values (t, 'f-old', 'Old', current_date - 90, 'ongoing', '{}') returning id into b_old;
  insert into public.batches (tenant_id, code, name, start_date, status, settings) values (t, 'f-new', 'New', current_date + 10, 'upcoming', '{"access_until":"2099-07-08"}') returning id into b_new;
  insert into public.batches (tenant_id, code, name, start_date, status) values (t, 'f-done', 'Done', current_date + 40, 'completed') returning id into b_done;
  insert into public.batch_courses (tenant_id, batch_id, course_id) values (t, b_old, course), (t, b_new, course), (t, b_done, course);

  -- ================= 1. a payment joins the latest running batch, with its access end
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m1, course, 'purchase') returning id into e1;
  if (select batch_id from public.enrollments where id = e1) <> b_new then raise exception 'a purchase should join the newest batch that is not finished'; end if;
  if (select (expires_at at time zone 'Asia/Kolkata')::date from public.enrollments where id = e1) <> date '2099-07-08' then raise exception 'access end comes from the batch'; end if;
  raise notice 'ok: a paid student joins the batch taking students';

  update public.batches set settings = settings || '{"takes_new":"true"}' where id = b_old;
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m2, course, 'coupon') returning id into e2;
  if (select batch_id from public.enrollments where id = e2) <> b_old then raise exception 'the batch staff marked wins over the newest'; end if;
  insert into public.enrollments (tenant_id, member_id, course_id, source) values (t, m3, course, 'admin') returning id into e3;
  if (select batch_id from public.enrollments where id = e3) is not null then raise exception 'staff grants are placed by staff'; end if;
  raise notice 'ok: the marked batch wins; staff grants are left alone';

  -- ================= 2. remove and give back: same record
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', staff, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.revoke_enrollment(e3);
  if public.restore_enrollment(e3) <> e3 then raise exception 'restore should bring the same record back'; end if;
  reset role;
  if (select status from public.enrollments where id = e3) <> 'active' then raise exception 'restored record should be active'; end if;
  if (select batch_id from public.enrollments where id = e3) is not null then raise exception 'a restore keeps what it had'; end if;
  raise notice 'ok: removing and giving access back keeps the record';

  -- ================= 3. an invite for someone who already has the course is closed
  insert into public.access_whitelist (tenant_id, email_norm, course_id, phone, added_by) values (t, 'flow-3@example.com', course, '919800000000', m3) returning id into w;
  r := private.claim_whitelist(m3);
  if r <> 'already_enrolled' then raise exception 'expected already_enrolled, got %', r; end if;
  if (select status from public.access_whitelist where id = w) <> 'claimed' then raise exception 'the stale invite should be closed'; end if;
  if (select phone from public.tenant_members where id = m3) <> '919800000000' then raise exception 'the phone on the invite fills an empty one'; end if;
  raise notice 'ok: a stale invite is closed and its phone is kept';
end $$;
