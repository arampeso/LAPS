create table public.agents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  role text not null default '' check (char_length(role) <= 100),
  instructions text not null default '' check (char_length(instructions) <= 4000),
  provider text check (provider in ('openai', 'anthropic', 'google', 'mistral')),
  model text check (char_length(model) between 1 and 200),
  created_at timestamptz not null default now(),
  check ((provider is null) = (model is null)),
  unique (company_id, name),
  unique (id, company_id)
);

-- One key per provider, shared by all agents of a company. Only the backend can decrypt it.
create table public.api_keys (
  company_id uuid not null references public.companies (id) on delete cascade,
  provider text not null check (provider in ('openai', 'anthropic', 'google', 'mistral')),
  encrypted_api_key text not null check (char_length(encrypted_api_key) between 1 and 2000),
  primary key (company_id, provider)
);

revoke all on public.agents, public.api_keys from anon, authenticated;
grant select, insert, update, delete on public.agents, public.api_keys to authenticated;

alter table public.agents enable row level security;
alter table public.api_keys enable row level security;

create policy "Users manage agents of their own company" on public.agents
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

create policy "Users manage API keys of their own company" on public.api_keys
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

-- Nova becomes the first agent and keeps its key and model.
insert into public.api_keys (company_id, provider, encrypted_api_key)
  select company_id, provider, encrypted_api_key from public.agent_settings;
insert into public.agents (company_id, name, role, provider, model)
  select c.id, 'Nova', 'Allgemeine Aufgaben', s.provider, s.model
  from public.companies c
  left join public.agent_settings s on s.company_id = c.id;

-- Without an agent, a document is knowledge of the whole company. The foreign key includes the
-- company, so a document can never belong to an agent of another one.
alter table public.documents
  add column agent_id uuid,
  add foreign key (agent_id, company_id)
    references public.agents (id, company_id) on delete cascade,
  drop constraint documents_company_id_name_key,
  add unique nulls not distinct (company_id, agent_id, name);

drop function public.add_document(text, integer, text[]);

-- Saves a document and all its parts, or nothing. Runs with the rights of the user.
create function public.add_document(
  file_name text,
  file_size integer,
  contents text[],
  agent uuid default null
)
returns table (id uuid, name text, size integer, created_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  own_company uuid := (select p.company_id from public.profiles p where p.id = auth.uid());
  new_id uuid;
begin
  insert into public.documents (company_id, agent_id, name, size)
    values (own_company, agent, file_name, file_size)
    returning documents.id into new_id;
  insert into public.document_parts (document_id, company_id, part, content)
    select new_id, own_company, c.part, c.content
    from unnest(contents) with ordinality as c (content, part);
  return query
    select d.id, d.name, d.size, d.created_at from public.documents d where d.id = new_id;
end
$$;

-- Reads a document an agent may know. Its own one wins over one of the company with that name.
create function public.read_document(
  file_name text,
  first_part integer,
  max_parts integer,
  agent uuid
)
returns table (name text, part integer, content text)
language sql
stable
security invoker
set search_path = ''
as $$
  select file_name, p.part, p.content
  from public.document_parts p
  where p.document_id = (
      select d.id
      from public.documents d
      where d.name = file_name and (d.agent_id is null or d.agent_id = agent)
      order by d.agent_id nulls last
      limit 1
    )
    and p.part >= first_part
  order by p.part
  limit max_parts
$$;

drop function public.search_documents(text, text, text);

-- Combines two searches: by words, which finds names and numbers, and by meaning, which finds
-- other wordings. A part ranks high if it is near the top of either list or in both of them.
-- Without a vector only the words count. Row level security limits both to the own company.
-- An agent finds the knowledge of the company and its own, never that of another agent.
create function public.search_documents(
  search_text text,
  search_embedding text default null,
  model text default null,
  agent uuid default null
)
returns table (name text, part integer, content text)
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    select distinct lower(word) as word
    from regexp_split_to_table(left(search_text, 500), '[^[:alnum:]]+') as word
    where char_length(word) >= 2
      -- Drops words such as "und" or "die".
      and to_tsvector('pg_catalog.german', word) <> ''::tsvector
  ),
  query as (
    select to_tsquery('pg_catalog.german', string_agg(word || ':*', ' | ')) as terms from words
  ),
  known as (
    select d.id, d.name
    from public.documents d
    where d.agent_id is null or d.agent_id = agent
  ),
  by_words as (
    select p.document_id, p.part,
      row_number() over (
        order by matches.hits desc, ts_rank(p.search, query.terms) desc, p.document_id, p.part
      ) as place
    from public.document_parts p
    join known on known.id = p.document_id
    cross join query
    cross join lateral (
      select count(*) as hits
      from words
      where p.search @@ to_tsquery('pg_catalog.german', word || ':*')
        or (char_length(word) >= 4 and strpos(lower(known.name || ' ' || p.content), word) > 0)
    ) matches
    where matches.hits > 0
    order by place
    limit 20
  ),
  by_meaning as (
    select p.document_id, p.part,
      row_number() over (
        order by p.embedding operator(extensions.<=>) search_embedding::extensions.vector(1024),
          p.document_id, p.part
      ) as place
    from public.document_parts p
    join known on known.id = p.document_id
    where search_embedding is not null and p.embedding_model = model
    order by place
    limit 20
  ),
  ranked as (
    -- Reciprocal rank fusion with the usual constant of 60.
    select both_lists.document_id, both_lists.part, sum(1.0 / (60 + place)) as score
    from (select * from by_words union all select * from by_meaning) both_lists
    group by both_lists.document_id, both_lists.part
  )
  select known.name, p.part, p.content
  from ranked
  join public.document_parts p on p.document_id = ranked.document_id and p.part = ranked.part
  join known on known.id = p.document_id
  order by ranked.score desc, known.name, p.part
  limit 8
$$;

revoke all on function public.add_document, public.read_document, public.search_documents
  from public, anon;
grant execute on function public.add_document, public.read_document, public.search_documents
  to authenticated;
