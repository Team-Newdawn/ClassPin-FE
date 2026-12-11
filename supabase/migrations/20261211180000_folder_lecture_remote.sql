-- 발표 리모컨을 폴더 단위로 넓힌다(LRR-028). 표와 권한은 그대로 두고 함수 세 개만 바꾼다.
-- lecture_remotes.lecture_id는 리모컨을 발급한 강의다. 폴더에 든 강의면 그 폴더의 리모컨이 된다.

-- 폴더에는 리모컨이 하나만 있다. 같은 폴더의 다른 파일에서 발급한 링크는 새로 발급할 때 끊는다.
create or replace function public.ohpin_issue_lecture_remote(target_lecture_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  token text := gen_random_uuid()::text;
  target_folder uuid;
begin
  select course.folder_id into target_folder
  from public.lectures as lecture
  join public.courses as course on course.id = lecture.course_id
  where lecture.id = target_lecture_id and private.course_owned(lecture.course_id);
  if not found then
    raise exception 'Lecture not found' using errcode = '42501';
  end if;
  delete from public.lecture_remotes as remote
  using public.lectures as lecture, public.courses as course
  where lecture.id = remote.lecture_id and course.id = lecture.course_id
    and course.folder_id = target_folder and remote.lecture_id <> target_lecture_id;
  insert into public.lecture_remotes (lecture_id, token_hash)
  values (target_lecture_id, sha256(convert_to(token, 'UTF8')))
  on conflict (lecture_id) do update
  set token_hash = excluded.token_hash, holder_id = null;
  return token;
end;
$$;

create or replace function public.ohpin_remote_control(
  remote_token text,
  step integer default 0,
  settings jsonb default '{}'::jsonb,
  include_questions boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  hash bytea := sha256(convert_to(remote_token, 'UTF8'));
  anchor uuid;
  target uuid;
  holder uuid;
  version_id uuid;
  slide_count integer;
  question_count integer := 0;
  questions jsonb;
  lecture public.lectures;
begin
  if uid is null or step is null or step not in (-1, 0, 1)
    or settings is null or jsonb_typeof(settings) <> 'object' or include_questions is null then
    raise exception 'Invalid remote request' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_object_keys(settings) as key
    where key not in ('show_question_pins', 'show_question_labels', 'show_presentation_qr', 'presentation_qr_position', 'presentation_options'))
    or (settings ? 'show_question_pins' and jsonb_typeof(settings->'show_question_pins') <> 'boolean')
    or (settings ? 'show_question_labels' and jsonb_typeof(settings->'show_question_labels') <> 'boolean')
    or (settings ? 'show_presentation_qr' and jsonb_typeof(settings->'show_presentation_qr') <> 'boolean')
    or (settings ? 'presentation_options' and not public.ohpin_valid_presentation_options(settings->'presentation_options'))
    or (settings ? 'presentation_qr_position' and (
      jsonb_typeof(settings->'presentation_qr_position') <> 'string'
      or settings->>'presentation_qr_position' not in ('top-left', 'top-right', 'bottom-left', 'bottom-right')
    )) then
    raise exception 'Invalid remote settings' using errcode = '22023';
  end if;

  -- 차지하는 호출에서는 강의 행을 변경하지 않는다. 종료 트리거와 잠금 순서를 유지한다.
  update public.lecture_remotes set holder_id = uid where token_hash = hash and holder_id is null;
  if found then
    step := 0;
    settings := '{}'::jsonb;
  end if;
  select remote.lecture_id, remote.holder_id into anchor, holder
  from public.lecture_remotes as remote where remote.token_hash = hash;
  if not found then raise exception 'remote_revoked' using errcode = 'P0002'; end if;
  if holder <> uid then raise exception 'remote_in_use' using errcode = '42501'; end if;
  -- 폴더에 든 파일의 리모컨은 폴더가 지금 보여 주는 강의를 따라간다. 그 강의가 없거나 다른 폴더의 것이면 발급한 강의를 쓴다.
  target := coalesce((
    select folder.shown_lecture_id
    from public.lectures as issued
    join public.courses as course on course.id = issued.course_id
    join public.session_folders as folder on folder.id = course.folder_id
    join public.lectures as shown on shown.id = folder.shown_lecture_id
    join public.courses as shown_course on shown_course.id = shown.course_id and shown_course.folder_id = folder.id
    where issued.id = anchor
  ), anchor);

  select version.id into version_id
  from public.materials as material
  join public.material_versions as version on version.material_id = material.id
  where material.lecture_id = target
  order by material.created_at, version.version_no desc limit 1;
  select count(*) into slide_count from public.slides where material_version_id = version_id;

  if step <> 0 or settings <> '{}'::jsonb then
    -- 종료와 같은 lecture -> remote 순서로 잠근 뒤 재발급·연결 해제를 다시 확인한다.
    perform 1 from public.lectures where id = target for update;
    select remote.holder_id into holder from public.lecture_remotes as remote
    where remote.lecture_id = anchor and remote.token_hash = hash for update;
    if not found then raise exception 'remote_revoked' using errcode = 'P0002'; end if;
    if holder <> uid then raise exception 'remote_in_use' using errcode = '42501'; end if;
    update public.lectures
    set current_page = case when step <> 0 and slide_count > 0
          then least(greatest(current_page + step, 0), slide_count - 1) else current_page end,
        show_question_pins = coalesce((settings->>'show_question_pins')::boolean, show_question_pins),
        show_question_labels = coalesce((settings->>'show_question_labels')::boolean, show_question_labels),
        show_presentation_qr = coalesce((settings->>'show_presentation_qr')::boolean, show_presentation_qr),
        presentation_qr_position = coalesce(settings->>'presentation_qr_position', presentation_qr_position),
      presentation_options = case when settings ? 'presentation_options' then coalesce(presentation_options, '{}'::jsonb) || (settings->'presentation_options') else presentation_options end
    where id = target and status = 'live';
  end if;

  select * into lecture from public.lectures where id = target;
  if lecture.status = 'live' then
    select count(*) into question_count from public.questions where lecture_id = target;
    if include_questions then
      -- 필요한 질문 본문과 페이지 번호만 반환한다. 노트·작성자 식별자는 읽지 않는다.
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', question.id, 'text', question.raw_text, 'slide_index', slide.page_index
      ) order by question.created_at desc, question.id), '[]'::jsonb) into questions
      from public.questions as question
      left join public.slides as slide on slide.id = question.slide_id
      where question.lecture_id = target;
    end if;
  end if;
  return jsonb_build_object(
    'current_page', lecture.current_page, 'slide_count', slide_count,
    'status', lecture.status, 'title', lecture.title,
    'show_question_pins', lecture.show_question_pins,
    'show_question_labels', lecture.show_question_labels,
    'show_presentation_qr', lecture.show_presentation_qr,
    'presentation_qr_position', lecture.presentation_qr_position,
    'presentation_options', lecture.presentation_options,
    'question_count', question_count, 'questions', questions
  );
end;
$$;

-- 폴더의 리모컨은 그 폴더에 LIVE 강의가 하나도 남지 않을 때 해제한다. 폴더 밖 강의는 전처럼 자기 LIVE가 끝날 때 해제한다.
create or replace function private.release_lecture_remote()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_folder uuid;
begin
  select course.folder_id into target_folder from public.courses as course where course.id = new.course_id;
  if target_folder is null then
    delete from public.lecture_remotes where lecture_id = new.id;
    return null;
  end if;
  -- 같은 폴더의 두 강의가 동시에 끝나도 마지막 종료가 해제하도록 폴더 행으로 줄을 세운다.
  perform 1 from public.session_folders where id = target_folder for no key update;
  if not exists (
    select 1 from public.lectures as lecture
    join public.courses as course on course.id = lecture.course_id
    where course.folder_id = target_folder and lecture.status = 'live'
  ) then
    delete from public.lecture_remotes as remote
    using public.lectures as lecture, public.courses as course
    where lecture.id = remote.lecture_id and course.id = lecture.course_id and course.folder_id = target_folder;
  end if;
  return null;
end;
$$;
