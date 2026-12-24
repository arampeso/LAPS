-- The original files of the knowledge. Every path is company/document. Without an entry here,
-- only the text of a document is known.
insert into storage.buckets (id, name, public, file_size_limit)
  values ('documents', 'documents', false, 4194304);

create policy "Users read files of their own company" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );

create policy "Users add files to their own company" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );

create policy "Users delete files of their own company" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] in (
      select company_id::text from public.profiles where id = (select auth.uid())
    )
  );
