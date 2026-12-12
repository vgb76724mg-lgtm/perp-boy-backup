create table if not exists passes (
  id text primary key,
  token_hash text not null unique,
  status text not null default 'unused',
  levels_completed integer not null default 0,
  device_secret text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  expires_at timestamptz not null
);

create index if not exists passes_status_idx on passes (status);

create table if not exists app_secrets (
  name text primary key,
  value text not null
);
