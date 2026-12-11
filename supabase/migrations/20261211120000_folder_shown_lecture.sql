-- 폴더가 지금 보여 주는 강의 (lecture-roles-and-remote LRR-033~034, 037~038).
-- 강의 상태는 자료마다 따로다. 폴더는 "지금 어느 자료를 보여 주는지"만 같이 쓴다.
-- 진행 화면(/admin/session)·발표 화면·청중 화면이 이 값을 따라간다.
-- live_since, live_since_run 은 자료를 바꿔도 LIVE 시간을 잇던 예전 방식의 열이다. 쓰는 곳이 없어 없앤다.
alter table public.session_folders
  drop column live_since,
  drop column live_since_run,
  add column shown_lecture_id uuid references public.lectures(id) on delete set null;

-- 접속 코드(폴더 코드 또는 강의 코드)로 지금 들어갈 강의를 돌려준다.
--   null                           : 그런 코드가 없다.
--   {"code": "X", "lecture": id}   : 폴더가 보여 주는 강의 X가 LIVE다. X로 들어간다.
--   {"code": null, "lecture": id}  : 폴더가 보여 주는 강의가 아직 LIVE가 아니다. 그 강의를 기다린다.
--   {"code": "X"} / {"code": null} : 폴더가 보여 주는 강의를 정한 적이 없다(또는 미분류 자료다). 예전 규칙을 쓴다:
--                                    강의 코드는 그 강의가 LIVE이면 그대로, 아니면 같은 폴더에서 가장 늦게 시작한 LIVE 강의.
-- 보여 주는 강의가 그 폴더의 자료가 아니면(다른 폴더로 옮긴 자료) 무시한다.
-- "lecture"는 강의 토픽(lecture-reactions:{id})을 듣는 데만 쓴다. 강의 내용은 여기서 주지 않는다: 기존 참여자 경로가 준다.
create or replace function public.ohpin_join_target(entry_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_folder uuid;
  own_status text;
  live_code text;
  shown_id uuid;
  shown_code text;
  shown_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select course.folder_id, lecture.status::text into target_folder, own_status
  from public.lectures lecture
  join public.courses course on course.id = lecture.course_id
  where lecture.join_code = upper(entry_code);
  if found then
    if own_status = 'live' then
      live_code := upper(entry_code);
    end if;
  else
    select folder.id into target_folder
    from public.session_folders folder
    where folder.join_code = upper(entry_code);
    if not found then
      return null;
    end if;
  end if;
  if target_folder is not null then
    select lecture.id, lecture.join_code, lecture.status::text into shown_id, shown_code, shown_status
    from public.session_folders folder
    join public.lectures lecture on lecture.id = folder.shown_lecture_id
    join public.courses course on course.id = lecture.course_id and course.folder_id = folder.id
    where folder.id = target_folder;
    if found then
      return jsonb_build_object('code', case when shown_status = 'live' then shown_code end, 'lecture', shown_id);
    end if;
    if live_code is null then
      select lecture.join_code into live_code
      from public.lectures lecture
      join public.courses course on course.id = lecture.course_id
      where course.folder_id = target_folder and lecture.status = 'live'
      order by lecture.started_at desc nulls last
      limit 1;
    end if;
  end if;
  return jsonb_build_object('code', live_code);
end;
$$;

revoke all on function public.ohpin_join_target(text) from public, anon, authenticated;
grant execute on function public.ohpin_join_target(text) to authenticated;
