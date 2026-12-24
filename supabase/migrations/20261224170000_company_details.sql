alter table public.companies
  add column industry text not null default '' check (char_length(industry) <= 200),
  add column description text not null default '' check (char_length(description) <= 2000),
  add column address text not null default '' check (char_length(address) <= 500),
  add column website text not null default '' check (char_length(website) <= 200),
  add column email text not null default '' check (char_length(email) <= 200),
  add column phone text not null default '' check (char_length(phone) <= 200);

-- Every user may edit the details of their own company. The id stays read-only.
grant update (name, industry, description, address, website, email, phone)
  on public.companies to authenticated;

create policy "Users update their own company" on public.companies
  for update to authenticated
  using (id in (select company_id from public.profiles where profiles.id = (select auth.uid())))
  with check (id in (select company_id from public.profiles where profiles.id = (select auth.uid())));
