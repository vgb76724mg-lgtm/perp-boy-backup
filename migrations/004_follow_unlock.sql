-- FOLLOW · PLAY FREE: a public-drop pass can be flipped to unlimited plays after the visitor follows on X (idempotent)
alter table passes add column if not exists unlocked_unlimited boolean not null default false;
alter table passes add column if not exists unlocked_at timestamptz;

-- 24-hour free-play refill for public-drop passes: start of the current play window (null = fall back to claimed_at / created_at)
alter table passes add column if not exists plays_reset_at timestamptz;

create index if not exists passes_unlocked_idx on passes (label, unlocked_unlimited);

-- configurable from /host. Default creator handle is gav1n444; /host can change it anytime.
insert into app_settings (name, value) values ('x_handle', 'gav1n444') on conflict (name) do nothing;
update app_settings set value = 'gav1n444', updated_at = now() where name = 'x_handle' and value = '';
insert into app_settings (name, value) values ('x_pinned_post_url', '') on conflict (name) do nothing;
insert into app_settings (name, value) values ('public_drop_free_plays', '5') on conflict (name) do nothing;
