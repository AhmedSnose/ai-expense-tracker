-- ============================================================================
-- 0001_init.sql — Expense tracker initial schema
-- Run in Supabase SQL Editor (Database → SQL Editor → New query)
-- ============================================================================

-- Helpers ---------------------------------------------------------------------
create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles --------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  language text not null default 'en' check (language in ('en','ar')),
  default_currency text not null default 'EGP',
  default_family_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Families --------------------------------------------------------------------
create table public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger families_set_updated_at
before update on public.families
for each row execute function public.set_updated_at();

-- Family members --------------------------------------------------------------
create table public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create index family_members_user_idx on public.family_members(user_id);

-- Accounts --------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash','bank','credit_card','savings','wallet','other')),
  currency text not null default 'EGP',
  initial_balance numeric(14,2) not null default 0,
  icon text,
  color text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index accounts_family_idx on public.accounts(family_id) where archived = false;

create trigger accounts_set_updated_at
before update on public.accounts
for each row execute function public.set_updated_at();

-- Categories ------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,                 -- user-facing label (free text)
  i18n_key text,                      -- when set, UI prefers translated label
  type text not null check (type in ('income','expense')),
  icon text,
  color text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_family_idx on public.categories(family_id) where archived = false;
create index categories_parent_idx on public.categories(parent_id);

create trigger categories_set_updated_at
before update on public.categories
for each row execute function public.set_updated_at();

-- Transactions ----------------------------------------------------------------
-- type='income' / 'expense'  → single row on `account_id`, amount > 0
-- type='transfer'            → single row, amount > 0, account_id=source,
--                              transfer_account_id=destination
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  account_id uuid not null references public.accounts(id) on delete restrict,
  transfer_account_id uuid references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  type text not null check (type in ('income','expense','transfer')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'EGP',
  occurred_at timestamptz not null default now(),
  note text,
  source text not null default 'manual' check (source in ('manual','voice')),
  created_by uuid not null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transfer_requires_destination
    check ((type = 'transfer') = (transfer_account_id is not null)),
  constraint transfer_distinct_accounts
    check (type <> 'transfer' or account_id <> transfer_account_id)
);

create index transactions_family_date_idx
  on public.transactions(family_id, occurred_at desc);
create index transactions_account_idx on public.transactions(account_id);
create index transactions_category_idx on public.transactions(category_id);

create trigger transactions_set_updated_at
before update on public.transactions
for each row execute function public.set_updated_at();

-- Sign-up trigger: create profile + personal family + membership ---------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_family_id uuid;
  v_name text;
begin
  -- Anonymous users have NULL email + no name; fall back to a literal.
  v_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'You'
  );

  insert into public.families (name, owner_id)
  values (v_name || '''s family', new.id)
  returning id into v_family_id;

  insert into public.family_members (family_id, user_id, role)
  values (v_family_id, new.id, 'owner');

  insert into public.profiles (id, display_name, default_family_id)
  values (new.id, v_name, v_family_id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Row Level Security ----------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;

-- Helper: is current user a member of a family?
create or replace function public.is_family_member(p_family_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.family_members
    where family_id = p_family_id and user_id = auth.uid()
  );
$$;

-- profiles: user can read/update their own profile
create policy profiles_self_select on public.profiles
  for select using (id = auth.uid());
create policy profiles_self_update on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_self_insert on public.profiles
  for insert with check (id = auth.uid());

-- families: members can read; owners can update/delete
create policy families_member_select on public.families
  for select using (public.is_family_member(id));
create policy families_owner_update on public.families
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy families_owner_delete on public.families
  for delete using (owner_id = auth.uid());
create policy families_self_insert on public.families
  for insert with check (owner_id = auth.uid());

-- family_members: members can see their family's roster; owners manage
create policy fm_member_select on public.family_members
  for select using (public.is_family_member(family_id));
create policy fm_owner_manage on public.family_members
  for all
  using (exists (
    select 1 from public.families f
    where f.id = family_members.family_id and f.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.families f
    where f.id = family_members.family_id and f.owner_id = auth.uid()
  ));

-- accounts, categories, transactions: member-scoped CRUD
create policy accounts_family on public.accounts for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy categories_family on public.categories for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));

create policy transactions_family on public.transactions for all
  using (public.is_family_member(family_id))
  with check (public.is_family_member(family_id));
