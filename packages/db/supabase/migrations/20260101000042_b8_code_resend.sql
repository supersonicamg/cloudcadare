-- =============================================================================
-- b8_code_resend.sql  —  asking for the email code again is quick and never makes the first mail useless
--
-- Before: a new code every time, which killed the earlier one. A mail that arrived late (spam folder, a slow gateway)
-- then carried a dead code, and the 60 second wait made people give up.
-- Now: while a code is still valid, "send again" mails the SAME code and gives it a fresh 10 minutes. Only one wait
-- remains, 10 seconds (it stops a double click, not a person), and up to 10 sends an hour.
--   sends         : how many times this code was mailed
--   last_sent_at  : when it was last mailed (the 10 second wait counts from here)
-- =============================================================================

alter table public.email_verifications
  add column sends        int         not null default 1,
  add column last_sent_at timestamptz not null default now();

create or replace function public.issue_email_code(p_member_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_m     public.tenant_members;
  v_open  public.email_verifications;
  v_code  text;
  v_last  timestamptz;
  v_hour  int;
begin
  select * into v_m from public.tenant_members where id = p_member_id and status = 'active' for update;
  if not found or v_m.email is null then raise exception 'member_not_found' using errcode = 'P0002'; end if;
  if v_m.email_verified_at is not null then return jsonb_build_object('status', 'already_verified'); end if;

  select max(last_sent_at), coalesce(sum(sends) filter (where last_sent_at > now() - interval '1 hour'), 0)
    into v_last, v_hour from public.email_verifications where member_id = p_member_id;
  if v_last is not null and v_last > now() - interval '10 seconds' then
    return jsonb_build_object('status', 'too_soon', 'retry_in', greatest(1, ceil(extract(epoch from (v_last + interval '10 seconds' - now())))::int));
  end if;
  if v_hour >= 10 then return jsonb_build_object('status', 'too_many'); end if;

  -- A code that can still be used is mailed again, not replaced.
  select * into v_open from public.email_verifications
  where member_id = p_member_id and used_at is null and expires_at > now() and attempts < 5
  order by created_at desc limit 1 for update;
  if found then
    update public.email_verifications
      set sends = sends + 1, last_sent_at = now(), expires_at = now() + interval '10 minutes'
      where id = v_open.id;
    return jsonb_build_object('status', 'issued', 'code', v_open.code, 'email', lower(btrim(v_m.email::text)), 'name', v_m.display_name);
  end if;

  update public.email_verifications set used_at = now() where member_id = p_member_id and used_at is null;
  v_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into public.email_verifications (tenant_id, member_id, email_norm, code)
  values (v_m.tenant_id, v_m.id, lower(btrim(v_m.email::text)), v_code);
  return jsonb_build_object('status', 'issued', 'code', v_code, 'email', lower(btrim(v_m.email::text)), 'name', v_m.display_name);
end $$;

revoke all on function public.issue_email_code(uuid) from public, anon, authenticated;
grant execute on function public.issue_email_code(uuid) to service_role;
