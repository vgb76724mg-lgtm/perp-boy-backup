-- 5-play arcade cap per invite pass (safe on existing databases)
alter table passes add column if not exists plays_used integer not null default 0;
alter table passes add column if not exists max_plays integer not null default 5;
