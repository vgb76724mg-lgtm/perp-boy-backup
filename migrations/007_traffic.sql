-- Traffic toolbox: 24h unlocks (follow first, then one share a day), source logging.
alter table passes add column if not exists unlock_until timestamptz;
alter table passes add column if not exists followed boolean not null default false;
alter table passes add column if not exists unlock_kind text;
create index if not exists play_events_kind_note on play_events (kind, note);
