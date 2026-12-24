-- Runs after the version with several agents is online. Until then the old one still reads it.
-- Saves a key that was entered in the old version in the meantime.
insert into public.api_keys (company_id, provider, encrypted_api_key)
  select company_id, provider, encrypted_api_key from public.agent_settings
  on conflict do nothing;
update public.agents a
  set provider = s.provider, model = s.model
  from public.agent_settings s
  where s.company_id = a.company_id and a.name = 'Nova' and a.provider is null;

drop table public.agent_settings;
