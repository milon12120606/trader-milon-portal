-- Run this only if you already created the earlier TRADER MILON schema
-- which contains public.members.password_hash. Back up first.
alter table public.members add column if not exists auth_user_id uuid;
create unique index if not exists members_auth_user_id_uidx on public.members(auth_user_id) where auth_user_id is not null;
alter table public.members alter column password_hash drop not null;
