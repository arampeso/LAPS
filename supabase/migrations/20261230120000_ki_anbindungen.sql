-- @file 20261230120000_ki_anbindungen.sql
-- @brief Verschlüsselte Firmenzugänge und höchstens ein Chat-Standard je Firma.
begin;
create table public.ki_anbindungen (
  company_id uuid references public.companies(id) on delete cascade,
  anbieter text check (anbieter in ('mistral', 'openai', 'gemini', 'claude')),
  modell text not null,
  schluessel text not null,
  primary key (company_id, anbieter)
);

create table public.ki_chat_standard (
  company_id uuid primary key,
  anbieter text not null,
  foreign key (company_id, anbieter) references public.ki_anbindungen on delete cascade
);

alter table public.ki_anbindungen enable row level security;
revoke all on public.ki_anbindungen from anon, authenticated;
grant select, insert, update, delete on public.ki_anbindungen to authenticated;
create policy eigene_firma on public.ki_anbindungen for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

alter table public.ki_chat_standard enable row level security;
revoke all on public.ki_chat_standard from anon, authenticated;
grant select, insert, update, delete on public.ki_chat_standard to authenticated;
create policy eigene_firma on public.ki_chat_standard for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));
commit;
