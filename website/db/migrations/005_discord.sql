set search_path = careers;

-- Staff sign in with Discord. No Discord token is ever stored.
alter table users add column discord_id text unique check (discord_id ~ '^[0-9]{5,25}$');
alter table users add column discord_mfa boolean not null default false;
alter table sessions add column via_discord boolean not null default false;

-- 'role' grants follow the person's staff role and are replaced whenever it changes; 'manual' ones are never touched.
alter table user_permissions add column source text not null default 'manual' check (source in ('manual','role'));

alter table staff_profiles add column held_role_ids integer[] not null default '{}';
-- Set when a manager removes someone, so holding the Discord role does not bring them back.
alter table staff_profiles add column removed_at timestamptz;
