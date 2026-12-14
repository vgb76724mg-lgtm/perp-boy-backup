-- Share my score (Daily Perp): one minimal row per shared score. Rows are kept forever so old /s/<id> links never die;
-- the card image may be pruned later (the page then falls back to the default OG card).
create table if not exists shares (
  id text primary key,
  score integer not null default 0,
  level integer not null default 1,
  papers integer not null default 0,
  papers_total integer not null default 0,
  cleared boolean not null default false,
  image bytea,
  created_at timestamptz not null default now()
);
