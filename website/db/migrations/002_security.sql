set search_path = careers;

-- Every request-facing query runs as app_rt, which is subject to row-level security.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'app_rt') then create role app_rt nologin; end if;
end $$;
do $$ begin execute format('grant app_rt to %I', current_user); end $$;

create function app_uid() returns uuid language sql stable as
$$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- dept null = an organisation-wide check, satisfied only by an organisation-wide grant.
create function app_can(perm text, dept integer) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from user_permissions where user_id = app_uid() and permission = perm
     and (department_id is null or department_id = dept)) $$;

create function app_can_any(perm text) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from user_permissions where user_id = app_uid() and permission = perm) $$;

create function role_dept(rid integer) returns integer language sql stable security definer set search_path = careers as
$$ select department_id from roles where id = rid $$;

create function listing_dept(lid integer) returns integer language sql stable security definer set search_path = careers as
$$ select r.department_id from job_listings l join roles r on r.id = l.role_id where l.id = lid $$;

create function listing_is_open(lid integer) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from job_listings where id = lid and status = 'open'
     and (application_deadline is null or application_deadline >= current_date)) $$;

create function has_applied(lid integer) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from applications where job_listing_id = lid and applicant_user_id = app_uid()) $$;

-- Staff access to an application. Nobody gets staff access to their own application.
create function app_staff_access(aid uuid, perm text) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from applications a where a.id = aid and a.applicant_user_id is distinct from app_uid()
     and app_can(perm, listing_dept(a.job_listing_id))) $$;

create function app_assigned(aid uuid) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from reviewer_assignments r join applications a on a.id = r.application_id
     where r.application_id = aid and r.reviewer_id = app_uid() and a.applicant_user_id is distinct from app_uid()) $$;

create function app_owns(aid uuid) returns boolean language sql stable security definer set search_path = careers as
$$ select exists (select 1 from applications where id = aid and applicant_user_id = app_uid()) $$;

create function user_name(uid uuid) returns text language sql stable security definer set search_path = careers as
$$ select display_name from users where id = uid $$;

-- Applicants may only withdraw; staff may only change status. Submitted content is immutable.
create function guard_application() returns trigger language plpgsql set search_path = careers as $$
begin
  if current_user <> 'app_rt' then return new; end if;
  if (to_jsonb(new) - 'status' - 'updated_at') <> (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception 'submitted application content cannot be changed';
  end if;
  if old.status = 'withdrawn' then raise exception 'application was withdrawn'; end if;
  if old.applicant_user_id = app_uid() and new.status <> 'withdrawn' then raise exception 'applicants may only withdraw'; end if;
  if old.applicant_user_id is distinct from app_uid() and new.status = 'withdrawn' then raise exception 'only the applicant may withdraw'; end if;
  return new;
end $$;
create trigger applications_guard before update on applications for each row execute function guard_application();

grant usage on schema careers to app_rt;
grant select on departments, roles, reporting_relationships, people, job_listings, contributions, faqs, pages, settings to app_rt;
grant insert, update, delete on departments, roles, reporting_relationships, people, job_listings, contributions, faqs, pages, settings to app_rt;
grant select, insert, update on applications to app_rt;
grant select, insert on application_reviews, application_messages, audit_log to app_rt;
grant select, insert, delete on reviewer_assignments to app_rt;
grant select, update on contact_messages to app_rt;
grant select on user_permissions to app_rt;

-- RLS on every table (also closes Supabase's auto-generated API to anon/authenticated).
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'careers' loop
    execute format('alter table careers.%I enable row level security', t);
  end loop;
end $$;

create policy read_public on departments for select to app_rt using ((public_visibility and status <> 'archived') or app_can_any('org.manage') or app_can_any('users.manage'));
create policy manage on departments for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));

create policy read_public on roles for select to app_rt using ((public_visibility and status <> 'archived') or app_can_any('org.manage') or app_can_any('listings.manage'));
create policy manage on roles for all to app_rt using (app_can('org.manage', department_id)) with check (app_can('org.manage', department_id));

create policy read_public on reporting_relationships for select to app_rt using (status = 'active' or app_can_any('org.manage'));
create policy manage on reporting_relationships for all to app_rt using (app_can_any('org.manage')) with check (app_can_any('org.manage'));

create policy read_public on people for select to app_rt using (public_visibility or app_can('org.manage', null));
create policy manage on people for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));

create policy read_public on job_listings for select to app_rt using (
  (status in ('open','closed','filled') and published_at is not null)
  or has_applied(id) or app_can('listings.manage', role_dept(role_id)) or app_can('applications.review', role_dept(role_id)));
create policy manage on job_listings for all to app_rt
  using (app_can('listings.manage', role_dept(role_id))) with check (app_can('listings.manage', role_dept(role_id)));

create policy read_public on contributions for select to app_rt using (approval_status = 'approved' or app_can('org.manage', null));
create policy manage on contributions for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));
create policy read_public on faqs for select to app_rt using (public_visibility or app_can('org.manage', null));
create policy manage on faqs for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));
create policy read_public on pages for select to app_rt using (true);
create policy manage on pages for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));
create policy read_public on settings for select to app_rt using (true);
create policy manage on settings for all to app_rt using (app_can('org.manage', null)) with check (app_can('org.manage', null));

create policy own_select on applications for select to app_rt using (applicant_user_id = app_uid());
create policy staff_select on applications for select to app_rt using (
  applicant_user_id is distinct from app_uid() and (app_can('applications.review', listing_dept(job_listing_id)) or app_assigned(id)));
create policy own_insert on applications for insert to app_rt with check (
  applicant_user_id = app_uid() and status = 'submitted' and listing_is_open(job_listing_id));
create policy own_withdraw on applications for update to app_rt using (applicant_user_id = app_uid()) with check (applicant_user_id = app_uid() and status = 'withdrawn');
create policy staff_update on applications for update to app_rt
  using (applicant_user_id is distinct from app_uid() and app_can('applications.decide', listing_dept(job_listing_id)))
  with check (app_can('applications.decide', listing_dept(job_listing_id)));

create policy staff_select on application_reviews for select to app_rt using (app_staff_access(application_id, 'applications.review') or app_assigned(application_id));
create policy staff_insert on application_reviews for insert to app_rt with check (
  reviewer_id = app_uid() and (app_staff_access(application_id, 'applications.review') or app_assigned(application_id)));

create policy read on application_messages for select to app_rt using (
  app_owns(application_id) or app_staff_access(application_id, 'applications.review') or app_assigned(application_id));
create policy insert_msg on application_messages for insert to app_rt with check (
  author_id = app_uid() and ((from_applicant and app_owns(application_id))
    or (not from_applicant and app_staff_access(application_id, 'applications.message'))));

create policy read on reviewer_assignments for select to app_rt using (reviewer_id = app_uid() or app_staff_access(application_id, 'applications.review'));
create policy add on reviewer_assignments for insert to app_rt with check (app_staff_access(application_id, 'applications.decide'));
create policy remove on reviewer_assignments for delete to app_rt using (app_staff_access(application_id, 'applications.decide'));

create policy read on contact_messages for select to app_rt using (app_can('messages.view', department_id));
create policy handle on contact_messages for update to app_rt using (app_can('messages.view', department_id)) with check (app_can('messages.view', department_id));

create policy own on user_permissions for select to app_rt using (user_id = app_uid() or app_can('users.manage', null));

-- Audit entries are append-only: no update or delete grant exists.
create policy write on audit_log for insert to app_rt with check (actor_id = app_uid());
create policy read on audit_log for select to app_rt using (app_can('audit.view', null));
