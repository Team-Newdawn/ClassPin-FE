begin;

select plan(12);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('00000000-0000-0000-0000-000000000000', '17000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'presence-owner@test.local', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false),
  ('00000000-0000-0000-0000-000000000000', '17000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'presence-other@test.local', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false);

insert into public.courses (id, owner_id, title)
values ('47000000-0000-0000-0000-000000000001', '17000000-0000-0000-0000-000000000001', 'Presence fixture');

-- 1: 2분 전 신호 · 2: 11분 전 신호 · 3: 13시간째 LIVE(신호는 계속) · 4: 3분 전 참여자 기록만 · 5: 신호 없음 · 6: 이미 종료
insert into public.lectures (id, course_id, seq_no, title, join_code, status, started_at) values
  ('57000000-0000-0000-0000-000000000001', '47000000-0000-0000-0000-000000000001', 1, 'recent', 'PRES01', 'live', now() - interval '30 minutes'),
  ('57000000-0000-0000-0000-000000000002', '47000000-0000-0000-0000-000000000001', 2, 'left', 'PRES02', 'live', now() - interval '1 hour'),
  ('57000000-0000-0000-0000-000000000003', '47000000-0000-0000-0000-000000000001', 3, 'too long', 'PRES03', 'live', now() - interval '13 hours'),
  ('57000000-0000-0000-0000-000000000004', '47000000-0000-0000-0000-000000000001', 4, 'old tab', 'PRES04', 'live', now() - interval '1 hour'),
  ('57000000-0000-0000-0000-000000000005', '47000000-0000-0000-0000-000000000001', 5, 'silent', 'PRES05', 'live', now() - interval '11 minutes'),
  ('57000000-0000-0000-0000-000000000006', '47000000-0000-0000-0000-000000000001', 6, 'ended', 'PRES06', 'ended', now() - interval '1 hour');
insert into private.lecture_presence (lecture_id, seen_at) values
  ('57000000-0000-0000-0000-000000000001', now() - interval '2 minutes'),
  ('57000000-0000-0000-0000-000000000002', now() - interval '11 minutes'),
  ('57000000-0000-0000-0000-000000000003', now() - interval '1 minute');
insert into public.lecture_audience_records (lecture_id, owner_id, started_at, audience, peak_audience, recorded_at) values
  ('57000000-0000-0000-0000-000000000004', '17000000-0000-0000-0000-000000000001', now() - interval '1 hour', 3, 3, now() - interval '3 minutes'),
  ('57000000-0000-0000-0000-000000000002', '17000000-0000-0000-0000-000000000001', now() - interval '1 hour', 3, 3, now() - interval '20 minutes');

set local role anon;
select throws_ok($$select public.ohpin_mark_lecture_presence('57000000-0000-0000-0000-000000000001')$$, '42501', null, 'anon cannot send presence');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', '17000000-0000-0000-0000-000000000001', true);
select public.ohpin_mark_lecture_presence('57000000-0000-0000-0000-000000000001');
select public.ohpin_mark_lecture_presence('57000000-0000-0000-0000-000000000006');
select set_config('request.jwt.claim.sub', '17000000-0000-0000-0000-000000000002', true);
select public.ohpin_mark_lecture_presence('57000000-0000-0000-0000-000000000005');
select throws_ok($$select private.end_abandoned_lectures()$$, '42501', null, 'clients cannot run the sweep');
reset role;

select is((select seen_at from private.lecture_presence where lecture_id = '57000000-0000-0000-0000-000000000001'), now(), 'owner presence refreshes the signal');
select is((select count(*)::int from private.lecture_presence where lecture_id = '57000000-0000-0000-0000-000000000005'), 0, 'another user cannot keep a lecture alive');
select is((select count(*)::int from private.lecture_presence where lecture_id = '57000000-0000-0000-0000-000000000006'), 0, 'ended lectures take no presence');

select is(private.end_abandoned_lectures(), 3, 'three abandoned lectures end');
select is((select status::text from public.lectures where id = '57000000-0000-0000-0000-000000000001'), 'live', 'recent signal stays live');
select is((select status::text from public.lectures where id = '57000000-0000-0000-0000-000000000004'), 'live', 'player audience record keeps an old tab live');
select is((select (status::text, ended_at)::text from public.lectures where id = '57000000-0000-0000-0000-000000000002'),
  ('ended', now() - interval '11 minutes')::text, 'ends at the last signal');
select is((select (status::text, ended_at)::text from public.lectures where id = '57000000-0000-0000-0000-000000000003'),
  ('ended', now() - interval '1 hour')::text, 'twelve hours is the longest LIVE');
select is((select (status::text, ended_at)::text from public.lectures where id = '57000000-0000-0000-0000-000000000005'),
  ('ended', now() - interval '11 minutes')::text, 'no signal ends at the start');

select is((select count(*)::int from cron.job where jobname in ('ohpin-end-abandoned-lectures', 'ohpin-cron-history-cleanup')), 2, 'sweep and history cleanup are scheduled');

select * from finish();
rollback;
