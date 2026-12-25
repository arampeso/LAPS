-- Every company names its own topics. Entries of the company show the color of their topic.
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null check (color ~ '^#[0-9a-f]{6}$'),
  unique (company_id, name),
  unique (id, company_id)
);

revoke all on public.topics from anon, authenticated;
grant select, insert, update, delete on public.topics to authenticated;

alter table public.topics enable row level security;

create policy "Users manage topics of their own company" on public.topics
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

-- Entries from before this change have no end. An entry outlives its topic.
alter table public.events
  add column ends_at timestamptz,
  add column topic_id uuid,
  add check (ends_at > starts_at),
  add foreign key (topic_id, company_id)
    references public.topics (id, company_id) on delete set null (topic_id);

create index events_topic_id_idx on public.events (topic_id);
