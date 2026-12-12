-- LRR-040: the remote stores the question it selected so presentation windows can highlight it.
-- Only the validator learns the new key; tables, grants and the remote RPC stay as they are.
create or replace function public.ohpin_valid_presentation_options(options jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select case when options is null or jsonb_typeof(options) <> 'object' then false else
    not exists (select 1 from jsonb_each(options) field where not coalesce(case field.key
      when 'qrPosition' then field.value in ('"top-left"', '"top-center"', '"top-right"', '"bottom-left"', '"bottom-center"', '"bottom-right"')
      when 'qrBasePosition' then field.value in ('"top-left"', '"top-right"', '"bottom-left"', '"bottom-right"')
      when 'qrSize' then jsonb_typeof(field.value) = 'number' and field.value::text ~ '^(6[4-9]|[7-9][0-9]|1[0-5][0-9]|160)$'
      when 'qrEditable' then jsonb_typeof(field.value) = 'boolean'
      when 'questionBubbles' then jsonb_typeof(field.value) = 'boolean'
      when 'focusedQuestionId' then field.value = 'null'::jsonb or (jsonb_typeof(field.value) = 'string'
        and field.value #>> '{}' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
      when 'qrOffset' then field.value = 'null'::jsonb or case when jsonb_typeof(field.value) = 'object' then
        field.value - 'x' - 'y' = '{}'::jsonb and field.value ?& array['x', 'y']
        and jsonb_typeof(field.value->'x') = 'number' and jsonb_typeof(field.value->'y') = 'number'
        and field.value->'x' between '0'::jsonb and '1'::jsonb
        and field.value->'y' between '0'::jsonb and '1'::jsonb else false end
      else false end, false)) end;
$$;
