begin;

select plan(68);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_anonymous
) values
  ('00000000-0000-0000-0000-000000000000', '16000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'remote-owner@test.local', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false),
  ('00000000-0000-0000-0000-000000000000', '16000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'remote-other@test.local', '', now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), false),
  ('00000000-0000-0000-0000-000000000000', '26000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', null, '', now(), '{"provider":"anonymous","providers":["anonymous"]}', '{}', now(), now(), true),
  ('00000000-0000-0000-0000-000000000000', '26000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', null, '', now(), '{"provider":"anonymous","providers":["anonymous"]}', '{}', now(), now(), true);

insert into public.courses (id, owner_id, title)
values ('46000000-0000-0000-0000-000000000004', '16000000-0000-0000-0000-000000000001', 'Remote fixture');
insert into public.lectures (id, course_id, title, join_code, status)
values ('56000000-0000-0000-0000-000000000005', '46000000-0000-0000-0000-000000000004', 'Remote fixture', 'REMOTE1', 'live');
insert into public.materials (id, course_id, lecture_id, type, file_name)
values ('66000000-0000-0000-0000-000000000006', '46000000-0000-0000-0000-000000000004', '56000000-0000-0000-0000-000000000005', 'pdf', 'fixture.pdf');
insert into public.material_versions (id, material_id, source_path)
values ('76000000-0000-0000-0000-000000000007', '66000000-0000-0000-0000-000000000006', '16000000-0000-0000-0000-000000000001/direct/source.pdf');
insert into public.slides (material_version_id, page_index, image_path, source_page_index)
values ('76000000-0000-0000-0000-000000000007', 0, null, 0),
       ('76000000-0000-0000-0000-000000000007', 1, null, 1),
       ('76000000-0000-0000-0000-000000000007', 2, null, 2);

insert into public.questions (course_id, lecture_id, slide_id, author_id, raw_text)
select '46000000-0000-0000-0000-000000000004', '56000000-0000-0000-0000-000000000005', id,
  '26000000-0000-0000-0000-000000000001', 'Remote question'
from public.slides where material_version_id='76000000-0000-0000-0000-000000000007' and page_index=0;
insert into public.slide_instructor_notes (slide_id, body)
select id, 'PRIVATE REMOTE NOTE' from public.slides
where material_version_id='76000000-0000-0000-0000-000000000007' and page_index=0;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);

select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000002', true);
select throws_ok($$select public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-000000000005')$$, '42501', null, 'non-owner cannot issue a remote');

select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000001', true);
select set_config('test.old_token', public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-000000000005'), true);

select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000001', true);
select is(public.ohpin_remote_control(current_setting('test.old_token'), 1, '{"show_question_pins":false}')->>'current_page', '0', 'the claiming call does not move');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 1)->>'current_page', '1', 'holder moves forward');
select public.ohpin_remote_control(current_setting('test.old_token'), 1);
select is(public.ohpin_remote_control(current_setting('test.old_token'), 1)->>'current_page', '2', 'page stays inside the slides');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 5)$$, '22023', null, 'only one step at a time');
select is((select count(*) from public.lecture_remotes)::int, 0, 'remote rows are hidden from non-owners');


select is(public.ohpin_remote_control(current_setting('test.old_token'), 0)->>'show_question_pins', 'true', 'claiming did not change settings');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_pins":false}')->>'show_question_pins', 'false', 'holder hides PINs');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_labels":true}')->>'show_question_labels', 'true', 'holder selects PIN and question');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_pins":true}')->>'show_question_labels', 'true', 'PIN mode survives visibility changes');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_presentation_qr":false}')->>'show_presentation_qr', 'false', 'holder hides QR');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_qr_position":"top-left"}')->>'presentation_qr_position', 'top-left', 'holder moves QR');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_presentation_qr":true}')->>'presentation_qr_position', 'top-left', 'QR location survives hide/show');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"status":"ended"}')$$, '22023', null, 'remote cannot change lifecycle');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_pins":"false"}')$$, '22023', null, 'boolean types are validated');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_qr_position":"center"}')$$, '22023', null, 'QR locations are validated');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_labels":null}')$$, '22023', null, 'null settings are rejected');

