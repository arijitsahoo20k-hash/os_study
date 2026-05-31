import { useEffect, useState } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { format, parseISO, startOfToday, isBefore, isToday } from 'date-fns'
import { Plus, Trash2, X, Check, Filter } from 'lucide-react'
import './Todos.css'

const PRIORITY_OPTS = ['low', 'medium', 'high']
const STATUS_OPTS   = ['pending', 'in_progress', 'done']

export default function Todos() {
  const { user } = useAuth()
  const toast = useToast()

  const [todos, setTodos]               = useState([])
  const [loading, setLoading]           = useState(true)
  const [showModal, setShowModal]       = useState(false)
  const [saving, setSaving]             = useState(false)
  const [filterStatus, setFilterStatus]     = useState('all')
  const [filterPriority, setFilterPriority] = useState('all')

  const [form, setForm] = useState({
    title: '', description: '', priority: 'medium', status: 'pending', due_date: '', tags: ''
  })

  useEffect(() => { if (user) fetchTodos() }, [user])

  async function fetchTodos() {
    setLoading(true)
    const { data, error } = await supabase
      .from('todos')
      .select('*')
      .eq('user_id', user.id)
      .order('due_date', { ascending: true, nullsFirst: false })
    if (error) { toast(error.message, 'error'); setLoading(false); return }
    setTodos(data)
    setLoading(false)
  }

  async function createTodo(e) {
    e.preventDefault()
    setSaving(true)
    const payload = {
      user_id:     user.id,
      title:       form.title.trim(),
      description: form.description.trim() || null,
      priority:    form.priority,
      status:      form.status,
      due_date:    form.due_date || null,
      tags:        form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
    }
    const { error } = await supabase.from('todos').insert(payload)
    if (error) { toast(error.message, 'error') }
    else {
      toast('Task created')
      setShowModal(false)
      setForm({ title: '', description: '', priority: 'medium', status: 'pending', due_date: '', tags: '' })
      fetchTodos()
    }
    setSaving(false)
  }

  async function updateStatus(id, status) {
    const { error } = await supabase.from('todos').update({ status }).eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setTodos(prev => prev.map(t => t.id === id ? { ...t, status } : t))
    if (status === 'done') toast('Task completed 🎉')
  }

  async function deleteTodo(id) {
    const { error } = await supabase.from('todos').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    toast('Task deleted')
    setTodos(prev => prev.filter(t => t.id !== id))
  }

  const filtered = todos.filter(t => {
    if (filterStatus   !== 'all' && t.status   !== filterStatus)   return false
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false
    return true
  })

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">To-Do List</h1>
            <p className="page-subtitle">Track tasks with priority, deadlines, and progress</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={15} /> New task
          </button>
        </div>

        <div className="todo-filters">
          <Filter size={13} style={{ color: 'var(--text-muted)' }} />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All status</option>
            {STATUS_OPTS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <select value={filterPriority} onChange={e => setFilterPriority(e.target.value)} style={{ width: 'auto' }}>
            <option value="all">All priority</option>
            {PRIORITY_OPTS.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>

      {loading
        ? <div className="loader" style={{ margin: '3rem auto', display: 'block' }} />
        : filtered.length === 0
          ? (
            <div className="empty-state">
              <Check size={32} />
              <p>{todos.length === 0 ? 'No tasks yet. Add your first one!' : 'No tasks match your filters.'}</p>
            </div>
          )
          : (
            <div className="todo-list">
              {filtered.map(todo => (
                <TodoRow key={todo.id} todo={todo} onStatusChange={updateStatus} onDelete={deleteTodo} />
              ))}
            </div>
          )
      }

      {showModal && (
        <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">New task</span>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowModal(false)}><X size={15} /></button>
            </div>
            <form onSubmit={createTodo}>
              <div className="form-group">
                <label>Title *</label>
                <input required autoFocus placeholder="What needs to be done?" value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea placeholder="Add more details…" value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Priority</label>
                  <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
                    {PRIORITY_OPTS.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                    {STATUS_OPTS.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Due date</label>
                  <input type="date" value={form.due_date}
                    onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
                </div>
                <div className="form-group">
                  <label>Tags (comma-separated)</label>
                  <input placeholder="math, homework" value={form.tags}
                    onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
                </div>
              </div>
              <div className="form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <><span className="loader" style={{ width: 13, height: 13 }} /> Saving…</> : 'Create task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function TodoRow({ todo, onStatusChange, onDelete }) {
  const isDone = todo.status === 'done'
  // FIX #12: use startOfToday() for timezone-safe overdue check
  const isOverdue = todo.due_date && !isDone
    && isBefore(parseISO(todo.due_date), startOfToday())

  return (
    <div className={`todo-row card ${isDone ? 'todo-done' : ''} ${isOverdue ? 'todo-overdue' : ''}`}>
      <button
        className={`todo-check ${isDone ? 'checked' : ''}`}
        onClick={() => onStatusChange(todo.id, isDone ? 'pending' : 'done')}
        aria-label={isDone ? 'Mark as pending' : 'Mark as done'}
      >
        {isDone && <Check size={11} />}
      </button>

      <div className="todo-content">
        <div className="todo-main">
          <span className="todo-title">{todo.title}</span>
          <div className="todo-meta">
            <span className={`priority-dot priority-${todo.priority}`} />
            <span className="badge badge-muted">{todo.status.replace('_', ' ')}</span>
            {todo.due_date && (
              <span className={`todo-date ${isOverdue ? 'overdue' : ''}`}>
                {isToday(parseISO(todo.due_date)) ? 'Today' : format(parseISO(todo.due_date), 'MMM d')}
              </span>
            )}
            {todo.tags?.map(tag => (
              <span key={tag} className="badge badge-muted">{tag}</span>
            ))}
          </div>
        </div>
        {todo.description && <p className="todo-desc">{todo.description}</p>}
      </div>

      {!isDone && (
        <select value={todo.status} onChange={e => onStatusChange(todo.id, e.target.value)}
          className="todo-status-select" style={{ width: 'auto' }}>
          <option value="pending">Pending</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
      )}

      <button className="btn btn-ghost btn-icon btn-sm" onClick={() => onDelete(todo.id)} aria-label="Delete task">
        <Trash2 size={13} />
      </button>
    </div>
  )
}
