create schema if not exists careers;
set search_path = careers;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) <= 254),
  password_hash text not null,
  display_name text not null check (length(display_name) between 1 and 80),
  email_verified_at timestamptz,
  totp_secret_enc text,
  totp_enabled boolean not null default false,
  totp_last_step integer,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);

create table auth_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('verify','reset')),
  expires_at timestamptz not null
);

create table departments (
  id integer generated always as identity primary key,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  summary text not null default '',
  description text not null default '',
  why text not null default '',
  responsibilities text[] not null default '{}',
  skills text[] not null default '{}',
  collaboration text not null default '',
  progression text not null default '',
  staff_team boolean not null default false,
  status text not null default 'active' check (status in ('active','planned','inactive','archived')),
  public_visibility boolean not null default true,
  display_order integer not null default 0
);

create table roles (
  id integer generated always as identity primary key,
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  department_id integer references departments(id),
  kind text not null default 'role' check (kind in ('role','area')),
  role_category text not null default 'staff' check (role_category in ('executive','leadership','engineering','administration','moderation','support','community','marketing','staff')),
  is_leadership boolean not null default false,
  is_technical boolean not null default false,
  is_community_facing boolean not null default false,
  is_entry_level boolean not null default false,
  description text not null default '',
  responsibilities text[] not null default '{}',
  required_skills text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  authority text not null default '',
  training text not null default '',
  growth text not null default '',
  collaborates text not null default '',
  reports_to_role_id integer references roles(id),
  reports_to_note text not null default '',
  status text not null default 'active' check (status in ('active','planned','inactive','archived')),
  discord_role boolean,
  classification text check (classification in ('employment','contractor','community','other')),
  paid_status text not null default 'unspecified' check (paid_status in ('paid','unpaid','unspecified')),
  legal_approval_reference text,
  public_visibility boolean not null default true,
  display_order integer not null default 0,
  check (reports_to_role_id is distinct from id),
  check (paid_status <> 'unpaid' or coalesce(legal_approval_reference,'') <> '')
);

create table reporting_relationships (
  id integer generated always as identity primary key,
  manager_role_id integer not null references roles(id) on delete cascade,
  subordinate_role_id integer not null references roles(id) on delete cascade,
  relationship_type text not null default 'direct' check (relationship_type in ('direct','dotted')),
  effective_date date not null default current_date,
  end_date date,
  status text not null default 'active' check (status in ('active','ended')),
  check (manager_role_id <> subordinate_role_id)
);

-- roles.reports_to_role_id is the source of truth for direct lines; this keeps history and rejects cycles.
create function sync_reporting() returns trigger language plpgsql set search_path = careers as $$
declare cur integer := new.reports_to_role_id; hops integer := 0;
begin
  while cur is not null loop
    if cur = new.id then raise exception 'reporting cycle'; end if;
    hops := hops + 1;
    if hops > 50 then raise exception 'reporting chain too deep'; end if;
    select reports_to_role_id into cur from roles where id = cur;
  end loop;
  if tg_op = 'UPDATE' then
    if new.reports_to_role_id is not distinct from old.reports_to_role_id then return new; end if;
    update reporting_relationships set status = 'ended', end_date = current_date
      where subordinate_role_id = new.id and relationship_type = 'direct' and status = 'active';
  end if;
  if new.reports_to_role_id is not null then
    insert into reporting_relationships (manager_role_id, subordinate_role_id) values (new.reports_to_role_id, new.id);
  end if;
  return new;
end $$;
create trigger roles_reporting after insert or update on roles for each row execute function sync_reporting();

create table people (
  id integer generated always as identity primary key,
  display_name text not null check (length(display_name) between 1 and 80),
  public_role_id integer references roles(id) on delete set null,
  public_visibility boolean not null default false,
  approved_public_bio text not null default '',
  optional_public_avatar text
);

