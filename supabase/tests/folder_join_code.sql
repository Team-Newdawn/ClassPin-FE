begin;

select plan(18);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('00000000-0000-0000-0000-000000000000', '17000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'folder-owner@test.local', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false),
  ('00000000-0000-0000-0000-000000000000', '27000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', null, '', now(), '{"provider":"anonymous","providers":["anonymous"]}', '{}', now(), now(), true);

insert into public.session_folders (id, owner_id, name) values
  ('37000000-0000-0000-0000-000000000001', '17000000-0000-0000-0000-000000000001', 'Folder fixture'),
  ('37000000-0000-0000-0000-000000000002', '17000000-0000-0000-0000-000000000001', 'Other folder');
insert into public.courses (id, owner_id, title, folder_id) values
  ('47000000-0000-0000-0000-00000000000a', '17000000-0000-0000-0000-000000000001', 'A', '37000000-0000-0000-0000-000000000001'),
  ('47000000-0000-0000-0000-00000000000b', '17000000-0000-0000-0000-000000000001', 'B', '37000000-0000-0000-0000-000000000001'),
  ('47000000-0000-0000-0000-00000000000c', '17000000-0000-0000-0000-000000000001', 'C', '37000000-0000-0000-0000-000000000002'),
  ('47000000-0000-0000-0000-00000000000d', '17000000-0000-0000-0000-000000000001', 'D', null);
insert into public.lectures (id, course_id, title, join_code, status, started_at) values
  ('57000000-0000-0000-0000-00000000000a', '47000000-0000-0000-0000-00000000000a', 'A', 'FJOINA1', 'before', null),
  ('57000000-0000-0000-0000-00000000000b', '47000000-0000-0000-0000-00000000000b', 'B', 'FJOINB1', 'before', null),
  ('57000000-0000-0000-0000-00000000000c', '47000000-0000-0000-0000-00000000000c', 'C', 'FJOINC1', 'live', now()),
  ('57000000-0000-0000-0000-00000000000d', '47000000-0000-0000-0000-00000000000d', 'D', 'FJOIND1', 'before', null);

select matches((select join_code from public.session_folders where id = '37000000-0000-0000-0000-000000000001'), '^[A-Z0-9]{9}$', 'a new folder gets a join code');
select isnt((select join_code from public.session_folders where id = '37000000-0000-0000-0000-000000000001'),
  (select join_code from public.session_folders where id = '37000000-0000-0000-0000-000000000002'), 'folders get different join codes');
create temporary table fixture on commit drop as
  select join_code as folder_code from public.session_folders where id = '37000000-0000-0000-0000-000000000001';
grant select on fixture to authenticated, anon;

set local role anon;
select throws_ok($$ select public.ohpin_join_target('FJOINA1') $$, '42501', null, 'a caller without a session is refused');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"27000000-0000-0000-0000-000000000001","role":"authenticated","is_anonymous":true}', true);

select is(public.ohpin_join_target('NOSUCH1'), null, 'an unknown code resolves to nothing');
select is(public.ohpin_join_target((select folder_code from fixture)), '{"code": null}'::jsonb, 'a folder with no live lecture waits');
select is(public.ohpin_join_target('FJOINA1'), '{"code": null}'::jsonb, 'a lecture that has not started waits');
select is(public.ohpin_join_target('FJOIND1'), '{"code": null}'::jsonb, 'an unfiled lecture that has not started waits');
select is(public.ohpin_join_target('fjoinc1'), '{"code": "FJOINC1"}'::jsonb, 'a live lecture resolves to itself, whatever the letter case');
reset role;

update public.lectures set status = 'live', started_at = now() - interval '10 minutes' where id = '57000000-0000-0000-0000-00000000000a';
set local role authenticated;
select is(public.ohpin_join_target((select folder_code from fixture)), '{"code": "FJOINA1"}'::jsonb, 'the folder code leads to its live lecture');
select is(public.ohpin_join_target('FJOINB1'), '{"code": "FJOINA1"}'::jsonb, 'another file''s code in the folder leads to the live lecture');
reset role;

update public.lectures set status = 'live', started_at = now() where id = '57000000-0000-0000-0000-00000000000b';
set local role authenticated;
select is(public.ohpin_join_target((select folder_code from fixture)), '{"code": "FJOINB1"}'::jsonb, 'with two live lectures the folder code leads to the latest start');
reset role;

update public.lectures set status = 'ended' where id = '57000000-0000-0000-0000-00000000000b';
set local role authenticated;
select is(public.ohpin_join_target('FJOINB1'), '{"code": "FJOINA1"}'::jsonb, 'an ended lecture''s code follows the folder''s live lecture');
reset role;

-- LRR-033: the folder's shown file. A is live, B is ended.
update public.session_folders set shown_lecture_id = '57000000-0000-0000-0000-00000000000b' where id = '37000000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.ohpin_join_target((select folder_code from fixture)), '{"code": null, "lecture": "57000000-0000-0000-0000-00000000000b"}'::jsonb,
  'a shown file that is not live waits, even while another file is live');
select is(public.ohpin_join_target('FJOINA1'), '{"code": null, "lecture": "57000000-0000-0000-0000-00000000000b"}'::jsonb,
  'the live file''s own code follows the shown file too');
reset role;

update public.lectures set status = 'live', started_at = now() where id = '57000000-0000-0000-0000-00000000000b';
set local role authenticated;
select is(public.ohpin_join_target('FJOINA1'), '{"code": "FJOINB1", "lecture": "57000000-0000-0000-0000-00000000000b"}'::jsonb,
  'when the shown file goes live every code in the folder leads to it');
reset role;

update public.session_folders set shown_lecture_id = '57000000-0000-0000-0000-00000000000c' where id = '37000000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.ohpin_join_target((select folder_code from fixture)), '{"code": "FJOINB1"}'::jsonb, 'a shown file from another folder is ignored');
update public.session_folders set shown_lecture_id = '57000000-0000-0000-0000-00000000000a' where id = '37000000-0000-0000-0000-000000000001';
reset role;
select is((select shown_lecture_id from public.session_folders where id = '37000000-0000-0000-0000-000000000001'),
  '57000000-0000-0000-0000-00000000000c'::uuid, 'a participant cannot change the shown file');

delete from public.lectures where id = '57000000-0000-0000-0000-00000000000c';
select is((select shown_lecture_id from public.session_folders where id = '37000000-0000-0000-0000-000000000001'), null, 'deleting the shown lecture clears it');

select * from finish();
rollback;
