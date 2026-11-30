-- Foundation: extensions, private schema, shared helpers, users, roles, addresses.

create extension if not exists pg_trgm with schema extensions;

-- Helper functions live here so they are not exposed through the API.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create type public.app_role as enum ('customer', 'staff', 'admin');

create function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text check (char_length(full_name) <= 120),
  phone       text check (phone ~ '^[6-9][0-9]{9}$'),
  avatar_url  text check (char_length(avatar_url) <= 500),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  role        public.app_role not null,
  created_at  timestamptz not null default now(),
  unique (user_id, role)
);

-- Role checks. SECURITY DEFINER avoids recursive RLS on user_roles.
create function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role = 'admin' and p.is_active
  )
$$;

-- "staff" means staff OR admin.
create function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role in ('staff', 'admin') and p.is_active
  )
$$;

-- Create a profile and the customer role for every new auth user.
-- The role is never read from signup metadata, which the user controls.
create function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(new.raw_user_meta_data ->> 'full_name', 120));
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.sync_profile_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

-- Customers may not re-activate (or deactivate) accounts.
create function private.guard_profile_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_active is distinct from old.is_active
     and auth.uid() is not null and not private.is_staff() then
    raise exception 'Only staff can change account status' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_update();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- addresses
create table public.addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  full_name   text not null check (char_length(full_name) between 2 and 120),
  phone       text not null check (phone ~ '^[6-9][0-9]{9}$'),
  line1       text not null check (char_length(line1) between 3 and 200),
  line2       text check (char_length(line2) <= 200),
  landmark    text check (char_length(landmark) <= 120),
  city        text not null check (char_length(city) between 2 and 80),
  state       text not null check (char_length(state) between 2 and 80),
  pincode     text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  country     text not null default 'IN' check (country = 'IN'),
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default_idx on public.addresses (user_id) where is_default;

create function private.single_default_address()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.is_default then
    update public.addresses set is_default = false
    where user_id = new.user_id and id <> new.id and is_default;
  end if;
  return new;
end $$;

create trigger addresses_single_default before insert or update on public.addresses
  for each row execute function private.single_default_address();
create trigger addresses_updated_at before update on public.addresses
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------- security
alter table public.profiles   enable row level security;
alter table public.user_roles enable row level security;
alter table public.addresses  enable row level security;

revoke all on public.profiles, public.user_roles, public.addresses from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, is_active) on public.profiles to authenticated;
grant select, insert, update, delete on public.user_roles to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;

create policy "profiles: read own or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy "profiles: update own or staff" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()))
  with check (id = (select auth.uid()) or (select private.is_staff()));

create policy "roles: read own or staff" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "roles: admin insert" on public.user_roles for insert to authenticated
  with check ((select private.is_admin()));
create policy "roles: admin update" on public.user_roles for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "roles: admin delete" on public.user_roles for delete to authenticated
  using ((select private.is_admin()));

create policy "addresses: own" on public.addresses for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "addresses: staff read" on public.addresses for select to authenticated
  using ((select private.is_staff()));
