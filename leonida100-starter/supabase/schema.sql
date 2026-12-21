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


-- Community-submitted locations.
-- New submissions are instantly visible as "pending" community hints.
-- Only verified entries should be treated as confirmed 100% locations.

create table if not exists public.community_location_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  category text not null check (category in (
    'autos', 'waffen', 'waink-scans', 'tiere',
    'aktivitaeten', 'easter-eggs', 'sammlung', 'besondere-events'
  )),
  region text not null check (char_length(btrim(region)) between 2 and 120),
  location_detail text not null check (char_length(btrim(location_detail)) between 5 and 1200),
  location_type text not null default 'unknown'
    check (location_type in ('exact', 'area', 'unknown')),
  map_x double precision,
  map_y double precision,
  map_radius integer check (map_radius is null or map_radius between 1 and 20000),
  how_to_find text check (how_to_find is null or char_length(how_to_find) <= 2000),
  evidence_url text check (evidence_url is null or char_length(evidence_url) <= 500),
  evidence_note text check (evidence_note is null or char_length(evidence_note) <= 1200),
  display_name text check (display_name is null or char_length(display_name) <= 40),
  submitted_by uuid references auth.users(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  check ((map_x is null and map_y is null) or (map_x is not null and map_y is not null)),
  check (location_type <> 'exact' or (map_x is not null and map_y is not null)),
  check (location_type <> 'area' or (map_x is not null and map_y is not null and map_radius is not null))
);

create index if not exists community_location_submissions_category_created_idx
  on public.community_location_submissions (category, created_at desc);

create index if not exists community_location_submissions_status_idx
  on public.community_location_submissions (status, created_at desc);

alter table public.community_location_submissions enable row level security;

grant select on public.community_location_submissions to anon, authenticated;
grant insert on public.community_location_submissions to authenticated;

drop policy if exists "Community submissions are publicly readable" on public.community_location_submissions;
create policy "Community submissions are publicly readable"
  on public.community_location_submissions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can submit a pending location" on public.community_location_submissions;
drop policy if exists "Signed-in members can submit pending locations" on public.community_location_submissions;
create policy "Signed-in members can submit pending locations"
  on public.community_location_submissions
  for insert
  to authenticated
  with check (
    status = 'pending'
    and submitted_by = (select auth.uid())
  );

alter publication supabase_realtime add table public.community_location_submissions;
