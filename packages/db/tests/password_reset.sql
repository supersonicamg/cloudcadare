-- Password reset codes (migration 39). Run with `node scripts/db-test.mjs packages/db/tests/password_reset.sql`
-- against a dev project. Everything happens in a transaction that is rolled back.
do $$
declare
  t   uuid := (select id from public.tenants where slug = 'cloudcadre');
  u1  uuid := gen_random_uuid();
  u2  uuid := gen_random_uuid();
  m1  uuid;
  m2  uuid;
  r   jsonb;
  c1  text;
  bad text;
begin
  if t is null then raise exception 'tenant cloudcadre not found'; end if;
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (u1, 'sql-r1@example.com', 'authenticated', 'authenticated', '{}'), (u2, 'sql-r2@example.com', 'authenticated', 'authenticated', '{}');
  insert into public.tenant_members (tenant_id, user_id, display_name, email) values (t, u1, 'A', 'sql-r1@example.com') returning id into m1;
  insert into public.tenant_members (tenant_id, user_id, display_name, email) values (t, u2, 'B', 'sql-r2@example.com') returning id into m2;

  if public.issue_password_reset(t, 'nobody@example.com') ->> 'status' <> 'none' then raise exception 'unknown address must get nothing'; end if;
  r := public.issue_password_reset(t, '  SQL-R1@Example.com ');
  if r ->> 'status' <> 'issued' or (r ->> 'code') !~ '^[0-9]{6}$' then raise exception 'issue failed: %', r; end if;
  c1 := r ->> 'code';
  bad := case when c1 = '000000' then '111111' else '000000' end;
  if public.issue_password_reset(t, 'sql-r1@example.com') ->> 'status' <> 'too_soon' then raise exception 'second code within 10 s must be refused'; end if;
  raise notice 'ok: issue, unknown address, throttle';

  if public.use_password_reset(t, 'sql-r2@example.com', c1) ->> 'status' <> 'refused' then raise exception 'a code must not work for another address'; end if;
  if public.use_password_reset(t, 'sql-r1@example.com', bad) ->> 'status' <> 'refused' then raise exception 'wrong code accepted'; end if;
  r := public.use_password_reset(t, 'sql-r1@example.com', c1);
  if r ->> 'status' <> 'ok' or (r ->> 'user_id')::uuid <> u1 then raise exception 'right code refused: %', r; end if;
  if (select email_verified_at from public.tenant_members where id = m1) is null then raise exception 'a reset must confirm the email'; end if;
  if public.use_password_reset(t, 'sql-r1@example.com', c1) ->> 'status' <> 'refused' then raise exception 'a code must work once'; end if;
  raise notice 'ok: wrong, right, single use, not transferable';

  c1 := public.issue_password_reset(t, 'sql-r2@example.com') ->> 'code';
  bad := case when c1 = '000000' then '111111' else '000000' end;
  for i in 1..5 loop perform public.use_password_reset(t, 'sql-r2@example.com', bad); end loop;
  if public.use_password_reset(t, 'sql-r2@example.com', c1) ->> 'status' <> 'refused' then raise exception 'five wrong tries must lock the code'; end if;
  update public.password_resets set attempts = 0, expires_at = now() - interval '1 second' where member_id = m2;
  if public.use_password_reset(t, 'sql-r2@example.com', c1) ->> 'status' <> 'refused' then raise exception 'expired code accepted'; end if;
  raise notice 'ok: lock after five tries, expiry';

  -- check + finish (migration 43): a wrong try counts, the right code is NOT used up until finish, and a resend reuses the code
  update public.password_resets set used_at = null, attempts = 0, expires_at = now() - interval '1 second' where member_id = m2;
  update public.password_resets set last_sent_at = now() - interval '11 seconds' where member_id = m2;
  c1 := public.issue_password_reset(t, 'sql-r2@example.com') ->> 'code';
  update public.password_resets set last_sent_at = now() - interval '11 seconds' where member_id = m2 and used_at is null;
  if public.issue_password_reset(t, 'sql-r2@example.com') ->> 'code' <> c1 then raise exception 'resend must reuse the valid code'; end if;
  bad := case when c1 = '000000' then '111111' else '000000' end;
  if public.check_password_reset(t, 'sql-r2@example.com', bad) ->> 'status' <> 'refused' then raise exception 'check accepted a wrong code'; end if;
  r := public.check_password_reset(t, 'sql-r2@example.com', c1);
  if r ->> 'status' <> 'ok' or (r ->> 'user_id')::uuid <> u2 then raise exception 'check refused the right code: %', r; end if;
  r := public.check_password_reset(t, 'sql-r2@example.com', c1);
  if r ->> 'status' <> 'ok' then raise exception 'a checked code must still work (the password may have been refused): %', r; end if;
  perform public.finish_password_reset((r ->> 'reset_id')::uuid);
  if public.check_password_reset(t, 'sql-r2@example.com', c1) ->> 'status' <> 'refused' then raise exception 'a finished code must not work again'; end if;
  if (select email_verified_at from public.tenant_members where id = m2) is null then raise exception 'finish must confirm the email'; end if;
  raise notice 'ok: resend reuses, check does not consume, finish does';

  set local role authenticated;
  begin
    perform 1 from public.password_resets limit 1;
    raise exception 'authenticated must not read password_resets';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.issue_password_reset(t, 'sql-r1@example.com');
    raise exception 'authenticated must not call issue_password_reset';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.use_password_reset(t, 'sql-r1@example.com', '000000');
    raise exception 'authenticated must not call use_password_reset';
  exception when insufficient_privilege then null;
  end;
  reset role;
  raise notice 'ok: only the server can use these';
end $$;