select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_question_pins":true,"show_question_labels":true,"presentation_options":{"questionBubbles":true,"qrPosition":"top-center","qrBasePosition":"top-left","qrSize":64,"qrEditable":true,"qrOffset":null}}')->'presentation_options', '{"questionBubbles":true,"qrPosition":"top-center","qrBasePosition":"top-left","qrSize":64,"qrEditable":true,"qrOffset":null}'::jsonb, 'holder controls Bubble, center, S size and adjustment');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":96}}')->'presentation_options'->>'qrSize', '96', 'medium size');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":160}}')->'presentation_options'->>'qrSize', '160', 'large size');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0)->'presentation_options'->>'questionBubbles', 'true', 'partial changes preserve Bubble mode');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrPosition":"bottom-center"}}')->'presentation_options'->>'qrPosition', 'bottom-center', 'bottom center');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrEditable":false}}')->'presentation_options'->>'qrEditable', 'false', 'adjustment can be disabled');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrOffset":{"x":0.25,"y":1}}}')->'presentation_options'->'qrOffset', '{"x":0.25,"y":1}'::jsonb, 'manual offset persists');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":null}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":[]}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":63}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":161}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":64.5}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrSize":"64"}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrEditable":null}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"questionBubbles":1}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrPosition":"center"}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrBasePosition":"top-center"}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrOffset":{"x":-0.1,"y":0}}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrOffset":{"x":0}}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"qrOffset":{"x":0,"y":0,"z":0}}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"status":"ended"}}')$$, '22023', null, 'invalid presentation options rejected');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"focusedQuestionId":"56000000-0000-0000-0000-0000000000f1"}}')->'presentation_options'->>'focusedQuestionId', '56000000-0000-0000-0000-0000000000f1', 'the remote stores the selected question');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"focusedQuestionId":null}}')->'presentation_options'->'focusedQuestionId', 'null'::jsonb, 'the remote clears the selected question');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"focusedQuestionId":"not-a-uuid"}}')$$, '22023', null, 'invalid presentation options rejected');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"presentation_options":{"focusedQuestionId":1}}')$$, '22023', null, 'invalid presentation options rejected');

select is(public.ohpin_remote_control(current_setting('test.old_token'), 0)->>'question_count', '1', 'poll includes question count');
select is(public.ohpin_remote_control(current_setting('test.old_token'), 0)->'questions', 'null'::jsonb, 'closed sheet does not fetch question text');
select set_config('test.question_snapshot', public.ohpin_remote_control(current_setting('test.old_token'), 0, '{}', true)::text, true);
select is(current_setting('test.question_snapshot')::jsonb->'questions'->0->>'text', 'Remote question', 'sheet gets question text');
select is(current_setting('test.question_snapshot')::jsonb->'questions'->0->>'slide_index', '0', 'sheet gets the slide number');
select is((select string_agg(key, ',' order by key) from jsonb_object_keys(current_setting('test.question_snapshot')::jsonb->'questions'->0) as key), 'id,slide_index,text', 'question fields exclude author identifiers');
select ok(position('PRIVATE REMOTE NOTE' in current_setting('test.question_snapshot'))=0, 'speaker note never enters remote payload');
select ok(not has_function_privilege('anon', 'public.ohpin_remote_control(text,integer,jsonb,boolean)', 'EXECUTE'), 'unsigned callers cannot execute remote RPC');

select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000002', true);
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), -1)$$, '42501', 'remote_in_use', 'second device is refused');
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), 0, '{"show_presentation_qr":false}', true)$$, '42501', 'remote_in_use', 'second device cannot change settings or read questions');

