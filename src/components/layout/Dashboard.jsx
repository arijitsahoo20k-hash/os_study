import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { format, differenceInDays, isToday, parseISO, subDays } from 'date-fns'
import { CheckSquare, FileText, AlertTriangle, GraduationCap, Clock, TrendingUp } from 'lucide-react'
import './Dashboard.css'

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [upcomingExams, setUpcomingExams] = useState([])
  const [todayTodos, setTodayTodos] = useState([])
  const [recentSessions, setRecentSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const displayName = user?.user_metadata?.full_name?.split(' ')[0] || 'there'
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  useEffect(() => {
    if (!user) return
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const uid = user.id
        const today = format(new Date(), 'yyyy-MM-dd')
        // FIX #13: last 7 days by date range, not last 7 records
        const sevenDaysAgo = format(subDays(new Date(), 6), 'yyyy-MM-dd')

        const [
          { count: todoCount,          error: e1 },
          { count: doneTodos,          error: e2 },
          { count: noteCount,          error: e3 },
          { count: unresolvedMistakes, error: e4 },
          { count: examCount,          error: e5 },
          { data: exams,               error: e6 },
          { data: todos,               error: e7 },
          { data: sessions,            error: e8 },
        ] = await Promise.all([
          supabase.from('todos').select('*', { count: 'exact', head: true }).eq('user_id', uid).neq('status', 'done'),
          supabase.from('todos').select('*', { count: 'exact', head: true }).eq('user_id', uid).eq('status', 'done'),
          supabase.from('notes').select('*', { count: 'exact', head: true }).eq('user_id', uid),
          supabase.from('mistakes').select('*', { count: 'exact', head: true }).eq('user_id', uid).eq('is_resolved', false),
          supabase.from('exams').select('*', { count: 'exact', head: true }).eq('user_id', uid).gte('exam_date', today),
          supabase.from('exams').select('id, title, subject, exam_date').eq('user_id', uid).gte('exam_date', today).order('exam_date', { ascending: true }).limit(4),
          // FIX #2: correct OR syntax — tasks due today OR with no due date
          supabase.from('todos').select('id, title, priority, due_date').eq('user_id', uid).neq('status', 'done').or(`due_date.eq.${today},due_date.is.null`).order('due_date', { ascending: true, nullsFirst: false }).limit(5),
          // FIX #13: filter by actual date range for "7d" label
          supabase.from('study_sessions').select('id, subject, duration_mins, session_date').eq('user_id', uid).gte('session_date', sevenDaysAgo).order('session_date', { ascending: false }),
        ])

        // FIX #1: surface any errors from the batch
        const firstError = [e1, e2, e3, e4, e5, e6, e7, e8].find(Boolean)
        if (firstError) throw firstError

        const totalStudyMins = sessions?.reduce((s, r) => s + r.duration_mins, 0) ?? 0

        setStats({
          pendingTodos:        todoCount          ?? 0,
          doneTodos:           doneTodos          ?? 0,
          noteCount:           noteCount          ?? 0,
          unresolvedMistakes:  unresolvedMistakes ?? 0,
          upcomingExams:       examCount          ?? 0,
          studyHoursWeek:      Math.round(totalStudyMins / 60 * 10) / 10,
        })
        setUpcomingExams(exams    ?? [])
        setTodayTodos(todos       ?? [])
        setRecentSessions(sessions ?? [])
      } catch (err) {
        setError(err.message ?? 'Failed to load dashboard')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user])

  if (loading) return (
    <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <div className="loader" />
    </div>
  )

  if (error) return (
    <div className="page">
      <div style={{ color: 'var(--danger)', background: 'var(--danger-muted)', border: '1px solid rgba(239,68,68,.25)', borderRadius: 'var(--radius-md)', padding: '1rem', fontSize: '0.875rem' }}>
        Failed to load dashboard: {error}
      </div>
    </div>
  )

  return (
    <div className="page">
      <div className="page-header">
        <h1 className="page-title">{greeting}, {displayName} 👋</h1>
        <p className="page-subtitle">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
      </div>

      <div className="dashboard-stats">
        <StatCard icon={<CheckSquare size={18} />} label="Pending tasks"   value={stats.pendingTodos}       color="accent"  />
        <StatCard icon={<FileText size={18} />}    label="Notes"           value={stats.noteCount}          color="blue"    />
        <StatCard icon={<AlertTriangle size={18}/>} label="Open mistakes"  value={stats.unresolvedMistakes} color="warning" />
        <StatCard icon={<GraduationCap size={18}/>} label="Upcoming exams" value={stats.upcomingExams}      color="purple"  />
        <StatCard icon={<Clock size={18} />}        label="Study hrs (7d)" value={stats.studyHoursWeek}     color="success" />
        <StatCard icon={<TrendingUp size={18} />}   label="Tasks done"     value={stats.doneTodos}          color="muted"   />
      </div>

      <div className="dashboard-grid">
        <div className="card">
          <div className="section-header">
            <span className="section-title">Upcoming exams</span>
          </div>
          {upcomingExams.length === 0
            ? <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No exams scheduled.</p>
            : upcomingExams.map(exam => {
                const days = differenceInDays(parseISO(exam.exam_date), new Date())
                return (
                  <div key={exam.id} className="dashboard-exam-row">
                    <div>
                      <p className="dashboard-exam-title">{exam.title}</p>
                      <p className="dashboard-exam-sub">{exam.subject}</p>
                    </div>
                    <span className={`badge ${days <= 7 ? 'badge-danger' : 'badge-accent'}`}>
                      {days === 0 ? 'Today' : `${days}d`}
                    </span>
                  </div>
                )
              })
          }
        </div>

        <div className="card">
          <div className="section-header">
            <span className="section-title">Tasks due today</span>
          </div>
          {todayTodos.length === 0
            ? <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>All clear for today!</p>
            : todayTodos.map(todo => (
                <div key={todo.id} className="dashboard-todo-row">
                  <div className={`priority-dot priority-${todo.priority}`} />
                  <span className="dashboard-todo-title">{todo.title}</span>
                </div>
              ))
          }
        </div>

        <div className="card">
          <div className="section-header">
            <span className="section-title">Study sessions (7d)</span>
          </div>
          {recentSessions.length === 0
            ? <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No sessions logged this week.</p>
            : recentSessions.map(s => (
                <div key={s.id} className="dashboard-session-row">
                  <div>
                    <p className="dashboard-session-sub">{s.subject}</p>
                    <p className="dashboard-session-date">{format(parseISO(s.session_date), 'MMM d')}</p>
                  </div>
                  <span className="badge badge-muted">{s.duration_mins}m</span>
                </div>
              ))
          }
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className={`stat-card stat-card-${color}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}
