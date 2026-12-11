-- 폴더 공용 접속 (lecture-roles-and-remote LRR-030~032).
-- 같은 폴더의 자료는 접속 코드 하나를 같이 쓴다. 코드는 그 폴더에서 지금 LIVE인 강의로 이어진다.
alter table public.session_folders
  add column join_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 9));
-- LRR-037: 자료를 바꿔도 이어지는 LIVE의 시작 시각. live_since_run 이 지금 LIVE 강의의 started_at 과 같을 때만 맞는 값이다.
alter table public.session_folders
  add column live_since timestamptz,
  add column live_since_run timestamptz;
alter table public.session_folders
  add constraint session_folders_join_code_key unique (join_code),
  add constraint session_folders_join_code_check check (join_code ~ '^[A-Z0-9]{6,10}$');

-- 접속 코드(폴더 코드 또는 강의 코드)가 지금 이어지는 강의의 접속 코드를 돌려준다.
--   null            : 그런 코드가 없다.
--   {"code": null}  : 코드는 있지만 LIVE인 강의가 없다.
--   {"code": "X"}   : 강의 X로 들어간다. 다른 자료에서 이어 온 LIVE이면 "since"(그 LIVE의 시작 시각)가 붙는다.
-- 강의 코드는 그 강의가 LIVE이면 그대로이고, 아니면 같은 폴더의 LIVE 강의로 이어진다(이미 나눠 준 QR 유지).
-- 폴더에 LIVE 강의가 여럿이면 가장 늦게 시작한 강의다. 강의 내용은 여기서 주지 않는다: 기존 참여자 경로가 준다.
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
  live_start timestamptz;
  since timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select course.folder_id, lecture.status::text, lecture.started_at into target_folder, own_status, live_start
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
  if live_code is null and target_folder is not null then
    select lecture.join_code, lecture.started_at into live_code, live_start
    from public.lectures lecture
    join public.courses course on course.id = lecture.course_id
    where course.folder_id = target_folder and lecture.status = 'live'
    order by lecture.started_at desc nulls last
    limit 1;
  end if;
  if live_code is not null and target_folder is not null then
    select folder.live_since into since
    from public.session_folders folder
    where folder.id = target_folder and folder.live_since_run = live_start;
  end if;
  return jsonb_build_object('code', live_code)
    || case when since is null then '{}'::jsonb else jsonb_build_object('since', since) end;
end;
$$;

revoke all on function public.ohpin_join_target(text) from public, anon, authenticated;
grant execute on function public.ohpin_join_target(text) to authenticated;
