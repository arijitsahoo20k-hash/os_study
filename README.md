# StudyOS

A production-grade study and exam management app built with React + Supabase.

**Features:** To-Do List · Notes · Mistake Logger · Exam Tracker · Calendar · Study Timer

---

## Tech Stack

| Layer       | Technology                     |
|-------------|--------------------------------|
| Frontend    | React 18 + Vite                |
| Routing     | React Router v6                |
| Backend     | Supabase (Auth + PostgreSQL)   |
| Styling     | Vanilla CSS (design system)    |
| Date utils  | date-fns                       |
| Icons       | lucide-react                   |

---

## Quick Start

### 1. Clone and install

```bash
git clone <your-repo-url>
cd studyos
npm install
```

### 2. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → New project
2. Copy your **Project URL** and **anon/public key** from Settings → API

### 3. Set up the database

In your Supabase project → SQL Editor, paste and run the entire contents of `supabase_schema.sql`. This creates all tables, RLS policies, and triggers.

### 4. Configure environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 5. Run

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173)

---

## Project Structure

```
studyos/
├── src/
│   ├── components/
│   │   ├── auth/          # Sign in / Sign up
│   │   ├── layout/        # Sidebar, Dashboard
│   │   ├── todo/          # To-Do list
│   │   ├── notes/         # Notes (with editor)
│   │   ├── mistakes/      # Mistake logger
│   │   ├── exams/         # Exam tracker
│   │   ├── calendar/      # Calendar view
│   │   └── studytime/     # Study timer & sessions
│   ├── hooks/
│   │   ├── useAuth.jsx    # Auth context
│   │   └── useToast.jsx   # Toast notifications
│   ├── lib/
│   │   └── supabase.js    # Supabase client
│   ├── styles/
│   │   └── global.css     # Design system
│   ├── App.jsx            # Routes
│   └── main.jsx           # Entry point
├── supabase_schema.sql    # Run this in Supabase SQL editor
├── .env.example
└── index.html
```

---

## Database Schema

| Table             | Purpose                                  |
|-------------------|------------------------------------------|
| `todos`           | Tasks with priority, status, due date    |
| `notes`           | Notes with content, color, pin           |
| `mistakes`        | Error log with subject, severity, status |
| `exams`           | Exam records with date and syllabus      |
| `exam_topics`     | Per-topic progress for each exam         |
| `study_sessions`  | Study sessions with duration and mood    |
| `calendar_events` | Calendar events with type and time       |

All tables use Row Level Security — users can only access their own data.

---

## Deployment

### Vercel (recommended)

```bash
npm run build
# Deploy dist/ to Vercel, set environment variables in project settings
```

Or connect your GitHub repo to Vercel and set the env vars in the dashboard.

### Environment variables (production)
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting platform.

---

## Security Notes

- All database queries are authenticated via Supabase JWT
- Row Level Security enforced on every table
- The anon key is safe to expose client-side (Supabase design)
- Never commit `.env.local` — it's in `.gitignore`

---

## Extending

To add a new feature:
1. Add a table in `supabase_schema.sql` with RLS policy
2. Create a component in `src/components/`
3. Add a route in `src/App.jsx`
4. Add a nav link in `src/components/layout/Layout.jsx`
