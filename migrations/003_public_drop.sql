-- Public X Drop: one copy-paste link (/play) that mints a 5-play pass per phone
create table if not exists app_settings (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into app_settings (name, value) values ('public_drop_enabled', 'true') on conflict (name) do nothing;

alter table passes add column if not exists label text;
alter table passes add column if not exists claim_ip_hash text;

create index if not exists passes_public_drop_idx on passes (label, claim_ip_hash, created_at);
