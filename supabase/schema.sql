-- TRADER MILON Portal — Supabase schema
-- Run the entire file once in Supabase Dashboard > SQL Editor.
-- All tables are private: no anon/authenticated table access is granted.

create extension if not exists pgcrypto;

create table if not exists public.app_settings (
  setting_key text primary key,
  setting_value text not null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings(setting_key, setting_value) values
  ('fixed_package_bdt', '5000'),
  ('bkash_number', '01943923306'),
  ('whatsapp_number', '01943923306'),
  ('telegram_username', 'MilonVaiOfficial'),
  ('app_name', 'TRADER MILON')
on conflict (setting_key) do nothing;

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  contact_number text not null,
  telegram_username text,
  username text not null unique,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  plan_type text not null check (plan_type in ('fixed_30', 'profit_share')),
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists members_expiry_idx on public.members(expires_at);

create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  contact_number text not null,
  telegram_username text,
  plan_type text not null check (plan_type in ('fixed_30', 'profit_share')),
  permission_proof text,
  sender_number text,
  transaction_id text,
  paid_bdt numeric(14,2),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  member_id uuid references public.members(id) on delete set null,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);
create index if not exists access_requests_status_idx on public.access_requests(status, submitted_at desc);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  payment_type text not null check (payment_type in ('fixed_30', 'profit_share')),
  amount_bdt numeric(14,2) not null check (amount_bdt >= 0),
  reported_profit_bdt numeric(14,2),
  admin_fee_bdt numeric(14,2),
  sender_number text not null,
  transaction_id text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  admin_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);
create index if not exists payments_status_idx on public.payments(status, submitted_at desc);
create index if not exists payments_member_idx on public.payments(member_id, submitted_at desc);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  contact_number text,
  telegram_username text,
  message_text text not null,
  status text not null default 'new' check (status in ('new', 'read', 'closed')),
  ip_hash text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.contact_messages add column if not exists ip_hash text;
create index if not exists contact_messages_status_idx on public.contact_messages(status, created_at desc);

create table if not exists public.mm_states (
  member_id uuid primary key references public.members(id),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.sessions (
  token_hash text primary key,
  role text not null check (role in ('admin', 'member')),
  member_id uuid references public.members(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check ((role = 'admin' and member_id is null) or (role = 'member' and member_id is not null))
);
create index if not exists sessions_expiry_idx on public.sessions(expires_at);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

create table if not exists public.auth_attempts (
  id bigint generated always as identity primary key,
  attempt_key text not null,
  succeeded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists auth_attempts_idx on public.auth_attempts(attempt_key, created_at desc);

-- RLS enabled; no policies are created. Browser clients cannot access records.
-- Only the server-side Cloudflare Worker uses the Supabase service_role key; member password validation uses Supabase Auth.
do $$
declare t text;
begin
  foreach t in array array['app_settings','members','access_requests','payments','contact_messages','mm_states','sessions','audit_logs','auth_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

grant usage, select on all sequences in schema public to service_role;
