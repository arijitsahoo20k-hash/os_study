import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, endOfWeek, isSameMonth, isToday, parseISO,
  addMonths, subMonths, isSameDay,
} from 'date-fns'
import { Plus, ChevronLeft, ChevronRight, X } from 'lucide-react'
import './Calendar.css'

const EVENT_TYPES = ['task', 'exam', 'reminder', 'study', 'other']
const TYPE_COLORS = {
  task: '#b4a7d6', exam: '#f2a7b8', reminder: '#f5c87a', study: '#9dc4b0', other: '#a8c8f0'
}

export default function CalendarPage() {
  const { user } = useAuth()
  const toast = useToast()

  const [events, setEvents]             = useState([])
  const [loading, setLoading]           = useState(true)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay]   = useState(null)
  const [showModal, setShowModal]       = useState(false)
  const [saving, setSaving]             = useState(false)

  const [form, setForm] = useState({
    title: '', description: '', event_type: 'task', event_date: '', event_time: '',
  })

  useEffect(() => { if (user) fetchEvents() }, [user, currentMonth])

  async function fetchEvents() {
    setLoading(true)
    const start = format(startOfMonth(currentMonth), 'yyyy-MM-dd')
    const end   = format(endOfMonth(currentMonth),   'yyyy-MM-dd')
    const { data, error } = await supabase
      .from('calendar_events')
      .select('*')
      .eq('user_id', user.id)
      .gte('event_date', start)
      .lte('event_date', end)
      .order('event_date')
      .order('event_time', { nullsFirst: true })
    // FIX #10: always clear loading even on error
    if (error) { toast(error.message, 'error'); setLoading(false); return }
    setEvents(data)
    setLoading(false)
  }

  function openNewEvent(date) {
    setForm(f => ({ ...f, event_date: format(date, 'yyyy-MM-dd') }))
    setShowModal(true)
  }

  async function createEvent(e) {
    e.preventDefault()
    if (!form.title.trim()) { toast('Enter an event title', 'error'); return }
    setSaving(true)
    const { error } = await supabase.from('calendar_events').insert({
      user_id:     user.id,
      title:       form.title.trim(),
      description: form.description.trim() || null,
      event_type:  form.event_type,
      event_date:  form.event_date,
      event_time:  form.event_time || null,
      color:       TYPE_COLORS[form.event_type],
    })
    if (error) { toast(error.message, 'error') }
    else {
      toast('Event added')
      setShowModal(false)
      setForm({ title: '', description: '', event_type: 'task', event_date: '', event_time: '' })
      fetchEvents()
    }
    setSaving(false)
  }

  async function deleteEvent(id) {
    const { error } = await supabase.from('calendar_events').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setEvents(prev => prev.filter(e => e.id !== id))
    toast('Event deleted')
  }

  const monthStart = startOfMonth(currentMonth)
  const monthEnd   = endOfMonth(currentMonth)
  const gridStart  = startOfWeek(monthStart, { weekStartsOn: 1 })
  const gridEnd    = endOfWeek(monthEnd,     { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })

  function eventsOnDay(day) {
    return events.filter(e => isSameDay(parseISO(e.event_date), day))
  }

  const selectedEvents = selectedDay ? eventsOnDay(selectedDay) : []

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Calendar</h1>
            <p className="page-subtitle">Tasks, exams, reminders, and study sessions in one view</p>
          </div>
          <button className="btn btn-primary" onClick={() => {
            setForm(f => ({ ...f, event_date: format(new Date(), 'yyyy-MM-dd') }))
            setShowModal(true)
          }}>
            <Plus size={15} /> Add event
          </button>
        </div>
      </div>

      {/* Month nav */}
      <div className="cal-nav">
        <button className="btn btn-ghost btn-icon" onClick={() => { setSelectedDay(null); setCurrentMonth(m => subMonths(m, 1)) }}>
          <ChevronLeft size={16} />
        </button>
        <span className="cal-month-label">{format(currentMonth, 'MMMM yyyy')}</span>
        <button className="btn btn-ghost btn-icon" onClick={() => { setSelectedDay(null); setCurrentMonth(m => addMonths(m, 1)) }}>
          <ChevronRight size={16} />
        </button>
      </div>

      {loading ? (
        <div className="loader" style={{ margin: '3rem auto', display: 'block' }} />
      ) : (
        <>
          {/* Day headers */}
          <div className="cal-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
              <div key={d} className="cal-day-header">{d}</div>
            ))}

            {days.map(day => {
              const dayEvents = eventsOnDay(day)
              const outside  = !isSameMonth(day, currentMonth)
              const today    = isToday(day)
              const selected = selectedDay && isSameDay(day, selectedDay)

              return (
                <div
                  key={day.toISOString()}
                  className={`cal-cell ${outside ? 'outside' : ''} ${today ? 'today' : ''} ${selected ? 'selected' : ''}`}
                  onClick={() => setSelectedDay(selected ? null : day)}
                  onDoubleClick={() => openNewEvent(day)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && setSelectedDay(selected ? null : day)}
                  aria-label={format(day, 'MMMM d, yyyy')}
                >
                  <span className="cal-day-num">{format(day, 'd')}</span>
                  <div className="cal-dots">
                    {dayEvents.slice(0, 3).map(ev => (
                      <span key={ev.id} className="cal-dot" style={{ background: ev.color }} title={ev.title} />
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="cal-dot-more">+{dayEvents.length - 3}</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Selected day panel */}
          {selectedDay && (
            <div className="cal-day-panel card">
              <div className="section-header">
                <span className="section-title">{format(selectedDay, 'EEEE, MMMM d')}</span>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => openNewEvent(selectedDay)}>
                    <Plus size={13} /> Add
                  </button>
                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setSelectedDay(null)}>
                    <X size={13} />
                  </button>
                </div>
              </div>
              {selectedEvents.length === 0
                ? <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No events. Double-click a day to add one.</p>
                : selectedEvents.map(ev => (
                    <div key={ev.id} className="cal-event-row">
                      <span className="cal-event-dot" style={{ background: ev.color }} />
                      <div style={{ flex: 1 }}>
                        <p className="cal-event-title">{ev.title}</p>
                        {ev.event_time && <p className="cal-event-time">{ev.event_time.slice(0, 5)}</p>}
                        {ev.description && <p className="cal-event-desc">{ev.description}</p>}
                      </div>
                      <span className="badge badge-muted">{ev.event_type}</span>
                      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => deleteEvent(ev.id)}>
                        <X size={12} />
                      </button>
                    </div>
                  ))
              }
            </div>
          )}
        </>
      )}

      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Add event</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={createEvent}>
              <div className="form-group">
                <label>Title *</label>
                <input required autoFocus placeholder="Event title" value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Type</label>
                  <select value={form.event_type} onChange={e => setForm(f => ({ ...f, event_type: e.target.value }))}>
                    {EVENT_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Date *</label>
                  <input type="date" required value={form.event_date}
                    onChange={e => setForm(f => ({ ...f, event_date: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label>Time (optional)</label>
                <input type="time" value={form.event_time}
                  onChange={e => setForm(f => ({ ...f, event_time: e.target.value }))} />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea placeholder="Additional details…" value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Add event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
