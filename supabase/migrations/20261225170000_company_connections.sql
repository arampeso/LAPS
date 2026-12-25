-- An account belongs to the company and is connected once. Every agent has a switch that says
-- whether it may write posts. Runs before the version that uses this is online. The old version
-- keeps working, so agent_id stays in connections until then.
alter table public.agents add column writes_posts boolean not null default false;

update public.agents set writes_posts = true
  where id in (select agent_id from public.connections);

alter table public.posts
  drop constraint posts_connection_id_agent_id_company_id_fkey;

-- The same account may be connected for several agents. The newest connection takes over the posts.
with newest as (
  select id, first_value(id) over (
    partition by company_id, platform, account_id order by created_at desc, id
  ) as kept
  from public.connections
)
update public.posts p set connection_id = newest.kept
  from newest
  where newest.id = p.connection_id and newest.kept <> p.connection_id;

delete from public.connections c
  using public.connections newer
  where (newer.company_id, newer.platform, newer.account_id)
      = (c.company_id, c.platform, c.account_id)
    and (newer.created_at > c.created_at or (newer.created_at = c.created_at and newer.id < c.id));

-- Without its foreign key, a connection outlives the agent it was made for.
alter table public.connections
  drop constraint connections_agent_id_company_id_fkey,
  drop constraint connections_id_agent_id_company_id_key,
  alter column agent_id drop not null,
  add foreign key (company_id) references public.companies (id) on delete cascade,
  add unique (company_id, platform, account_id),
  add unique (id, company_id);

-- Both include the company, so a post can never belong to an agent or account of another one.
alter table public.posts
  add foreign key (agent_id, company_id)
    references public.agents (id, company_id) on delete cascade,
  add foreign key (connection_id, company_id)
    references public.connections (id, company_id) on delete cascade;
