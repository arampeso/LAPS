-- Entries in the calendar. Without an agent, an entry belongs to the company itself.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  agent_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  notes text not null default '' check (char_length(notes) <= 4000),
  starts_at timestamptz not null,
  -- Includes the company, so an entry can never belong to an agent of another one.
  -- An entry outlives its agent and then belongs to the company.
  foreign key (agent_id, company_id)
    references public.agents (id, company_id) on delete set null (agent_id)
);

create index events_company_id_idx on public.events (company_id, starts_at);
create index events_agent_id_idx on public.events (agent_id);

revoke all on public.events from anon, authenticated;
grant select, insert, update, delete on public.events to authenticated;

alter table public.events enable row level security;

create policy "Users manage events of their own company" on public.events
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

-- Planned posts are part of the calendar. "approved" posts go online at scheduled_at by themselves.
alter table public.posts
  add column title text not null default '' check (char_length(title) <= 200),
  add column scheduled_at timestamptz,
  drop constraint posts_status_check,
  add constraint posts_status_check
    check (status in ('draft', 'approved', 'publishing', 'published')),
  add check (status <> 'approved' or scheduled_at is not null);

create index posts_scheduled_at_idx on public.posts (company_id, scheduled_at);
create index posts_approved_idx on public.posts (scheduled_at) where status = 'approved';
