-- Runs after the version with one connection per company is online. Until then the old one still
-- reads it.
alter table public.connections drop column agent_id;
