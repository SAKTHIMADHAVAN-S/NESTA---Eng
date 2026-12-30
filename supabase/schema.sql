-- Run this once in your Supabase Dashboard -> SQL Editor

-- 1. User learning profiles (language, track, weak spots)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  lang text not null default '',
  track text not null default '',
  weak jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- 2. Voice diary entries
create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date_label text not null,
  raw text not null check (char_length(raw) <= 5000),
  polished text not null check (char_length(polished) <= 5000),
  demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_diary_entries_user_created
  on public.diary_entries (user_id, created_at desc);

alter table public.diary_entries enable row level security;

create policy "Users can view own diary"
  on public.diary_entries for select
  using (auth.uid() = user_id);

create policy "Users can insert own diary"
  on public.diary_entries for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own diary"
  on public.diary_entries for delete
  using (auth.uid() = user_id);

-- 3. Enable Realtime on profiles & diary_entries
-- (Practice Rooms use Supabase Realtime Presence/Broadcast channels and need no extra table.)
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.diary_entries;
exception when duplicate_object then null;
end $$;

-- 4. Web Push subscriptions (for background daily speaking reminders)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  user_id uuid references auth.users(id) on delete cascade,
  subscription jsonb not null,
  remind_time text not null default '20:00' check (remind_time ~ '^\d{2}:\d{2}$'),
  time_zone text not null default 'UTC' check (char_length(time_zone) <= 100),
  last_sent_date text,
  updated_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);
-- Server routes use SUPABASE_SERVICE_ROLE_KEY to insert/update/send reminders safely.

-- 5. App events (app downloads/installs, logins, feature usage counts)
create table if not exists public.app_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (
    event_type in (
      'app_install',
      'login',
      'logout',
      'live_call',
      'voice_message',
      'text_chat',
      'snap_speak',
      'interview_lab',
      'copilot',
      'reply_helper',
      'roleplay',
      'voice_diary',
      'practice_room'
    )
  ),
  platform text not null default 'web' check (char_length(platform) <= 40),
  created_at timestamptz not null default now()
);

create index if not exists idx_app_events_type_created
  on public.app_events (event_type, created_at desc);

alter table public.app_events enable row level security;

drop policy if exists "Anyone can record allowed app events" on public.app_events;
create policy "Anyone can record allowed app events"
  on public.app_events for insert
  with check (user_id is null or auth.uid() = user_id);
-- No public select policy: view aggregate counts in Supabase SQL Editor or via service_role.

-- 6. User sessions (login time, logout time, duration in seconds)
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_sec integer not null default 0 check (duration_sec >= 0 and duration_sec <= 86400),
  device_type text not null default 'web' check (char_length(device_type) <= 40)
);

create index if not exists idx_user_sessions_user_started
  on public.user_sessions (user_id, started_at desc);

alter table public.user_sessions enable row level security;

drop policy if exists "Users can view own sessions" on public.user_sessions;
create policy "Users can view own sessions"
  on public.user_sessions for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own sessions" on public.user_sessions;
create policy "Users can insert own sessions"
  on public.user_sessions for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own sessions" on public.user_sessions;
create policy "Users can update own sessions"
  on public.user_sessions for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 7. Practice history & interview scores (cross-device learning history)
create table if not exists public.practice_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  feature text not null check (char_length(feature) <= 50),
  prompt_text text check (char_length(prompt_text) <= 1000),
  correction_text text check (char_length(correction_text) <= 1000),
  category text check (char_length(category) <= 50),
  score integer check (score >= 0 and score <= 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_practice_history_user_created
  on public.practice_history (user_id, created_at desc);

alter table public.practice_history enable row level security;

drop policy if exists "Users can view own history" on public.practice_history;
create policy "Users can view own history"
  on public.practice_history for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own history" on public.practice_history;
create policy "Users can insert own history"
  on public.practice_history for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own history" on public.practice_history;
create policy "Users can delete own history"
  on public.practice_history for delete using (auth.uid() = user_id);

-- 8. User streaks (daily goal & streak tracking)
create table if not exists public.user_streaks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  total_minutes integer not null default 0 check (total_minutes >= 0),
  last_practice_date date,
  updated_at timestamptz not null default now()
);

alter table public.user_streaks enable row level security;

drop policy if exists "Users can view own streak" on public.user_streaks;
create policy "Users can view own streak"
  on public.user_streaks for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own streak" on public.user_streaks;
create policy "Users can insert own streak"
  on public.user_streaks for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own streak" on public.user_streaks;
create policy "Users can update own streak"
  on public.user_streaks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 9. User feedback / bug reports (insert-only for users; view in SQL Editor)
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  message text not null check (char_length(message) between 3 and 2000),
  rating integer check (rating >= 1 and rating <= 5),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

drop policy if exists "Anyone can submit feedback" on public.feedback;
create policy "Anyone can submit feedback"
  on public.feedback for insert
  with check (user_id is null or auth.uid() = user_id);

-- 10. Public Realtime app reviews & ratings (shown in Menu -> Rate & Review)
create table if not exists public.app_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null default 'NESTA Learner' check (char_length(display_name) between 1 and 60),
  rating integer not null check (rating >= 1 and rating <= 5),
  comment text not null check (char_length(comment) between 3 and 600),
  created_at timestamptz not null default now()
);

create index if not exists idx_app_reviews_created
  on public.app_reviews (created_at desc);

alter table public.app_reviews enable row level security;

drop policy if exists "Anyone can read reviews" on public.app_reviews;
create policy "Anyone can read reviews"
  on public.app_reviews for select
  using (true);

drop policy if exists "Anyone can post reviews" on public.app_reviews;
create policy "Anyone can post reviews"
  on public.app_reviews for insert
  with check (user_id is null or auth.uid() = user_id);

drop policy if exists "Users can delete own reviews" on public.app_reviews;
create policy "Users can delete own reviews"
  on public.app_reviews for delete
  using (auth.uid() = user_id);

do $$
begin
  alter publication supabase_realtime add table public.app_reviews;
exception when duplicate_object then null;
end $$;

