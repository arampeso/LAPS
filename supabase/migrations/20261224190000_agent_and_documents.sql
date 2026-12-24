-- The backend encrypts the API key. The database only ever sees the encrypted value.
create table public.agent_settings (
  company_id uuid primary key references public.companies (id) on delete cascade,
  provider text not null check (provider in ('openai', 'anthropic', 'google', 'mistral')),
  model text not null check (char_length(model) between 1 and 200),
  encrypted_api_key text not null check (char_length(encrypted_api_key) between 1 and 2000)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  size integer not null check (size > 0),
  created_at timestamptz not null default now(),
  unique (company_id, name),
  unique (id, company_id)
);

-- The text of a document, cut into parts. The company is repeated for fast access rules,
-- the foreign key keeps it equal to the company of the document.
create table public.document_parts (
  document_id uuid not null,
  company_id uuid not null,
  part integer not null check (part > 0),
  content text not null check (char_length(content) between 1 and 4000),
  search tsvector generated always as (to_tsvector('pg_catalog.german'::regconfig, content)) stored,
  primary key (document_id, part),
  foreign key (document_id, company_id)
    references public.documents (id, company_id) on delete cascade
);

create index document_parts_company_id_idx on public.document_parts (company_id);

revoke all on public.agent_settings, public.documents, public.document_parts
  from anon, authenticated;
grant select, insert, update, delete on public.agent_settings to authenticated;
grant select, insert, delete on public.documents to authenticated;
grant select, insert on public.document_parts to authenticated;

alter table public.agent_settings enable row level security;
alter table public.documents enable row level security;
alter table public.document_parts enable row level security;

create policy "Users manage the agent of their own company" on public.agent_settings
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

create policy "Users manage documents of their own company" on public.documents
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

create policy "Users manage document parts of their own company" on public.document_parts
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

-- Saves a document and all its parts, or nothing. Runs with the rights of the user.
create function public.add_document(file_name text, file_size integer, contents text[])
returns table (id uuid, name text, size integer, created_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  own_company uuid := (select p.company_id from public.profiles p where p.id = auth.uid());
  new_id uuid;
begin
  insert into public.documents (company_id, name, size)
    values (own_company, file_name, file_size)
    returning documents.id into new_id;
  insert into public.document_parts (document_id, company_id, part, content)
    select new_id, own_company, c.part, c.content
    from unnest(contents) with ordinality as c (content, part);
  return query
    select d.id, d.name, d.size, d.created_at from public.documents d where d.id = new_id;
end
$$;

-- Finds the parts that contain most of the words, also as a piece of a longer German word.
-- Row level security limits the search to the company of the user.
create function public.search_documents(search_text text)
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
  )
  select d.name, p.part, p.content
  from public.document_parts p
  join public.documents d on d.id = p.document_id
  cross join query
  cross join lateral (
    select count(*) as hits
    from words
    where p.search @@ to_tsquery('pg_catalog.german', word || ':*')
      or (char_length(word) >= 4 and strpos(lower(d.name || ' ' || p.content), word) > 0)
  ) matches
  where matches.hits > 0
  order by matches.hits desc, ts_rank(p.search, query.terms) desc, d.name, p.part
  limit 6
$$;

revoke all on function public.add_document, public.search_documents from public, anon;
grant execute on function public.add_document, public.search_documents to authenticated;
