create extension if not exists vector with schema extensions;

-- Vectors of different models cannot be compared, so each one remembers its model.
-- There is no vector index: a search only reads the parts of one company, and an index
-- over all companies would drop results of small ones.
alter table public.document_parts
  add column embedding extensions.vector(1024),
  add column embedding_model text check (char_length(embedding_model) <= 200),
  add check ((embedding is null) = (embedding_model is null));

grant update (embedding, embedding_model) on public.document_parts to authenticated;

create function public.parts_without_embedding(model text, max_parts integer)
returns table (document_id uuid, part integer, name text, content text)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.document_id, p.part, d.name, p.content
  from public.document_parts p
  join public.documents d on d.id = p.document_id
  where p.embedding_model is distinct from model
  order by d.created_at, p.document_id, p.part
  limit max_parts
$$;

create function public.save_embeddings(model text, items jsonb)
returns table (document_id uuid, part integer)
language sql
security invoker
set search_path = ''
as $$
  update public.document_parts p
  set embedding = i.embedding::extensions.vector(1024), embedding_model = model
  from jsonb_to_recordset(items) as i (document_id uuid, part integer, embedding text)
  where p.document_id = i.document_id and p.part = i.part
  returning p.document_id, p.part
$$;

drop function public.search_documents(text);

-- Combines two searches: by words, which finds names and numbers, and by meaning, which finds
-- other wordings. A part ranks high if it is near the top of either list or in both of them.
-- Without a vector only the words count. Row level security limits both to the own company.
create function public.search_documents(
  search_text text,
  search_embedding text default null,
  model text default null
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
  by_words as (
    select p.document_id, p.part,
      row_number() over (
        order by matches.hits desc, ts_rank(p.search, query.terms) desc, p.document_id, p.part
      ) as place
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
  select d.name, p.part, p.content
  from ranked
  join public.document_parts p on p.document_id = ranked.document_id and p.part = ranked.part
  join public.documents d on d.id = p.document_id
  order by ranked.score desc, d.name, p.part
  limit 8
$$;

revoke all on function public.parts_without_embedding, public.save_embeddings,
  public.search_documents from public, anon;
grant execute on function public.parts_without_embedding, public.save_embeddings,
  public.search_documents to authenticated;
