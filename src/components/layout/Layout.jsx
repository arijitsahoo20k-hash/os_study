import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import {
  CheckSquare, FileText, AlertTriangle, GraduationCap,
  Calendar, Clock, BookOpen, LogOut, ChevronRight, BarChart2
} from 'lucide-react'
import './Layout.css'

const NAV = [
  { to: '/dashboard',  icon: BarChart2,     label: 'Dashboard'    },
  { to: '/todos',      icon: CheckSquare,   label: 'To-Do List'   },
  { to: '/notes',      icon: FileText,      label: 'Notes'        },
  { to: '/mistakes',   icon: AlertTriangle, label: 'Mistake Log'  },
  { to: '/exams',      icon: GraduationCap, label: 'Exam Tracker' },
  { to: '/calendar',   icon: Calendar,      label: 'Calendar'     },
  { to: '/study',      icon: Clock,         label: 'Study Timer'  },
]

export default function Layout({ children }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const initials = user?.user_metadata?.full_name
    ? user.user_metadata.full_name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : user?.email?.[0]?.toUpperCase() ?? '?'

  return (
    <div className="layout">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <BookOpen size={16} strokeWidth={1.5} />
          </div>
          <span>StudyOS</span>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              `sidebar-link ${isActive ? 'active' : ''}`
            }>
              <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
              <ChevronRight size={13} className="sidebar-arrow" aria-hidden="true" />
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <span className="sidebar-user-name">
                {user?.user_metadata?.full_name || user?.email?.split('@')[0]}
              </span>
              <span className="sidebar-user-email">{user?.email}</span>
            </div>
          </div>
          <button onClick={handleSignOut} className="btn btn-ghost btn-sm btn-icon" title="Sign out">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="layout-main">
        {children}
      </main>
    </div>
  )
}
