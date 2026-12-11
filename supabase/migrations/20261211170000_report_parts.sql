-- Keep the instructor's section choices when a failed report is retried.
alter table public.instructor_reports
  add column parts text[] not null default array['overview','flow','slides','questions']
    check (cardinality(parts) between 1 and 4
           and array_position(parts, null) is null
           and parts <@ array['overview','flow','slides','questions']);
