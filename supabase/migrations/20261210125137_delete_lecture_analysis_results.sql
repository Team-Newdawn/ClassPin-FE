-- Results are derived from a lecture, so remember the deleted run even after clearing its AI cache.
create table public.deleted_lecture_analysis_results (
  lecture_id uuid primary key references public.lectures on delete cascade,
  owner_id uuid not null references auth.users on delete cascade,
  started_at timestamptz
);
alter table public.deleted_lecture_analysis_results enable row level security;
revoke all on public.deleted_lecture_analysis_results from public, anon, authenticated;
grant select, insert, update on public.deleted_lecture_analysis_results to service_role;
create index deleted_lecture_analysis_results_owner_idx on public.deleted_lecture_analysis_results(owner_id);

create view public.current_deleted_analysis_results with (security_invoker = true) as
select d.owner_id, d.lecture_id, m.id as material_id
from public.deleted_lecture_analysis_results d
join public.lectures l on l.id = d.lecture_id and l.started_at is not distinct from d.started_at
left join public.materials m on m.lecture_id = l.id;
revoke all on public.current_deleted_analysis_results from public, anon, authenticated;
grant select on public.current_deleted_analysis_results to service_role;

create function public.delete_lecture_analysis_result(target_lecture uuid, target_owner uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  run_start timestamptz;
begin
  select l.started_at into run_start
  from public.lectures l join public.courses c on c.id = l.course_id
  where l.id = target_lecture and c.owner_id = target_owner
  for update of l;
  if not found then return false; end if;

  insert into public.deleted_lecture_analysis_results(lecture_id, owner_id, started_at)
  values (target_lecture, target_owner, run_start)
  on conflict (lecture_id) do update set owner_id = excluded.owner_id, started_at = excluded.started_at;

  delete from public.material_analyses a using public.materials m
  where m.lecture_id = target_lecture and m.id = a.material_id and a.owner_id = target_owner;
  return true;
end;
$$;
revoke all on function public.delete_lecture_analysis_result(uuid,uuid) from public, anon, authenticated;
grant execute on function public.delete_lecture_analysis_result(uuid,uuid) to service_role;
