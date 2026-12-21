-- =============================================================================
-- b9_password_reset_forgiving.sql  —  a password reset that does not punish small mistakes
--
-- Problems seen in migration 39:
--   1. The code was used up the moment it was right, BEFORE the new password was accepted. A password the auth service
--      refused (too weak, same as the old one) wasted the code: a new mail, a minute's wait, and a second mail that
--      kills the first.
--   2. Every "send again" made a new code and killed the earlier one, so a mail that arrived late carried a dead code.
--   3. One minute between sends, four an hour.
--
-- Now:
--   issue_password_reset  : while a code is still valid, the SAME code is mailed again and renewed for 10 minutes;
--                           10 seconds between sends, ten sends an hour. (Same name and answer as before.)
--   check_password_reset  : checks the code and counts a wrong try, but does NOT use the code up. Returns the auth user
--                           and the reset to finish.
--   finish_password_reset : called by the app AFTER the new password was accepted: uses the code up and confirms the email.
--   use_password_reset    : kept as it was, so the site that is running now keeps working until it is redeployed.
-- =============================================================================

alter table public.password_resets
  add column sends        int         not null default 1,
  add column last_sent_at timestamptz not null default now();

create or replace function public.issue_password_reset(p_tenant_id uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.tenant_members;
  v_open public.password_resets;
  v_code text;
  v_last timestamptz;
  v_hour int;
begin
  select * into v_m from public.tenant_members
  where tenant_id = p_tenant_id and status = 'active' and user_id is not null
    and lower(btrim(email::text)) = lower(btrim(p_email))
  limit 1 for update;
  if not found then return jsonb_build_object('status', 'none'); end if;

  select max(last_sent_at), coalesce(sum(sends) filter (where last_sent_at > now() - interval '1 hour'), 0)
    into v_last, v_hour from public.password_resets where member_id = v_m.id;
  if v_last is not null and v_last > now() - interval '10 seconds' then return jsonb_build_object('status', 'too_soon'); end if;
  if v_hour >= 10 then return jsonb_build_object('status', 'too_many'); end if;

  -- A code that can still be used is mailed again, not replaced.
  select * into v_open from public.password_resets
  where member_id = v_m.id and used_at is null and expires_at > now() and attempts < 5
  order by created_at desc limit 1 for update;
  if found then
    update public.password_resets
      set sends = sends + 1, last_sent_at = now(), expires_at = now() + interval '10 minutes'
      where id = v_open.id;
    return jsonb_build_object('status', 'issued', 'code', v_open.code, 'name', v_m.display_name);
  end if;

  update public.password_resets set used_at = now() where member_id = v_m.id and used_at is null;
  v_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into public.password_resets (tenant_id, member_id, code) values (v_m.tenant_id, v_m.id, v_code);
  return jsonb_build_object('status', 'issued', 'code', v_code, 'name', v_m.display_name);
end $$;

revoke all on function public.issue_password_reset(uuid, text) from public, anon, authenticated;
grant execute on function public.issue_password_reset(uuid, text) to service_role;

create or replace function public.check_password_reset(p_tenant_id uuid, p_email text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_m public.tenant_members;
  v_r public.password_resets;
begin
  select * into v_m from public.tenant_members
  where tenant_id = p_tenant_id and status = 'active' and user_id is not null
    and lower(btrim(email::text)) = lower(btrim(p_email))
  limit 1 for update;
  -- One answer for every refusal, so nobody can find out which addresses have an account.
  if not found then return jsonb_build_object('status', 'refused'); end if;

  select * into v_r from public.password_resets
  where member_id = v_m.id and used_at is null order by created_at desc limit 1 for update;
  if not found or v_r.expires_at <= now() or v_r.attempts >= 5 then return jsonb_build_object('status', 'refused'); end if;

  if btrim(p_code) is distinct from v_r.code then
    update public.password_resets set attempts = attempts + 1 where id = v_r.id;
    return jsonb_build_object('status', 'refused');
  end if;
  return jsonb_build_object('status', 'ok', 'user_id', v_m.user_id, 'reset_id', v_r.id);
end $$;

create or replace function public.finish_password_reset(p_reset_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_member uuid;
begin
  update public.password_resets set used_at = now() where id = p_reset_id and used_at is null returning member_id into v_member;
  if v_member is null then return; end if;
  update public.tenant_members set email_verified_at = coalesce(email_verified_at, now()), updated_at = now() where id = v_member;
end $$;

revoke all on function public.check_password_reset(uuid, text, text) from public, anon, authenticated;
grant execute on function public.check_password_reset(uuid, text, text) to service_role;
revoke all on function public.finish_password_reset(uuid) from public, anon, authenticated;
grant execute on function public.finish_password_reset(uuid) to service_role;
