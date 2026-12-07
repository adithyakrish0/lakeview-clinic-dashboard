-- ---------------------------------------------------------------------------
-- Lakeview Clinic · Operations — initial schema
-- Run with: supabase db push   (or paste into the SQL editor)
-- ---------------------------------------------------------------------------

create extension if not exists "pgcrypto";

-- Enumerated statuses keep the funnel honest even if a client sends junk.
do $$
begin
  if not exists (select 1 from pg_type where typname = 'lead_status') then
    create type public.lead_status as enum (
      'new', 'contacted', 'booked', 'attended', 'converted', 'lost'
    );
  end if;
end $$;

create table if not exists public.leads (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references auth.users (id) on delete cascade,
  name             text not null check (length(trim(name)) > 0),
  email            text,
  phone            text,
  source           text not null default 'Other',
  service          text not null default 'Other',
  status           public.lead_status not null default 'new',
  assigned_to      text,
  inquiry_date     date not null,
  estimated_value  numeric(10, 2) not null default 0 check (estimated_value >= 0),
  notes            text,
  flags            text[] not null default '{}',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.leads is
  'Patient enquiries imported from clinic exports. One row per lead, owned by the user who imported it.';

create index if not exists leads_owner_inquiry_idx
  on public.leads (owner_id, inquiry_date desc);

create index if not exists leads_owner_status_idx
  on public.leads (owner_id, status);

create index if not exists leads_owner_service_idx
  on public.leads (owner_id, service);

-- Keep updated_at accurate without trusting the client.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
  before update on public.leads
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Every policy is scoped to auth.uid(): a signed-in user can only ever read
-- or mutate their own rows, and owner_id is forced to their id on insert.
-- ---------------------------------------------------------------------------
alter table public.leads enable row level security;
alter table public.leads force row level security;

drop policy if exists "leads_select_own" on public.leads;
create policy "leads_select_own"
  on public.leads for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "leads_insert_own" on public.leads;
create policy "leads_insert_own"
  on public.leads for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "leads_update_own" on public.leads;
create policy "leads_update_own"
  on public.leads for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "leads_delete_own" on public.leads;
create policy "leads_delete_own"
  on public.leads for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- Anon visitors get nothing beyond the RLS default deny.
revoke all on public.leads from anon;
grant select, insert, update, delete on public.leads to authenticated;
