-- 강사가 강의 종료를 누르지 않고 떠나도 LIVE가 끝나게 한다. 뒤로 가기, 탭·브라우저 닫기, 노트북 덮기가 모두 같다.
-- 플레이어와 발표 창이 1분마다 신호를 남긴다. 10분 동안 신호가 없거나 LIVE가 12시간을 넘으면 1분마다 도는 pg_cron이 종료한다.
-- 신호는 lectures에 쓰지 않는다. lectures 변경은 참여자 전원에게 Realtime으로 나가서 1분마다 쓰면 메시지 한도를 빨리 쓴다.
create table private.lecture_presence (
  lecture_id uuid primary key references public.lectures(id) on delete cascade,
  seen_at timestamptz not null
);

create or replace function public.ohpin_mark_lecture_presence(target_lecture_id uuid)
returns void
language sql security definer set search_path to ''
as $$
  insert into private.lecture_presence (lecture_id, seen_at)
  select lecture.id, now()
  from public.lectures lecture
  join public.courses course on course.id = lecture.course_id
  where lecture.id = target_lecture_id
    and lecture.status = 'live'
    and course.owner_id = (select auth.uid())
  on conflict (lecture_id) do update set seen_at = excluded.seen_at;
$$;

revoke all on function public.ohpin_mark_lecture_presence(uuid) from public, anon, authenticated;
grant execute on function public.ohpin_mark_lecture_presence(uuid) to authenticated;

-- 마지막 신호는 시작 시각, 강사 창의 1분 신호, 플레이어의 5분 참여자 기록 중 가장 늦은 때다.
-- 참여자 기록 덕분에 이 기능 전에 열어 둔 플레이어 탭도 살아 있는 것으로 본다.
-- ended_at은 마지막 신호(12시간을 넘기면 시작 후 12시간)로 남긴다. 그래야 보고서의 수업 시간이 늘어나지 않는다.
create or replace function private.end_abandoned_lectures()
returns integer
language sql set search_path to ''
as $$
  with live as (
    select lecture.id,
      coalesce(lecture.started_at, lecture.created_at) started,
      greatest(coalesce(lecture.started_at, lecture.created_at), presence.seen_at, audience.recorded_at) last_seen
    from public.lectures lecture
    left join private.lecture_presence presence on presence.lecture_id = lecture.id
    left join public.lecture_audience_records audience on audience.lecture_id = lecture.id
    where lecture.status = 'live'
  ), ended as (
    update public.lectures lecture
    set status = 'ended', ended_at = least(live.last_seen, live.started + interval '12 hours')
    from live
    where lecture.id = live.id
      and (live.last_seen < now() - interval '10 minutes' or live.started < now() - interval '12 hours')
    returning 1
  )
  select count(*)::integer from ended;
$$;

revoke all on function private.end_abandoned_lectures() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('ohpin-end-abandoned-lectures', '* * * * *', 'select private.end_abandoned_lectures()');
-- 실행 기록이 하루 1,440행씩 쌓이므로 7일치만 남긴다.
select cron.schedule('ohpin-cron-history-cleanup', '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
