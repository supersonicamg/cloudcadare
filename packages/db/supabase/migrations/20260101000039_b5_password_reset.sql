-- =============================================================================
-- b5_password_reset.sql  —  "Forgot password": a 6-digit code by email, then a new password
--
-- Same rules as the sign-up code (migration 28), in its own table so one can never be used as the other.
--
--   password_resets                          : the codes. RLS on, no policy, no grant: only definer functions touch it.
--   issue_password_reset(tenant, email)      : SERVICE ROLE ONLY. The app calls it, then mails the code. One a minute,
--                                              four an hour.
--   use_password_reset(tenant, email, code)  : SERVICE ROLE ONLY. 10 minutes, 5 tries, single use. Returns the auth user
--                                              whose password the app may now change. Receiving the code also proves
--                                              the email, so an unconfirmed address becomes confirmed.
-- =============================================================================

create table public.password_resets (
  id          uuid primary key default private.uuid7(),
  tenant_id   uuid not null,
  member_id   uuid not null,
  code        text not null check (code ~ '^[0-9]{6}$'),
  attempts    int  not null default 0,
  expires_at  timestamptz not null default now() + interval '10 minutes',
  used_at     timestamptz,
  created_at  timestamptz not null default now(),
  foreign key (tenant_id, member_id) references public.tenant_members(tenant_id, id) on delete cascade
);
create index password_resets_member_idx on public.password_resets (member_id, created_at desc);
alter table public.password_resets enable row level security;
revoke all on public.password_resets from anon, authenticated;

create or replace function public.issue_password_reset(p_tenant_id uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.tenant_members;
  v_code text;
  v_last timestamptz;
  v_hour int;
begin
  select * into v_m from public.tenant_members
  where tenant_id = p_tenant_id and status = 'active' and user_id is not null
    and lower(btrim(email::text)) = lower(btrim(p_email))
  limit 1 for update;
  if not found then return jsonb_build_object('status', 'none'); end if;

  select max(created_at), count(*) filter (where created_at > now() - interval '1 hour')
    into v_last, v_hour from public.password_resets where member_id = v_m.id;
  if v_last is not null and v_last > now() - interval '60 seconds' then return jsonb_build_object('status', 'too_soon'); end if;
  if v_hour >= 4 then return jsonb_build_object('status', 'too_many'); end if;

  update public.password_resets set used_at = now() where member_id = v_m.id and used_at is null;
  v_code := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into public.password_resets (tenant_id, member_id, code) values (v_m.tenant_id, v_m.id, v_code);
  return jsonb_build_object('status', 'issued', 'code', v_code, 'name', v_m.display_name);
end $$;

revoke all on function public.issue_password_reset(uuid, text) from public, anon, authenticated;
grant execute on function public.issue_password_reset(uuid, text) to service_role;

create or replace function public.use_password_reset(p_tenant_id uuid, p_email text, p_code text) returns jsonb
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

  update public.password_resets set used_at = now() where id = v_r.id;
  update public.tenant_members set email_verified_at = coalesce(email_verified_at, now()), updated_at = now() where id = v_m.id;
  return jsonb_build_object('status', 'ok', 'user_id', v_m.user_id);
end $$;

revoke all on function public.use_password_reset(uuid, text, text) from public, anon, authenticated;
grant execute on function public.use_password_reset(uuid, text, text) to service_role;
