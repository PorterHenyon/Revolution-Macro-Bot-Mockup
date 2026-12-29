-- Staff can attach files to their replies.
grant insert on careers.support_files to app_rt;
drop policy if exists staff_write on careers.support_files;
create policy staff_write on careers.support_files for insert to app_rt with check (careers.ticket_access(ticket_id));

update careers.departments set responsibilities = array_replace(responsibilities, 'Escalate significant concerns to the Founder / CEO', 'Escalate significant concerns to the Owner');
update careers.roles set responsibilities = array_replace(responsibilities, 'Escalate significant concerns to the Founder / CEO', 'Escalate significant concerns to the Owner'),
  training = replace(training, 'the Founder / CEO', 'the Owner');
