set search_path = careers;

-- ---- people named on the chart ----
update roles set title = 'Owner' where slug = 'founder-ceo' and title = 'Founder / CEO';
update roles set title = 'Lead Developer' where slug = 'lead-developer' and title = 'Developer / Lead Developer';
delete from people where display_name = 'Liam' and not public_visibility;
insert into people (display_name, public_role_id, public_visibility)
  select v.name, r.id, true from (values ('Liam','founder-ceo'),('Liam','lead-developer'),('Yukon','head-of-operations'),('Quassit','head-of-staff')) v(name, slug)
  join roles r on r.slug = v.slug
  where not exists (select 1 from people p where p.public_role_id = r.id);

-- ---- permissions ----
alter table user_permissions drop constraint user_permissions_permission_check;
alter table user_permissions add constraint user_permissions_permission_check check (permission in (
  'org.manage','listings.manage','applications.review','applications.decide','applications.message','applications.export',
  'messages.view','audit.view','users.manage','support.tickets','support.bugs','staff.manage'));

-- ---- staff ----
create table staff_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  role_id integer references roles(id) on delete set null,
  discord text not null default '' check (length(discord) <= 60),
  status text not null default 'onboarding' check (status in ('onboarding','active','left')),
  guide_read_at timestamptz,
  activated_at timestamptz,
  created_at timestamptz not null default now()
);

-- Contracts. to_sign = put there by management; signed = sent back by the staff member.
create table staff_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('to_sign','signed')),
  title text not null check (length(title) between 1 and 120),
  mime text not null,
  size integer not null,
  data bytea not null,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected')),
  uploaded_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on staff_documents (user_id);

-- ---- support ----
create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  number integer generated always as identity unique,
  token_hash text not null unique,
  name text not null check (length(name) between 1 and 60),
  person_key text not null, -- hash of the name, so "people helped" survives deletion of the name
  email text check (length(email) <= 254),
  category text not null check (category in ('setup','bug','account','game','other')),
  subject text not null check (length(subject) <= 140),
  version text not null default '' check (length(version) <= 60),
  status text not null default 'open' check (status in ('open','waiting','developer','solved')),
  logs_requested boolean not null default false,
  assignee_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  solved_at timestamptz,
  erased_at timestamptz
);
create index on support_tickets (status, updated_at);
create index on support_tickets (assignee_id);

create table support_messages (
  id integer generated always as identity primary key,
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  author_id uuid references users(id) on delete set null,
  kind text not null check (kind in ('user','staff','note','system')),
  body text not null default '' check (length(body) <= 6000),
  created_at timestamptz not null default now()
);
create index on support_messages (ticket_id);

create table support_files (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  message_id integer not null references support_messages(id) on delete cascade,
  kind text not null check (kind in ('image','log')),
  name text not null,
  mime text not null,
  size integer not null,
  data bytea not null
);
create index on support_files (ticket_id);

create table bug_reports (
  id integer generated always as identity primary key,
  ticket_id uuid not null unique references support_tickets(id) on delete cascade,
  title text not null check (length(title) between 1 and 140),
  details text not null check (length(details) between 1 and 6000),
  status text not null default 'new' check (status in ('new','in_progress','needs_info','fixed','wont_fix')),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Support staff see every ticket. Developers see only the ones sent to them.
create function ticket_access(tid uuid) returns boolean language sql stable security definer set search_path = careers as
$$ select app_can('support.tickets', null) or (app_can('support.bugs', null) and exists (select 1 from bug_reports where ticket_id = tid)) $$;

grant select, update on support_tickets, bug_reports to app_rt;
grant insert on bug_reports to app_rt;
grant select, insert on support_messages to app_rt;
grant select on support_files to app_rt;
grant select on staff_profiles to app_rt;
grant select on staff_documents to app_rt;

do $$ declare t text; begin
  foreach t in array array['staff_profiles','staff_documents','support_tickets','support_messages','support_files','bug_reports'] loop
    execute format('alter table careers.%I enable row level security', t);
  end loop;
end $$;

create policy staff_read on support_tickets for select to app_rt using (ticket_access(id));
create policy staff_update on support_tickets for update to app_rt using (ticket_access(id)) with check (ticket_access(id));
create policy staff_read on support_messages for select to app_rt using (ticket_access(ticket_id));
create policy staff_write on support_messages for insert to app_rt with check (author_id = app_uid() and kind <> 'user' and ticket_access(ticket_id));
create policy staff_read on support_files for select to app_rt using (ticket_access(ticket_id));
create policy staff_read on bug_reports for select to app_rt using (ticket_access(ticket_id));
create policy staff_send on bug_reports for insert to app_rt with check (created_by = app_uid() and app_can('support.tickets', null));
create policy resend_or_fix on bug_reports for update to app_rt using (ticket_access(ticket_id)) with check (ticket_access(ticket_id));

-- A contract is visible to its owner and to staff management, nobody else.
create policy own_or_manager on staff_profiles for select to app_rt using (user_id = app_uid() or app_can('staff.manage', null));
create policy own_or_manager on staff_documents for select to app_rt using (user_id = app_uid() or app_can('staff.manage', null));
