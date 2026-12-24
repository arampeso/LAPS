create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (name <> '')
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.companies (id),
  name text not null check (name <> '')
);

create index profiles_company_id_idx on public.profiles (company_id);

-- Users can only read. Companies and profiles are created by an administrator.
revoke all on public.companies, public.profiles from anon, authenticated;
grant select on public.companies, public.profiles to authenticated;

alter table public.companies enable row level security;
alter table public.profiles enable row level security;

create policy "Users read their own profile" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "Users read their own company" on public.companies
  for select to authenticated
  using (id in (select company_id from public.profiles where profiles.id = (select auth.uid())));
