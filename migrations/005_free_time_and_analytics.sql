-- 15-minute free-play gate (public X drop) + persistent player analytics. All idempotent.
alter table passes add column if not exists seconds_used integer not null default 0;
alter table passes add column if not exists last_tick_at timestamptz;

insert into app_settings (name, value) values ('public_drop_free_minutes', '15') on conflict (name) do nothing;

-- public-drop passes that were closed only because the old 5-play allowance ran out get the new time allowance
update passes set status = 'active'
 where label = 'Public X Drop' and status = 'expired' and levels_completed < 5 and unlocked_unlimited = false;

create table if not exists play_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null,
  device text,
  visitor text,
  pass_id text,
  level integer,
  test boolean not null default false,
  note text
);
create index if not exists play_events_at_idx on play_events (at desc);
create index if not exists play_events_kind_idx on play_events (kind, at desc);

create table if not exists play_counters (
  name text primary key,
  value bigint not null default 0
);
