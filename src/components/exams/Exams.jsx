import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { format, differenceInCalendarDays, parseISO, startOfToday, isBefore } from 'date-fns'
import { Plus, X, GraduationCap, CheckSquare, Square } from 'lucide-react'
import './Exams.css'

export default function Exams() {
  const { user } = useAuth()
  const toast = useToast()

  const [exams, setExams]           = useState([])
  const [topics, setTopics]         = useState([])
  const [loading, setLoading]       = useState(true)
  const [showModal, setShowModal]   = useState(false)
  const [saving, setSaving]         = useState(false)
  const [activeExamId, setActiveExamId] = useState(null)  // FIX: track by id, not object ref

  const [form, setForm] = useState({
    title: '', subject: '', exam_date: '', notes: '', syllabusInput: '', color: '#b4a7d6'
  })

  const EXAM_COLORS = ['#b4a7d6', '#9dc4b0', '#f2a7b8', '#f5c87a', '#7fc4d0', '#a8c8f0', '#d4a5c9']

  useEffect(() => { if (user) fetchAll() }, [user])

  async function fetchAll() {
    setLoading(true)
    const [{ data: examData, error: e1 }, { data: topicData, error: e2 }] = await Promise.all([
      supabase.from('exams').select('*').eq('user_id', user.id).order('exam_date', { ascending: true }),
      supabase.from('exam_topics').select('*').eq('user_id', user.id),
    ])
    if (e1 || e2) { toast((e1 || e2).message, 'error'); setLoading(false); return }
    setExams(examData ?? [])
    setTopics(topicData ?? [])
    setLoading(false)
  }

  async function createExam(e) {
    e.preventDefault()
    setSaving(true)
    const syllabusArr = form.syllabusInput.split('\n').map(s => s.trim()).filter(Boolean)

    const { data: exam, error } = await supabase
      .from('exams')
      .insert({
        user_id:   user.id,
        title:     form.title.trim(),
        subject:   form.subject.trim(),
        exam_date: form.exam_date,
        notes:     form.notes.trim() || null,
        syllabus:  syllabusArr,
        color:     form.color,
      })
      .select()
      .single()

    if (error) { toast(error.message, 'error'); setSaving(false); return }

    if (syllabusArr.length > 0) {
      const { error: topicError } = await supabase.from('exam_topics').insert(
        syllabusArr.map(t => ({ exam_id: exam.id, user_id: user.id, topic: t, is_done: false }))
      )
      if (topicError) toast('Exam created but topics failed to save', 'error')
    }

    toast('Exam added')
    setShowModal(false)
    setForm({ title: '', subject: '', exam_date: '', notes: '', syllabusInput: '', color: '#b4a7d6' })
    setSaving(false)
    fetchAll()
  }

  async function toggleTopic(topicId, current) {
    const { error } = await supabase
      .from('exam_topics')
      .update({ is_done: !current })
      .eq('id', topicId)
      .eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setTopics(prev => prev.map(t => t.id === topicId ? { ...t, is_done: !current } : t))
  }

  async function deleteExam(id) {
    const { error } = await supabase.from('exams').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setExams(prev => prev.filter(e => e.id !== id))
    setTopics(prev => prev.filter(t => t.exam_id !== id))
    if (activeExamId === id) setActiveExamId(null)
    toast('Exam deleted')
  }

  function getExamTopics(examId) { return topics.filter(t => t.exam_id === examId) }
  function getProgress(examId) {
    const t = getExamTopics(examId)
    if (!t.length) return null
    return { done: t.filter(t => t.is_done).length, total: t.length }
  }

  const today = startOfToday()
  // FIX #6: use isBefore(date, startOfToday()) — timezone-safe, exam day itself is "upcoming"
  const upcoming = exams.filter(e => !isBefore(parseISO(e.exam_date), today))
  const past     = exams.filter(e => isBefore(parseISO(e.exam_date), today))

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Exam Tracker</h1>
            <p className="page-subtitle">Countdown timers, syllabus checklist, and progress per exam</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={15} /> Add exam
          </button>
        </div>
      </div>

      {loading
        ? <div className="loader" style={{ margin: '3rem auto', display: 'block' }} />
        : (
          <>
            {upcoming.length > 0 && (
              <>
                <p className="notes-group-label">Upcoming</p>
                <div className="exams-grid">
                  {upcoming.map(exam => (
                    <ExamCard
                      key={exam.id}
                      exam={exam}
                      progress={getProgress(exam.id)}
                      onOpen={() => setActiveExamId(id => id === exam.id ? null : exam.id)}
                      onDelete={deleteExam}
                      isOpen={activeExamId === exam.id}
                      topics={getExamTopics(exam.id)}
                      onToggleTopic={toggleTopic}
                    />
                  ))}
                </div>
              </>
            )}
            {past.length > 0 && (
              <>
                <p className="notes-group-label" style={{ marginTop: '1.5rem' }}>Past exams</p>
                <div className="exams-grid">
                  {past.map(exam => (
                    <ExamCard
                      key={exam.id}
                      exam={exam}
                      progress={getProgress(exam.id)}
                      onOpen={() => setActiveExamId(id => id === exam.id ? null : exam.id)}
                      onDelete={deleteExam}
                      isOpen={activeExamId === exam.id}
                      topics={getExamTopics(exam.id)}
                      onToggleTopic={toggleTopic}
                      past
                    />
                  ))}
                </div>
              </>
            )}
            {exams.length === 0 && (
              <div className="empty-state">
                <GraduationCap size={28} />
                <p>No exams added yet.</p>
              </div>
            )}
          </>
        )
      }

      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal modal-lg">
            <div className="modal-header">
              <span className="modal-title">Add exam</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={createExam}>
              <div className="form-row">
                <div className="form-group">
                  <label>Exam name *</label>
                  <input required autoFocus placeholder="e.g. Final Physics Exam" value={form.title}
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Subject *</label>
                  <input required placeholder="e.g. Physics" value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Exam date *</label>
                  <input type="date" required value={form.exam_date}
                    onChange={e => setForm(f => ({ ...f, exam_date: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Color</label>
                  <div className="exam-color-picker">
                    {EXAM_COLORS.map(c => (
                      <button key={c} type="button"
                        className={`color-dot ${form.color === c ? 'selected' : ''}`}
                        style={{ background: c }}
                        onClick={() => setForm(f => ({ ...f, color: c }))}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="form-group">
                <label>Syllabus topics (one per line)</label>
                <textarea
                  placeholder={"Chapter 1: Mechanics\nChapter 2: Waves\nThermodynamics"}
                  value={form.syllabusInput}
                  onChange={e => setForm(f => ({ ...f, syllabusInput: e.target.value }))}
                  style={{ minHeight: 100, fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}
                />
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea placeholder="Exam format, important instructions…" value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Add exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function ExamCard({ exam, progress, onOpen, onDelete, isOpen, topics, onToggleTopic, past }) {
  // FIX #7: differenceInCalendarDays uses calendar days (not hours), timezone-safe
  const days = differenceInCalendarDays(parseISO(exam.exam_date), startOfToday())
  const urgent = !past && days <= 7
  const pct = progress ? Math.round(progress.done / progress.total * 100) : null

  return (
    <div
      className={`exam-card card ${isOpen ? 'exam-open' : ''} ${past ? 'exam-past' : ''}`}
      style={{ '--exam-color': exam.color }}
    >
      <div className="exam-card-header">
        <div className="exam-accent-dot" style={{ background: exam.color }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 className="exam-title">{exam.title}</h3>
          <p className="exam-sub">{exam.subject}</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
          <span className={`badge ${urgent ? 'badge-danger' : past ? 'badge-muted' : 'badge-accent'}`}>
            {past ? 'Past' : days === 0 ? 'Today!' : `${days}d left`}
          </span>
          <span className="exam-date">{format(parseISO(exam.exam_date), 'MMM d, yyyy')}</span>
        </div>
      </div>

      {pct !== null && (
        <div style={{ margin: '0.75rem 0 0.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Progress</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{progress.done}/{progress.total}</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${pct}%`, background: exam.color }} />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
        {topics.length > 0 && (
          <button className="btn btn-ghost btn-sm" onClick={onOpen}>
            {isOpen ? 'Hide topics' : 'Show topics'}
          </button>
        )}
        <button className="btn btn-danger btn-sm btn-icon" onClick={() => onDelete(exam.id)} style={{ marginLeft: 'auto' }}>
          <X size={13} />
        </button>
      </div>

      {isOpen && topics.length > 0 && (
        <div className="exam-topics">
          {topics.map(t => (
            <div key={t.id} className={`exam-topic ${t.is_done ? 'done' : ''}`}
              onClick={() => onToggleTopic(t.id, t.is_done)}>
              <button className="topic-check" aria-label={t.is_done ? 'Mark incomplete' : 'Mark complete'}>
                {t.is_done
                  ? <CheckSquare size={15} style={{ color: exam.color }} />
                  : <Square size={15} style={{ color: 'var(--text-muted)' }} />
                }
              </button>
              <span>{t.topic}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
