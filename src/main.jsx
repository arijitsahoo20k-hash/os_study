import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { registerSW } from 'virtual:pwa-register'

// Register service worker with update prompt
const updateSW = registerSW({
  onNeedRefresh() {
    // Show a non-intrusive update notification
    if (confirm('A new version of StudyOS is available. Update now?')) {
      updateSW(true)
    }
  },
  onOfflineReady() {
    console.log('[StudyOS] Ready to work offline')
  },
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
