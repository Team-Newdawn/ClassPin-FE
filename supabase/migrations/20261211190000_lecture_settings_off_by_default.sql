-- The REST material creation RPC omits the two reaction flags. Older FE-only
-- databases also omit these BE-owned columns. Keep stored choices as they are.
alter table public.lectures
  add column if not exists allow_question_reactions boolean not null default false,
  add column if not exists allow_emoji_reactions boolean not null default false;

alter table public.lectures
  alter column show_question_pins set default false,
  alter column show_presentation_qr set default false,
  alter column allow_question_reactions set default false,
  alter column allow_emoji_reactions set default false;
