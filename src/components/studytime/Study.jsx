import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { format, parseISO, startOfWeek, eachDayOfInterval, endOfWeek } from 'date-fns'
import { Play, Square, Plus, X, Clock } from 'lucide-react'
import './Study.css'

const MOODS = [
  { value: 'great', emoji: '🚀', label: 'Great' },
  { value: 'good',  emoji: '👍', label: 'Good'  },
  { value: 'okay',  emoji: '😐', label: 'Okay'  },
  { value: 'poor',  emoji: '😓', label: 'Poor'  },
]

export default function Study() {
  const { user } = useAuth()
  const toast = useToast()

  const [sessions, setSessions]     = useState([])
  const [loading, setLoading]       = useState(true)
  const [showModal, setShowModal]   = useState(false)
  const [saving, setSaving]         = useState(false)

  const [timerRunning, setTimerRunning] = useState(false)
  const [timerElapsed, setTimerElapsed] = useState(0)
  const [timerSubject, setTimerSubject] = useState('')
  const [timerSaving, setTimerSaving]   = useState(false)  // FIX #8: separate saving state for timer
  const timerRef   = useRef(null)
  const startTime  = useRef(null)
  const elapsedRef = useRef(0)  // FIX #8: keep elapsed in ref so stopTimer always has correct value

  const [form, setForm] = useState({
    subject: '', topic: '', duration_mins: '',
    session_date: format(new Date(), 'yyyy-MM-dd'),
    notes: '', mood: 'good',
  })

  useEffect(() => { if (user) fetchSessions() }, [user])

  // FIX: cleanup timer on unmount
  useEffect(() => () => clearInterval(timerRef.current), [])

  async function fetchSessions() {
    setLoading(true)
    const { data, error } = await supabase
      .from('study_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('session_date', { ascending: false })
      .order('created_at', { ascending: false })
    // FIX #9: always setLoading(false) even on error
    if (error) { toast(error.message, 'error'); setLoading(false); return }
    setSessions(data)
    setLoading(false)
  }

  function startTimer() {
    if (!timerSubject.trim()) { toast('Enter a subject to study first', 'error'); return }
    startTime.current = Date.now()
    elapsedRef.current = 0
    setTimerElapsed(0)
    setTimerRunning(true)
    timerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime.current) / 1000)
      elapsedRef.current = elapsed
      setTimerElapsed(elapsed)
    }, 1000)
  }

  // FIX #8: use ref for elapsed so we always get the true value at stop time
  async function stopTimer() {
    clearInterval(timerRef.current)
    timerRef.current = null
    const elapsed = elapsedRef.current
    const mins = Math.max(1, Math.round(elapsed / 60))

    setTimerSaving(true)
    const { error } = await supabase.from('study_sessions').insert({
      user_id:      user.id,
      subject:      timerSubject,
      duration_mins: mins,
      session_date:  format(new Date(), 'yyyy-MM-dd'),
      mood:          'good',
    })
    setTimerSaving(false)
    setTimerRunning(false)
    setTimerElapsed(0)
    elapsedRef.current = 0

    if (error) { toast(error.message, 'error'); return }
    toast(`Session saved: ${mins} min ✓`)
    fetchSessions()
  }

  async function logManual(e) {
    e.preventDefault()
    const mins = parseInt(form.duration_mins, 10)
    if (isNaN(mins) || mins < 1) { toast('Enter a valid duration', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('study_sessions').insert({
      user_id:      user.id,
      subject:      form.subject.trim(),
      topic:        form.topic.trim() || null,
      duration_mins: mins,
      session_date:  form.session_date,
      notes:         form.notes.trim() || null,
      mood:          form.mood,
    })
    if (error) { toast(error.message, 'error') }
    else {
      toast('Session logged')
      setShowModal(false)
      setForm({ subject: '', topic: '', duration_mins: '', session_date: format(new Date(), 'yyyy-MM-dd'), notes: '', mood: 'good' })
      fetchSessions()
    }
    setSaving(false)
  }

  async function deleteSession(id) {
    const { error } = await supabase.from('study_sessions').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setSessions(prev => prev.filter(s => s.id !== id))
    toast('Session removed')
  }

  const weekDays = eachDayOfInterval({
    start: startOfWeek(new Date(), { weekStartsOn: 1 }),
    end:   endOfWeek(new Date(),   { weekStartsOn: 1 }),
  })
  const weekData = weekDays.map(day => {
    const dayStr = format(day, 'yyyy-MM-dd')
    const mins = sessions
      .filter(s => s.session_date === dayStr)
      .reduce((sum, s) => sum + s.duration_mins, 0)
    return { day, label: format(day, 'EEE'), mins }
  })
  const maxMins    = Math.max(...weekData.map(d => d.mins), 60)
  const totalWeek  = weekData.reduce((s, d) => s + d.mins, 0)

  const pad = n => String(n).padStart(2, '0')
  const h = Math.floor(timerElapsed / 3600)
  const m = Math.floor((timerElapsed % 3600) / 60)
  const s = timerElapsed % 60
  const timerDisplay = h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Study Timer</h1>
            <p className="page-subtitle">Log sessions, track hours, and build consistency</p>
          </div>
          <button className="btn btn-ghost" onClick={() => setShowModal(true)}>
            <Plus size={15} /> Log manually
          </button>
        </div>
      </div>

      {/* Live Timer */}
      <div className="card timer-card">
        <div className="timer-display">{timerRunning ? timerDisplay : '00:00'}</div>
        <div className="timer-controls">
          <input
            placeholder="What are you studying?"
            value={timerSubject}
            onChange={e => setTimerSubject(e.target.value)}
            disabled={timerRunning}
            style={{ maxWidth: 260 }}
          />
          {timerRunning
            ? (
              <button className="btn btn-danger" onClick={stopTimer} disabled={timerSaving}>
                {timerSaving ? 'Saving…' : <><Square size={14} /> Stop & save</>}
              </button>
            )
            : (
              <button className="btn btn-primary" onClick={startTimer}>
                <Play size={14} /> Start
              </button>
            )
          }
        </div>
      </div>

      {/* Weekly chart */}
      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <span className="section-title">This week</span>
          <span className="badge badge-accent">
            {Math.round(totalWeek / 60 * 10) / 10}h total
          </span>
        </div>
        <div className="week-chart">
          {weekData.map(({ day, label, mins }) => {
            const isToday = format(new Date(), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
            const pct = maxMins > 0 ? Math.round(mins / maxMins * 100) : 0
            return (
              <div key={label} className={`week-bar ${isToday ? 'today' : ''}`}>
                <span className="week-bar-val">{mins > 0 ? `${mins}m` : ''}</span>
                <div className="week-bar-track">
                  <div className="week-bar-fill" style={{ height: `${pct}%` }} />
                </div>
                <span className="week-bar-label">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Session list */}
      {loading
        ? <div className="loader" style={{ margin: '2rem auto', display: 'block' }} />
        : sessions.length === 0
          ? <div className="empty-state"><Clock size={28} /><p>No sessions logged yet.</p></div>
          : (
            <div className="sessions-list">
              {sessions.map(s => (
                <div key={s.id} className="session-row card">
                  <div className="session-main">
                    <div>
                      <p className="session-subject">{s.subject}{s.topic ? ` — ${s.topic}` : ''}</p>
                      <p className="session-date">{format(parseISO(s.session_date), 'EEE, MMM d, yyyy')}</p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="badge badge-accent">{s.duration_mins}m</span>
                      <span title={MOODS.find(mo => mo.value === s.mood)?.label ?? s.mood}>
                        {MOODS.find(mo => mo.value === s.mood)?.emoji ?? ''}
                      </span>
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => deleteSession(s.id)}>
                        <X size={13} />
                      </button>
                    </div>
                  </div>
                  {s.notes && <p className="session-notes">{s.notes}</p>}
                </div>
              ))}
            </div>
          )
      }

      {/* Manual log modal */}
      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Log study session</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={logManual}>
              <div className="form-row">
                <div className="form-group">
                  <label>Subject *</label>
                  <input required autoFocus placeholder="e.g. Chemistry" value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Topic</label>
                  <input placeholder="e.g. Organic chemistry" value={form.topic}
                    onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Duration (minutes) *</label>
                  <input type="number" required min="1" max="1440" placeholder="60" value={form.duration_mins}
                    onChange={e => setForm(f => ({ ...f, duration_mins: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Date *</label>
                  <input type="date" required value={form.session_date}
                    onChange={e => setForm(f => ({ ...f, session_date: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label>Mood</label>
                <div className="mood-selector">
                  {MOODS.map(mo => (
                    <button key={mo.value} type="button"
                      className={`mood-btn ${form.mood === mo.value ? 'selected' : ''}`}
                      onClick={() => setForm(f => ({ ...f, mood: mo.value }))}>
                      {mo.emoji} {mo.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea placeholder="What did you cover?" value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Log session'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
