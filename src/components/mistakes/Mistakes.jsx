import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { format } from 'date-fns'
import { Plus, X, CheckCircle, AlertTriangle, RotateCcw } from 'lucide-react'
import './Mistakes.css'

const SEVERITY = ['minor', 'moderate', 'critical']

export default function Mistakes() {
  const { user } = useAuth()
  const toast = useToast()

  const [mistakes, setMistakes]       = useState([])
  const [loading, setLoading]         = useState(true)
  const [showModal, setShowModal]     = useState(false)
  const [saving, setSaving]           = useState(false)
  const [filterResolved, setFilterResolved] = useState('unresolved')
  const [filterSeverity, setFilterSeverity] = useState('all')

  const [form, setForm] = useState({
    subject: '', topic: '', description: '', source: '', severity: 'moderate'
  })

  useEffect(() => { if (user) fetchMistakes() }, [user])

  async function fetchMistakes() {
    setLoading(true)
    const { data, error } = await supabase
      .from('mistakes')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
    if (error) { toast(error.message, 'error'); setLoading(false); return }
    setMistakes(data)
    setLoading(false)
  }

  async function createMistake(e) {
    e.preventDefault()
    setSaving(true)
    const { error } = await supabase.from('mistakes').insert({
      user_id:     user.id,
      subject:     form.subject.trim(),
      topic:       form.topic.trim(),
      description: form.description.trim(),
      source:      form.source.trim() || null,
      severity:    form.severity,
    })
    if (error) { toast(error.message, 'error') }
    else {
      toast('Mistake logged')
      setShowModal(false)
      setForm({ subject: '', topic: '', description: '', source: '', severity: 'moderate' })
      fetchMistakes()
    }
    setSaving(false)
  }

  async function toggleResolve(id, current) {
    const update = {
      is_resolved: !current,
      resolved_at: !current ? new Date().toISOString() : null,
    }
    const { error } = await supabase.from('mistakes').update(update).eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setMistakes(prev => prev.map(m => m.id === id ? { ...m, ...update } : m))
    toast(!current ? 'Marked as resolved ✓' : 'Reopened')
  }

  async function deleteMistake(id) {
    const { error } = await supabase.from('mistakes').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setMistakes(prev => prev.filter(m => m.id !== id))
    toast('Entry deleted')
  }

  const filtered = mistakes.filter(m => {
    if (filterResolved === 'unresolved' && m.is_resolved)  return false
    if (filterResolved === 'resolved'   && !m.is_resolved) return false
    if (filterSeverity !== 'all' && m.severity !== filterSeverity) return false
    return true
  })

  const stats = {
    total:    mistakes.length,
    resolved: mistakes.filter(m => m.is_resolved).length,
    critical: mistakes.filter(m => m.severity === 'critical' && !m.is_resolved).length,
  }

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Mistake Logger</h1>
            <p className="page-subtitle">Track errors from tests and practice to improve</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={15} /> Log mistake
          </button>
        </div>

        <div className="mistakes-stats">
          <div className="mistakes-stat">
            <span className="mistakes-stat-val">{stats.total}</span>
            <span className="mistakes-stat-label">Total logged</span>
          </div>
          <div className="mistakes-stat">
            <span className="mistakes-stat-val" style={{ color: 'var(--success)' }}>{stats.resolved}</span>
            <span className="mistakes-stat-label">Resolved</span>
          </div>
          <div className="mistakes-stat">
            <span className="mistakes-stat-val" style={{ color: 'var(--danger)' }}>{stats.critical}</span>
            <span className="mistakes-stat-label">Critical open</span>
          </div>
          <div className="mistakes-stat">
            <span className="mistakes-stat-val">
              {stats.total > 0 ? Math.round(stats.resolved / stats.total * 100) : 0}%
            </span>
            <span className="mistakes-stat-label">Resolution rate</span>
          </div>
        </div>

        <div className="todo-filters" style={{ marginTop: '1rem' }}>
          <select value={filterResolved} onChange={e => setFilterResolved(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All</option>
            <option value="unresolved">Unresolved</option>
            <option value="resolved">Resolved</option>
          </select>
          <select value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All severity</option>
            {SEVERITY.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
      </div>

      {loading
        ? <div className="loader" style={{ margin: '3rem auto', display: 'block' }} />
        : filtered.length === 0
          ? (
            <div className="empty-state">
              <AlertTriangle size={28} />
              <p>{mistakes.length === 0 ? 'No mistakes logged yet. Keep studying!' : 'No entries match your filters.'}</p>
            </div>
          )
          : (
            <div className="mistakes-list">
              {filtered.map(m => (
                <MistakeCard key={m.id} mistake={m} onToggle={toggleResolve} onDelete={deleteMistake} />
              ))}
            </div>
          )
      }

      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Log a mistake</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={createMistake}>
              <div className="form-row">
                <div className="form-group">
                  <label>Subject *</label>
                  <input required autoFocus placeholder="e.g. Mathematics" value={form.subject}
                    onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Topic *</label>
                  <input required placeholder="e.g. Integration" value={form.topic}
                    onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label>What went wrong? *</label>
                <textarea
                  required
                  placeholder="Describe the mistake clearly so you can review it later…"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  style={{ minHeight: 100 }}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Source</label>
                  <input placeholder="e.g. Mock Test 3, Chapter 5" value={form.source}
                    onChange={e => setForm(f => ({ ...f, source: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Severity</label>
                  <select value={form.severity} onChange={e => setForm(f => ({ ...f, severity: e.target.value }))}>
                    {SEVERITY.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving…' : 'Log mistake'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function MistakeCard({ mistake, onToggle, onDelete }) {
  const severityBadge = { minor: 'badge-muted', moderate: 'badge-warning', critical: 'badge-danger' }

  return (
    <div className={`card mistake-card ${mistake.is_resolved ? 'resolved' : ''}`}>
      <div className="mistake-header">
        <div className="mistake-tags">
          <span className="badge badge-accent">{mistake.subject}</span>
          <span className="badge badge-muted">{mistake.topic}</span>
          <span className={`badge ${severityBadge[mistake.severity]}`}>{mistake.severity}</span>
          {mistake.is_resolved && <span className="badge badge-success">resolved</span>}
        </div>
        <span className="mistake-date">{format(new Date(mistake.created_at), 'MMM d, yyyy')}</span>
      </div>

      <p className="mistake-desc">{mistake.description}</p>

      {mistake.source && (
        <p className="mistake-source">Source: {mistake.source}</p>
      )}

      <div className="mistake-actions">
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => onToggle(mistake.id, mistake.is_resolved)}
          style={{ color: mistake.is_resolved ? 'var(--text-muted)' : 'var(--success)' }}
        >
          {mistake.is_resolved
            ? <><RotateCcw size={13} /> Reopen</>
            : <><CheckCircle size={13} /> Mark resolved</>
          }
        </button>
        <button className="btn btn-ghost btn-sm btn-icon" onClick={() => onDelete(mistake.id)}>
          <X size={13} />
        </button>
      </div>
    </div>
  )
}
