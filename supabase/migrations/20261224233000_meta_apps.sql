-- The app of a company at Meta, for Facebook and Instagram. Only the backend can decrypt the
-- secret.
create table public.meta_apps (
  company_id uuid primary key references public.companies (id) on delete cascade,
  app_id text not null check (app_id ~ '^[0-9]{5,30}$'),
  encrypted_secret text not null check (char_length(encrypted_secret) between 1 and 2000),
  config_id text not null default '' check (config_id ~ '^[0-9]{0,30}$')
);

revoke all on public.meta_apps from anon, authenticated;
grant select, insert, update, delete on public.meta_apps to authenticated;

alter table public.meta_apps enable row level security;

create policy "Users manage the Meta app of their own company" on public.meta_apps
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));
