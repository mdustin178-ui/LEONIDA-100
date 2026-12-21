-- LEONIDA 100% — Supabase schema
-- Run in Supabase SQL Editor. Never put the service-role/secret key in the browser.

create table if not exists public.user_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  location_id text not null,
  found boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, location_id)
);

alter table public.user_progress enable row level security;

drop policy if exists "Users can read their own progress" on public.user_progress;
create policy "Users can read their own progress"
on public.user_progress for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own progress" on public.user_progress;
create policy "Users can insert their own progress"
on public.user_progress for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own progress" on public.user_progress;
create policy "Users can update their own progress"
on public.user_progress for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Realtime can be enabled for user_progress in Supabase Dashboard > Database > Publications.
