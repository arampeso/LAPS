-- Separate from Instagram connections used by the publishing queue.
create table public.platform_accounts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  platform text not null check (platform in
    ('facebook', 'linkedin', 'google', 'tiktok', 'youtube', 'threads', 'telegram')),
  account_id text not null,
  account_name text not null,
  encrypted_credentials text not null,
  expires_at timestamptz,
  unique (company_id, platform, account_id)
);

alter table public.platform_accounts enable row level security;
revoke all on public.platform_accounts from public, anon, authenticated;
grant select, insert, update, delete on public.platform_accounts to authenticated;

create policy "Manage accounts of own company" on public.platform_accounts
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));
