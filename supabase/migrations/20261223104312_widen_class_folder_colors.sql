-- Folder colors grow from 6 to 10: 6 Red, 7 Orange, 8 Yellow, 9 Green. Existing rows (0-5) keep their color.
alter table public.session_folders
  drop constraint session_folders_color_index_check,
  add constraint session_folders_color_index_check check (color_index between 0 and 9);