create table job_listings (
  id integer generated always as identity primary key,
  role_id integer not null references roles(id),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$' and slug <> 'progression'),
  engagement_type text not null check (engagement_type in ('employment','contractor','community','other')),
  paid_status text not null default 'unspecified' check (paid_status in ('paid','unpaid','unspecified')),
  compensation_min integer check (compensation_min >= 0),
  compensation_max integer check (compensation_max >= 0),
  compensation_currency text not null default 'USD' check (compensation_currency ~ '^[A-Z]{3}$'),
  compensation_period text check (compensation_period in ('hour','week','month','year','project')),
  compensation_public boolean not null default false,
  location text not null default '',
  remote boolean,
  summary text not null default '',
  description text not null default '',
  requirements text[] not null default '{}',
  preferred text[] not null default '{}',
  responsibilities text[] not null default '{}',
  working_arrangement text not null default '',
  application_process text not null default '',
  questions text[] not null default '{}',
  ask_portfolio boolean not null default false,
  ask_github boolean not null default false,
  application_deadline date,
  status text not null default 'draft' check (status in ('draft','open','closed','filled','archived')),
  published_at timestamptz,
  legal_approval_reference text,
  check (compensation_max is null or compensation_min is null or compensation_max >= compensation_min),
  check (not (paid_status = 'unpaid' or engagement_type = 'community') or coalesce(legal_approval_reference,'') <> ''),
  check (status in ('draft','archived') or published_at is not null)
);

-- A listing may only be opened for a public, active or planned (approved new) role.
create function check_listing_role() returns trigger language plpgsql set search_path = careers as $$
begin
  if new.status = 'open' and not exists (
    select 1 from roles where id = new.role_id and kind = 'role' and status in ('active','planned') and public_visibility
  ) then raise exception 'an open listing needs a public, approved role'; end if;
  return new;
end $$;
create trigger listings_role before insert or update on job_listings for each row execute function check_listing_role();

create table applications (
  id uuid primary key default gen_random_uuid(),
  job_listing_id integer not null references job_listings(id),
  applicant_user_id uuid not null references users(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  email text not null,
  optional_discord_username text,
  responses jsonb not null default '[]',
  portfolio_links text[] not null default '{}',
  github_url text,
  status text not null default 'submitted' check (status in ('submitted','under_review','info_requested','interview','accepted','not_selected','withdrawn')),
  consent_at timestamptz not null default now(),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index one_live_application on applications (job_listing_id, applicant_user_id) where status <> 'withdrawn';

create table application_reviews (
  id integer generated always as identity primary key,
  application_id uuid not null references applications(id) on delete cascade,
  reviewer_id uuid references users(id) on delete set null,
  private_notes text not null check (length(private_notes) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table application_messages (
  id integer generated always as identity primary key,
  application_id uuid not null references applications(id) on delete cascade,
  author_id uuid references users(id) on delete set null,
  from_applicant boolean not null,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create table reviewer_assignments (
  application_id uuid not null references applications(id) on delete cascade,
  reviewer_id uuid not null references users(id) on delete cascade,
  primary key (application_id, reviewer_id)
);

create table user_permissions (
  id integer generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  permission text not null check (permission in ('org.manage','listings.manage','applications.review','applications.decide','applications.message','applications.export','messages.view','audit.view','users.manage')),
  department_id integer references departments(id) on delete cascade
);
create unique index user_permissions_unique on user_permissions (user_id, permission, coalesce(department_id, 0));

create table audit_log (
  id integer generated always as identity primary key,
  actor_id uuid,
  action text not null,
  target_type text not null,
  target_id text,
  timestamp timestamptz not null default now(),
  safe_metadata jsonb not null default '{}'
);

create table contributions (
  id integer generated always as identity primary key,
  title text not null,
  category text not null default 'feedback',
  description text not null default '',
  eligibility text not null default '',
  compensation text not null default '',
  time_expectations text not null default '',
  instructions text not null default '',
  terms text not null default '',
  approval_status text not null default 'draft' check (approval_status in ('draft','approved','retired')),
  approval_reference text,
  check (approval_status <> 'approved' or (coalesce(approval_reference,'') <> '' and compensation <> '' and eligibility <> '' and instructions <> ''))
);

create table faqs (
  id integer generated always as identity primary key,
  question text not null,
  answer text not null,
  department_id integer references departments(id) on delete cascade,
  public_visibility boolean not null default true,
  display_order integer not null default 0
);

create table pages (
  slug text primary key,
  title text not null,
  body text not null,
  status text not null default 'draft' check (status in ('draft','approved')),
  updated_at timestamptz not null default now()
);

create table settings (key text primary key, value text not null);

create table contact_messages (
  id integer generated always as identity primary key,
  department_id integer references departments(id) on delete set null,
  name text not null check (length(name) <= 120),
  email text not null check (length(email) <= 254),
  message text not null check (length(message) <= 4000),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

create table rate_limits (key text primary key, window_start timestamptz not null, count integer not null);
