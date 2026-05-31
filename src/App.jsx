import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './hooks/useAuth'
import { ToastProvider } from './hooks/useToast'
import AuthPage from './components/auth/AuthPage'
import Layout from './components/layout/Layout'
import Dashboard from './components/layout/Dashboard'
import Todos from './components/todo/Todos'
import Notes from './components/notes/Notes'
import Mistakes from './components/mistakes/Mistakes'
import Exams from './components/exams/Exams'
import CalendarPage from './components/calendar/Calendar'
import Study from './components/studytime/Study'
import PWAInstallPrompt from './components/pwa/PWAInstallPrompt'
import OfflineIndicator from './components/pwa/OfflineIndicator'
import './styles/global.css'

function ProtectedLayout({ children }) {
  const { user, loading } = useAuth()
  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="loader" />
    </div>
  )
  if (!user) return <Navigate to="/auth" replace />
  return <Layout>{children}</Layout>
}

function AppRoutes() {
  const { user, loading } = useAuth()

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="loader" />
    </div>
  )

  return (
    <Routes>
      <Route path="/auth"      element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />} />
      <Route path="/"          element={<Navigate to={user ? '/dashboard' : '/auth'} replace />} />
      <Route path="/dashboard" element={<ProtectedLayout><Dashboard /></ProtectedLayout>} />
      <Route path="/todos"     element={<ProtectedLayout><Todos /></ProtectedLayout>} />
      <Route path="/notes"     element={<ProtectedLayout><Notes /></ProtectedLayout>} />
      <Route path="/mistakes"  element={<ProtectedLayout><Mistakes /></ProtectedLayout>} />
      <Route path="/exams"     element={<ProtectedLayout><Exams /></ProtectedLayout>} />
      <Route path="/calendar"  element={<ProtectedLayout><CalendarPage /></ProtectedLayout>} />
      <Route path="/study"     element={<ProtectedLayout><Study /></ProtectedLayout>} />
      <Route path="*"          element={<Navigate to={user ? '/dashboard' : '/auth'} replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <PWAInstallPrompt />
          <OfflineIndicator />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
