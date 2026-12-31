alter table salons add column if not exists extras jsonb not null default '{}';
