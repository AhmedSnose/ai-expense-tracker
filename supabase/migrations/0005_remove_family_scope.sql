-- Move from family-scoped data to user-scoped data.
-- This migration keeps existing rows by backfilling user_id from the old model,
-- then removes family tables/columns and rewrites RLS policies.

-- 1) Add per-user ownership columns.
alter table public.accounts
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.categories
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

alter table public.transactions
  add column if not exists user_id uuid references auth.users(id) on delete cascade;

-- 2) Backfill ownership from the existing family model.
update public.accounts a
set user_id = f.owner_id
from public.families f
where a.family_id = f.id
  and a.user_id is null;

update public.categories c
set user_id = f.owner_id
from public.families f
where c.family_id = f.id
  and c.user_id is null;

update public.transactions t
set user_id = t.created_by
where t.user_id is null
  and t.created_by is not null;

update public.transactions t
set user_id = f.owner_id
from public.families f
where t.family_id = f.id
  and t.user_id is null;

-- 3) Require user_id now that rows are backfilled.
alter table public.accounts
  alter column user_id set not null;

alter table public.categories
  alter column user_id set not null;

alter table public.transactions
  alter column user_id set not null;

-- 4) Replace profile bootstrap trigger (no family creation anymore).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'You'
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 5) Rewrite RLS for user ownership.
drop policy if exists accounts_family on public.accounts;
drop policy if exists categories_family on public.categories;
drop policy if exists transactions_family on public.transactions;

create policy accounts_user on public.accounts
for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy categories_user on public.categories
for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy transactions_user on public.transactions
for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_self_select on public.profiles;
create policy profiles_self_select on public.profiles
  for select using (id = auth.uid());

-- 6) Remove family-specific RLS/policy helpers.
drop policy if exists families_member_select on public.families;
drop policy if exists families_owner_update on public.families;
drop policy if exists families_owner_delete on public.families;
drop policy if exists families_self_insert on public.families;
drop policy if exists fm_member_select on public.family_members;
drop policy if exists fm_owner_manage on public.family_members;

drop function if exists public.is_family_member(uuid);

-- 7) Remove family-specific columns and tables.
alter table public.profiles
  drop column if exists default_family_id;

alter table public.accounts
  drop column if exists family_id;

alter table public.categories
  drop column if exists family_id;

alter table public.transactions
  drop column if exists family_id;

drop table if exists public.family_members;
drop table if exists public.families;

-- 8) Add user-focused indexes.
create index if not exists accounts_user_idx
  on public.accounts(user_id)
  where archived = false;

create index if not exists categories_user_idx
  on public.categories(user_id)
  where archived = false;

create index if not exists transactions_user_date_idx
  on public.transactions(user_id, occurred_at desc);
