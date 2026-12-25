-- Runs after the version with one central model is online. Until then the old one still reads it.
drop table public.api_keys;

alter table public.agents
  drop column provider,
  drop column model;
