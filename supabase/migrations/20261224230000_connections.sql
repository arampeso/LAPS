-- Accounts an agent may post to. The backend encrypts the access token.
create table public.connections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  agent_id uuid not null,
  platform text not null check (platform in ('facebook', 'instagram')),
  account_id text not null check (char_length(account_id) between 1 and 100),
  account_name text not null check (char_length(account_name) between 1 and 200),
  encrypted_token text not null check (char_length(encrypted_token) between 1 and 4000),
  auto_publish boolean not null default false,
  created_at timestamptz not null default now(),
  -- Instagram needs an image, which only a person can add so far.
  check (platform = 'facebook' or not auto_publish),
  unique (agent_id, platform, account_id),
  unique (id, agent_id, company_id),
  foreign key (agent_id, company_id) references public.agents (id, company_id) on delete cascade
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  agent_id uuid not null,
  connection_id uuid not null,
  text text not null check (char_length(text) between 1 and 5000),
  image_path text check (char_length(image_path) <= 200),
  -- "publishing" is set before a post is sent, so it can never be sent twice.
  status text not null default 'draft' check (status in ('draft', 'publishing', 'published')),
  error text check (char_length(error) <= 1000),
  link text check (char_length(link) <= 500),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  foreign key (connection_id, agent_id, company_id)
    references public.connections (id, agent_id, company_id) on delete cascade
);

create index posts_agent_id_idx on public.posts (agent_id, created_at desc);
create index posts_connection_id_idx on public.posts (connection_id);

revoke all on public.connections, public.posts from anon, authenticated;
grant select, insert, update, delete on public.connections, public.posts to authenticated;

alter table public.connections enable row level security;
alter table public.posts enable row level security;

create policy "Users manage connections of their own company" on public.connections
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

create policy "Users manage posts of their own company" on public.posts
  for all to authenticated
  using (company_id in (select company_id from public.profiles where id = (select auth.uid())))
  with check (company_id in (select company_id from public.profiles where id = (select auth.uid())));

-- Images of posts. The bucket is private, Meta gets a link that expires. The first folder of
-- every path is the company.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('post-images', 'post-images', false, 4194304, array['image/jpeg']);

create policy "Users read post images of their own company" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );

create policy "Users add post images to their own company" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );

create policy "Users delete post images of their own company" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );
