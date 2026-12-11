begin;
select plan(10);

insert into auth.users(id, email, raw_user_meta_data)
values ('16000000-0000-0000-0000-000000000001', 'analysis-owner@example.test', '{}');
insert into public.courses(id, owner_id, title)
values ('46000000-0000-0000-0000-000000000004', '16000000-0000-0000-0000-000000000001', 'Analysis course');
insert into public.lectures(id, course_id, title, join_code, status)
values ('56000000-0000-0000-0000-000000000005', '46000000-0000-0000-0000-000000000004', 'Lecture', 'ANALYS1', 'ended');
insert into public.materials(id, course_id, lecture_id, type, file_name)
select '66000000-0000-0000-0000-000000000006', course_id, id, 'pdf', 'lecture.pdf'
from public.lectures where join_code = 'ANALYS1';
insert into public.material_analyses(material_id, owner_id, fingerprint, status, provider, model, started_at)
select m.id, c.owner_id, 'fixture', 'ready', 'test', 'test', now()
from public.materials m join public.courses c on m.course_id = c.id where c.title = 'Analysis course';
insert into public.instructor_reports(owner_id, lecture_id, material_id, title, file_name, status, document)
select owner_id, m.lecture_id, m.id, 'Saved report', m.file_name, 'ready', '{"text":"saved"}'::jsonb
from public.materials m join public.courses c on m.course_id = c.id where c.title = 'Analysis course';

select is(has_function_privilege('authenticated','public.delete_lecture_analysis_result(uuid,uuid)','execute'), false, 'only server may delete');
select is(has_table_privilege('anon','public.current_deleted_analysis_results','select'), false, 'list is private');
set local role service_role;
select is(public.delete_lecture_analysis_result('56000000-0000-0000-0000-000000000005','16000000-0000-0000-0000-000000000002'), false, 'other owner denied');
select is(public.delete_lecture_analysis_result('56000000-0000-0000-0000-000000000005','16000000-0000-0000-0000-000000000001'), true, 'owner deletes result');
select is(public.delete_lecture_analysis_result('56000000-0000-0000-0000-000000000005','16000000-0000-0000-0000-000000000001'), true, 'retry succeeds');
select is((select count(*) from public.current_deleted_analysis_results where material_id='66000000-0000-0000-0000-000000000006'), 1::bigint, 'deleted run stays deleted');
select is((select count(*) from public.material_analyses where material_id='66000000-0000-0000-0000-000000000006'), 0::bigint, 'analysis cache removed');
select is((select document->>'text' from public.instructor_reports where material_id='66000000-0000-0000-0000-000000000006'), 'saved', 'report still readable');
select is((select file_name from public.materials where id='66000000-0000-0000-0000-000000000006'), 'lecture.pdf', 'source retained');
reset role;
update public.lectures set started_at=now() where join_code='ANALYS1';
select is((select count(*) from public.current_deleted_analysis_results where lecture_id='56000000-0000-0000-0000-000000000005'), 0::bigint, 'new run can have its own result');
select * from finish();
rollback;
