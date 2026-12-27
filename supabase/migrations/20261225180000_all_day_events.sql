-- An entry for whole days starts at midnight and ends at midnight after its last day.
alter table public.events
  add column all_day boolean not null default false,
  add check (not all_day or ends_at is not null);
