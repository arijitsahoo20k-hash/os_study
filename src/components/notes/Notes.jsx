import { useEffect, useState, useRef, useCallback } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../hooks/useToast'
import { format } from 'date-fns'
import { Plus, Pin, Trash2, X, Search } from 'lucide-react'
import './Notes.css'

const NOTE_COLORS = [
  '#111118', '#1a1a2e', '#16213e', '#1b1b2f',
  '#1a1a1a', '#0d1117', '#141820', '#161b22',
]

export default function Notes() {
  const { user } = useAuth()
  const toast = useToast()

  const [notes, setNotes]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [activeNote, setActiveNote] = useState(null)
  const [isNew, setIsNew]           = useState(false)
  const [search, setSearch]         = useState('')
  const [saving, setSaving]         = useState(false)
  const [closingNew, setClosingNew] = useState(false)  // FIX #4: loading state for saveNewNote
  const saveTimer = useRef(null)

  const fetchNotes = useCallback(async () => {
    setLoading(true)  // FIX #5: always set loading before fetch
    const { data, error } = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', user.id)
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false })
    if (error) { toast(error.message, 'error'); setLoading(false); return }
    setNotes(data)
    setLoading(false)
  }, [user, toast])

  useEffect(() => { if (user) fetchNotes() }, [user, fetchNotes])

  // Cleanup debounce timer on unmount
  useEffect(() => () => clearTimeout(saveTimer.current), [])

  function openNew() {
    setActiveNote({ id: null, title: '', content: '', color: NOTE_COLORS[0], tags: [], is_pinned: false })
    setIsNew(true)
  }

  function openNote(note) {
    setActiveNote({ ...note })
    setIsNew(false)
  }

  function handleNoteChange(field, value) {
    // FIX #3: use functional update + pass updated object directly to avoid stale closure
    setActiveNote(prev => {
      const updated = { ...prev, [field]: value }
      if (!isNew) {
        clearTimeout(saveTimer.current)
        saveTimer.current = setTimeout(() => autoSave(updated), 800)
      }
      return updated
    })
  }

  async function autoSave(note) {
    if (!note.id) return
    setSaving(true)
    const { error } = await supabase
      .from('notes')
      .update({
        title:      note.title,
        content:    note.content,
        color:      note.color,
        is_pinned:  note.is_pinned,
        updated_at: new Date().toISOString(),
      })
      .eq('id', note.id)
      .eq('user_id', user.id)
    if (!error) {
      setNotes(prev => prev.map(n => n.id === note.id ? { ...n, ...note } : n))
    } else {
      toast('Auto-save failed', 'error')
    }
    setSaving(false)
  }

  // FIX #4: proper async handling with loading state
  async function saveNewNote() {
    if (!activeNote.title.trim() && !activeNote.content.trim()) {
      setActiveNote(null)
      setIsNew(false)
      return
    }
    setClosingNew(true)
    const { data, error } = await supabase
      .from('notes')
      .insert({
        user_id:   user.id,
        title:     activeNote.title.trim() || 'Untitled',
        content:   activeNote.content,
        color:     activeNote.color,
        is_pinned: activeNote.is_pinned,
      })
      .select()
      .single()
    if (error) {
      toast(error.message, 'error')
      setClosingNew(false)
      return
    }
    setNotes(prev => [data, ...prev])
    setActiveNote(null)
    setIsNew(false)
    setClosingNew(false)
    toast('Note saved')
  }

  async function togglePin(id, val) {
    const { error } = await supabase.from('notes').update({ is_pinned: val }).eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setNotes(prev => prev.map(n => n.id === id ? { ...n, is_pinned: val } : n))
    if (activeNote?.id === id) setActiveNote(a => ({ ...a, is_pinned: val }))
  }

  async function deleteNote(id) {
    const { error } = await supabase.from('notes').delete().eq('id', id).eq('user_id', user.id)
    if (error) { toast(error.message, 'error'); return }
    setNotes(prev => prev.filter(n => n.id !== id))
    if (activeNote?.id === id) { setActiveNote(null); setIsNew(false) }
    toast('Note deleted')
  }

  const filtered = notes.filter(n =>
    !search ||
    n.title.toLowerCase().includes(search.toLowerCase()) ||
    n.content.toLowerCase().includes(search.toLowerCase())
  )

  const pinned   = filtered.filter(n => n.is_pinned)
  const unpinned = filtered.filter(n => !n.is_pinned)

  if (activeNote !== null) {
    return (
      <div className="notes-editor">
        <div className="notes-editor-bar">
          <button
            className="btn btn-ghost btn-sm"
            disabled={closingNew}
            onClick={() => {
              if (isNew) saveNewNote()
              else { clearTimeout(saveTimer.current); setActiveNote(null) }
            }}
          >
            <X size={14} />
            {isNew ? (closingNew ? 'Saving…' : 'Save & close') : 'Close'}
          </button>
          <span className="notes-saving">{saving ? 'Saving…' : (!isNew ? 'Saved' : '')}</span>
          <div style={{ display: 'flex', gap: '0.35rem', marginLeft: 'auto' }}>
            <button
              className={`btn btn-ghost btn-icon btn-sm ${activeNote.is_pinned ? 'active-pin' : ''}`}
              onClick={() => { if (!isNew && activeNote.id) togglePin(activeNote.id, !activeNote.is_pinned) }}
              title="Pin note"
            >
              <Pin size={14} />
            </button>
            {!isNew && (
              <button className="btn btn-danger btn-icon btn-sm" onClick={() => deleteNote(activeNote.id)}>
                <Trash2 size={14} />
              </button>
            )}
          </div>

          <div className="notes-colors">
            {NOTE_COLORS.map(c => (
              <button
                key={c}
                className={`color-dot ${activeNote.color === c ? 'selected' : ''}`}
                style={{ background: c, border: c === '#111118' ? '1.5px solid rgba(255,255,255,0.2)' : 'none' }}
                onClick={() => handleNoteChange('color', c)}
                aria-label={`Note color ${c}`}
              />
            ))}
          </div>
        </div>

        <div className="notes-editor-content" style={{ background: activeNote.color }}>
          <input
            className="notes-title-input"
            placeholder="Title"
            value={activeNote.title}
            onChange={e => handleNoteChange('title', e.target.value)}
            autoFocus={isNew}
          />
          <textarea
            className="notes-body-input"
            placeholder="Start writing…"
            value={activeNote.content}
            onChange={e => handleNoteChange('content', e.target.value)}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <h1 className="page-title">Notes</h1>
            <p className="page-subtitle">Capture thoughts, summaries, and study material</p>
          </div>
          <button className="btn btn-primary" onClick={openNew}>
            <Plus size={15} /> New note
          </button>
        </div>
        <div style={{ position: 'relative', maxWidth: 300, marginTop: '1rem' }}>
          <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            placeholder="Search notes…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ paddingLeft: '2.25rem' }}
          />
        </div>
      </div>

      {loading ? <div className="loader" style={{ margin: '3rem auto', display: 'block' }} /> : (
        <>
          {pinned.length > 0 && (
            <>
              <p className="notes-group-label">Pinned</p>
              <div className="notes-grid">
                {pinned.map(n => <NoteCard key={n.id} note={n} onOpen={openNote} onDelete={deleteNote} onPin={togglePin} />)}
              </div>
            </>
          )}
          {unpinned.length > 0 && (
            <>
              {pinned.length > 0 && <p className="notes-group-label">Other</p>}
              <div className="notes-grid">
                {unpinned.map(n => <NoteCard key={n.id} note={n} onOpen={openNote} onDelete={deleteNote} onPin={togglePin} />)}
              </div>
            </>
          )}
          {filtered.length === 0 && (
            <div className="empty-state">
              <p>{notes.length === 0 ? 'No notes yet. Create your first one!' : 'No notes match your search.'}</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function NoteCard({ note, onOpen, onDelete, onPin }) {
  return (
    <div
      className="note-card card card-interactive"
      style={{ background: note.color }}
      onClick={() => onOpen(note)}
    >
      <div className="note-card-header">
        <h3 className="note-card-title">{note.title || 'Untitled'}</h3>
        <div className="note-card-actions" onClick={e => e.stopPropagation()}>
          <button
            className={`btn btn-ghost btn-icon btn-sm ${note.is_pinned ? 'active-pin' : ''}`}
            onClick={() => onPin(note.id, !note.is_pinned)}
            title={note.is_pinned ? 'Unpin' : 'Pin'}
          >
            <Pin size={13} />
          </button>
          <button
            className="btn btn-ghost btn-icon btn-sm"
            onClick={() => onDelete(note.id)}
            title="Delete"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
      {note.content && (
        <p className="note-card-preview">
          {note.content.slice(0, 120)}{note.content.length > 120 ? '…' : ''}
        </p>
      )}
      <p className="note-card-date">{format(new Date(note.updated_at), 'MMM d, yyyy')}</p>
    </div>
  )
}
