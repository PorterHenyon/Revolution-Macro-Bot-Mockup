set search_path = careers;

alter table user_permissions drop constraint user_permissions_permission_check;
alter table user_permissions add constraint user_permissions_permission_check check (permission in (
  'org.manage','listings.manage','applications.review','applications.decide','applications.message','applications.export',
  'messages.view','audit.view','users.manage','support.tickets','support.supervise','support.bugs','staff.manage'));
