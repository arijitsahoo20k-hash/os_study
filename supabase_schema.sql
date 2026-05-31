-- ============================================================
-- StudyOS — Supabase Schema
-- Run this in your Supabase SQL editor to set up the database
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- TODOS
-- ============================================================
create table if not exists public.todos (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  title       text not null,
  description text,
  priority    text check (priority in ('low', 'medium', 'high')) default 'medium',
  status      text check (status in ('pending', 'in_progress', 'done')) default 'pending',
  due_date    date,
  tags        text[] default '{}',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- ============================================================
-- NOTES
-- ============================================================
create table if not exists public.notes (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  title       text not null default 'Untitled Note',
  content     text default '',
  color       text default '#ffffff',
  tags        text[] default '{}',
  is_pinned   boolean default false,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- ============================================================
-- MISTAKES
-- ============================================================
create table if not exists public.mistakes (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  subject     text not null,
  topic       text not null,
  description text not null,
  source      text,         -- e.g. "Mock Test 3", "Chapter 5 exercise"
  severity    text check (severity in ('minor', 'moderate', 'critical')) default 'moderate',
  is_resolved boolean default false,
  resolved_at timestamptz,
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- ============================================================
-- EXAMS
-- ============================================================
create table if not exists public.exams (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid references auth.users(id) on delete cascade not null,
  title         text not null,
  subject       text not null,
  exam_date     date not null,
  syllabus      text[] default '{}',   -- list of topics
  notes         text,
  color         text default '#6366f1',
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Exam topic progress tracking
create table if not exists public.exam_topics (
  id          uuid primary key default uuid_generate_v4(),
  exam_id     uuid references public.exams(id) on delete cascade not null,
  user_id     uuid references auth.users(id) on delete cascade not null,
  topic       text not null,
  is_done     boolean default false,
  updated_at  timestamptz default now()
);

-- ============================================================
-- STUDY SESSIONS
-- ============================================================
create table if not exists public.study_sessions (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid references auth.users(id) on delete cascade not null,
  subject       text not null,
  topic         text,
  duration_mins integer not null check (duration_mins > 0),
  session_date  date not null default current_date,
  notes         text,
  mood          text check (mood in ('great', 'good', 'okay', 'poor')) default 'good',
  created_at    timestamptz default now()
);

-- ============================================================
-- CALENDAR EVENTS
-- ============================================================
create table if not exists public.calendar_events (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references auth.users(id) on delete cascade not null,
  title       text not null,
  description text,
  event_type  text check (event_type in ('task', 'exam', 'reminder', 'study', 'other')) default 'other',
  event_date  date not null,
  event_time  time,
  color       text default '#6366f1',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================
alter table public.todos enable row level security;
alter table public.notes enable row level security;
alter table public.mistakes enable row level security;
alter table public.exams enable row level security;
alter table public.exam_topics enable row level security;
alter table public.study_sessions enable row level security;
alter table public.calendar_events enable row level security;

-- Generic RLS policy: users can only see/edit their own data
create policy "Users own their todos"        on public.todos           for all using (auth.uid() = user_id);
create policy "Users own their notes"        on public.notes           for all using (auth.uid() = user_id);
create policy "Users own their mistakes"     on public.mistakes        for all using (auth.uid() = user_id);
create policy "Users own their exams"        on public.exams           for all using (auth.uid() = user_id);
create policy "Users own their exam_topics"  on public.exam_topics     for all using (auth.uid() = user_id);
create policy "Users own their sessions"     on public.study_sessions  for all using (auth.uid() = user_id);
create policy "Users own their events"       on public.calendar_events for all using (auth.uid() = user_id);

-- ============================================================
-- AUTO-UPDATE updated_at TRIGGER
-- ============================================================
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger on_todos_update        before update on public.todos           for each row execute procedure public.handle_updated_at();
create trigger on_notes_update        before update on public.notes           for each row execute procedure public.handle_updated_at();
create trigger on_mistakes_update     before update on public.mistakes        for each row execute procedure public.handle_updated_at();
create trigger on_exams_update        before update on public.exams           for each row execute procedure public.handle_updated_at();
create trigger on_exam_topics_update  before update on public.exam_topics     for each row execute procedure public.handle_updated_at();
create trigger on_events_update       before update on public.calendar_events for each row execute procedure public.handle_updated_at();