select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000001', true);
select is((select holder_id from public.lecture_remotes), '26000000-0000-0000-0000-000000000001'::uuid, 'owner sees the connected device');
select set_config('test.new_token', public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-000000000005'), true);

select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000001', true);
select throws_ok($$select public.ohpin_remote_control(current_setting('test.old_token'), -1)$$, 'P0002', 'remote_revoked', 'reissue revokes the old link');

select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000002', true);
select public.ohpin_remote_control(current_setting('test.new_token'), 0);
select is(public.ohpin_remote_control(current_setting('test.new_token'), -1)->>'current_page', '1', 'new holder moves back');
select lives_ok($$update public.lectures set current_page = 0$$, 'direct update runs');
select is((select current_page from public.lectures where id = '56000000-0000-0000-0000-000000000005'), 1, 'direct update does not reach the lecture');

reset role;
update public.lectures set status = 'ended' where id = '56000000-0000-0000-0000-000000000005';
select is((select count(*) from public.lecture_remotes)::int, 0, 'leaving LIVE releases the remote');


set local role authenticated;
select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000001', true);
select set_config('test.waiting_token', public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-000000000005'), true);
select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000001', true);
select public.ohpin_remote_control(current_setting('test.waiting_token'), 0);
select is(public.ohpin_remote_control(current_setting('test.waiting_token'), 0, '{"show_question_pins":false}')->>'show_question_pins', 'true', 'remote settings do not write outside LIVE');
select is(public.ohpin_remote_control(current_setting('test.waiting_token'), 0, '{}', true)->>'question_count', '0', 'outside LIVE question history is not returned');

-- 폴더 리모컨(LRR-028): 폴더가 보여 주는 강의를 따라가고, 폴더에 하나만 있고, 폴더의 LIVE가 모두 끝나면 해제된다.
reset role;
insert into public.session_folders (id, owner_id, name)
values ('36000000-0000-0000-0000-000000000001', '16000000-0000-0000-0000-000000000001', 'Remote folder');
insert into public.courses (id, owner_id, title, folder_id) values
  ('46000000-0000-0000-0000-00000000000a', '16000000-0000-0000-0000-000000000001', 'A', '36000000-0000-0000-0000-000000000001'),
  ('46000000-0000-0000-0000-00000000000b', '16000000-0000-0000-0000-000000000001', 'B', '36000000-0000-0000-0000-000000000001');
insert into public.lectures (id, course_id, title, join_code, status) values
  ('56000000-0000-0000-0000-00000000000a', '46000000-0000-0000-0000-00000000000a', 'Folder A', 'REMOTEA', 'live'),
  ('56000000-0000-0000-0000-00000000000b', '46000000-0000-0000-0000-00000000000b', 'Folder B', 'REMOTEB', 'live');
delete from public.lecture_remotes;

set local role authenticated;
select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000001', true);
select set_config('test.folder_token', public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-00000000000a'), true);
select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000001', true);
select is(public.ohpin_remote_control(current_setting('test.folder_token'), 0)->>'title', 'Folder A', 'without a shown lecture the remote controls the file that issued it');

reset role;
update public.session_folders set shown_lecture_id = '56000000-0000-0000-0000-00000000000b' where id = '36000000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.ohpin_remote_control(current_setting('test.folder_token'), 0)->>'title', 'Folder B', 'the remote follows the shown lecture of its folder');
select is(public.ohpin_remote_control(current_setting('test.folder_token'), 0, '{"show_question_pins":false}')->>'show_question_pins', 'false', 'the holder changes the shown lecture');
reset role;
select is((select show_question_pins from public.lectures where id = '56000000-0000-0000-0000-00000000000a'), true, 'the file that issued the remote is not changed');
update public.session_folders set shown_lecture_id = '56000000-0000-0000-0000-000000000005' where id = '36000000-0000-0000-0000-000000000001';
set local role authenticated;
select is(public.ohpin_remote_control(current_setting('test.folder_token'), 0)->>'title', 'Folder A', 'a shown lecture outside the folder is ignored');

select set_config('request.jwt.claim.sub', '16000000-0000-0000-0000-000000000001', true);
select set_config('test.folder_token_b', public.ohpin_issue_lecture_remote('56000000-0000-0000-0000-00000000000b'), true);
select is((select array_agg(lecture_id) from public.lecture_remotes), array['56000000-0000-0000-0000-00000000000b'::uuid], 'a folder keeps one remote');
select set_config('request.jwt.claim.sub', '26000000-0000-0000-0000-000000000001', true);
select throws_ok($$select public.ohpin_remote_control(current_setting('test.folder_token'), 0)$$, 'P0002', 'remote_revoked', 'issuing from another file of the folder revokes the old link');

reset role;
update public.lectures set status = 'ended' where id = '56000000-0000-0000-0000-00000000000b';
select is((select count(*) from public.lecture_remotes)::int, 1, 'the folder remote stays while another file is LIVE');
update public.lectures set status = 'ended' where id = '56000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.lecture_remotes)::int, 0, 'the folder remote is released when its last LIVE file ends');

select * from finish();
rollback;
