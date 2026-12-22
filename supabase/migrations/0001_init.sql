-- STON CRM — initial schema, Row Level Security and realtime.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- ───────────────────────── Profiles (one row per Supabase Auth user) ─────────────────────────
create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  email                text not null unique,
  name                 text not null default '',
  phone                text not null default '',
  title                text not null default '',
  username             text,
  avatar               text not null default '',
  role                 text not null default 'SALES_EXECUTIVE' check (role in ('ADMIN','SALES_EXECUTIVE')),
  status               text not null default 'PENDING_APPROVAL' check (status in ('ACTIVE','INACTIVE','PENDING_APPROVAL')),
  must_change_password boolean not null default false,
  approved_by          text,
  approved_at          timestamptz,
  requested_at         timestamptz not null default now(),
  last_login           timestamptz
);

-- Helper predicates (SECURITY DEFINER so policies can read profiles without recursion).
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN' and status = 'ACTIVE');
$$;

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'ACTIVE');
$$;

-- Every new sign-up gets a locked profile. Role is ALWAYS SALES_EXECUTIVE here; metadata is ignored for role/status.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, phone, title, username)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'title', ''),
    split_part(lower(new.email), '@', 1)
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Non-admins can never change role, status, email or approval fields (even on their own row).
create or replace function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.email is distinct from old.email
       or new.approved_by is distinct from old.approved_by
       or new.approved_at is distinct from old.approved_at
       or (new.must_change_password and not old.must_change_password) then
      raise exception 'not allowed to change protected profile fields';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or (public.is_active() and status = 'ACTIVE'));
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
-- No insert/delete policies: rows are created by the trigger and removed through the admin Edge Function.

-- ───────────────────────── CRM tables ─────────────────────────
-- Each row keeps the app object in `data` (jsonb) plus the key columns that Row Level Security needs.
do $$
declare t text;
begin
  foreach t in array array['leads','follow_ups','meetings','activities','notifications','audit_logs','pricing_history'] loop
    execute format($f$
      create table if not exists public.%I (
        id         text primary key,
        owner_id   uuid,
        lead_id    text,
        data       jsonb not null,
        updated_at timestamptz not null default now()
      )$f$, t);
    execute format('create index if not exists %I on public.%I (owner_id)', t || '_owner_idx', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create index if not exists follow_ups_lead_idx on public.follow_ups (lead_id);
create index if not exists meetings_lead_idx on public.meetings (lead_id);
create index if not exists activities_lead_idx on public.activities (lead_id);
create index if not exists pricing_lead_idx on public.pricing_history (lead_id);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['leads','follow_ups','meetings','activities','notifications','audit_logs','pricing_history'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$I', t);
    execute format('create trigger touch_%1$s before update on public.%1$I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- A user can reach a lead if they own it (admins reach everything).
create or replace function public.owns_lead(p_lead_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.leads l where l.id = p_lead_id and l.owner_id = auth.uid());
$$;

-- leads: reps see/edit only their own; admins everything.
drop policy if exists leads_all on public.leads;
create policy leads_all on public.leads for all to authenticated
  using (public.is_active() and (public.is_admin() or owner_id = auth.uid()))
  with check (public.is_active() and (public.is_admin() or owner_id = auth.uid()));

-- follow-ups, meetings, activities: own rows, or any row on a lead you own, or admin.
do $$
declare t text;
begin
  foreach t in array array['follow_ups','meetings','activities'] loop
    execute format('drop policy if exists %1$s_all on public.%1$I', t);
    execute format($f$
      create policy %1$s_all on public.%1$I for all to authenticated
      using (public.is_active() and (public.is_admin() or owner_id = auth.uid() or public.owns_lead(lead_id)))
      with check (public.is_active() and (public.is_admin() or owner_id = auth.uid() or public.owns_lead(lead_id)))$f$, t);
  end loop;
end $$;

-- pricing history follows the lead.
drop policy if exists pricing_all on public.pricing_history;
create policy pricing_all on public.pricing_history for all to authenticated
  using (public.is_active() and (public.is_admin() or public.owns_lead(lead_id)))
  with check (public.is_active() and (public.is_admin() or public.owns_lead(lead_id)));

-- notifications: anyone active may create one for anyone (e.g. "lead assigned to you"); read/update only your own (admin: all).
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (public.is_active() and (public.is_admin() or owner_id = auth.uid()));
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications for insert to authenticated
  with check (public.is_active());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (public.is_active() and (public.is_admin() or owner_id = auth.uid()))
  with check (public.is_active() and (public.is_admin() or owner_id = auth.uid()));

-- audit log: append-only for everyone, readable by admins only. No update or delete policies exist.
drop policy if exists audit_select on public.audit_logs;
create policy audit_select on public.audit_logs for select to authenticated using (public.is_admin());
drop policy if exists audit_insert on public.audit_logs;
create policy audit_insert on public.audit_logs for insert to authenticated
  with check (public.is_active() and owner_id = auth.uid());

-- ───────────────────────── Realtime ─────────────────────────
do $$
declare t text;
begin
  foreach t in array array['profiles','leads','follow_ups','meetings','activities','notifications','pricing_history'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ───────────────────────── First administrator ─────────────────────────
-- 1) Open the app and use "Request access" to create your own account.
-- 2) Run this once with your email to make that account the Administrator:
--
--    update public.profiles
--       set role = 'ADMIN', status = 'ACTIVE', approved_by = 'Owner', approved_at = now()
--     where email = 'you@example.com';
