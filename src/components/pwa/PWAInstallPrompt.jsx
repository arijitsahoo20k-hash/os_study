import { useState, useEffect } from 'react'
import { Download, X, Smartphone } from 'lucide-react'
import './PWAInstallPrompt.css'

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [isInstalled, setIsInstalled] = useState(false)

  useEffect(() => {
    // Check if already installed (standalone mode)
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    if (isStandalone) { setIsInstalled(true); return }

    // Check if already dismissed in this session
    const wasDismissed = sessionStorage.getItem('pwa-prompt-dismissed')
    if (wasDismissed) return

    // Detect iOS (Safari doesn't fire beforeinstallprompt)
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream
    setIsIOS(ios)

    if (ios) {
      // Show iOS instructions after a short delay
      const timer = setTimeout(() => setShowPrompt(true), 3500)
      return () => clearTimeout(timer)
    }

    // Listen for Chrome/Edge install event
    const handler = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setTimeout(() => setShowPrompt(true), 3500)
    }
    window.addEventListener('beforeinstallprompt', handler)

    // Listen for successful install
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true)
      setShowPrompt(false)
    })

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    if (outcome === 'accepted') {
      setShowPrompt(false)
      setIsInstalled(true)
    }
    setDeferredPrompt(null)
  }

  const handleDismiss = () => {
    setShowPrompt(false)
    setDismissed(true)
    sessionStorage.setItem('pwa-prompt-dismissed', '1')
  }

  if (isInstalled || !showPrompt || dismissed) return null

  return (
    <div className="pwa-prompt" role="dialog" aria-label="Install StudyOS app">
      <div className="pwa-prompt-icon">
        <Smartphone size={18} strokeWidth={1.75} />
      </div>

      <div className="pwa-prompt-content">
        <p className="pwa-prompt-title">Install StudyOS</p>
        {isIOS ? (
          <p className="pwa-prompt-body">
            Tap <strong>Share</strong> then <strong>Add to Home Screen</strong> for the best experience.
          </p>
        ) : (
          <p className="pwa-prompt-body">
            Add to your home screen for quick access, offline support &amp; a native feel.
          </p>
        )}
      </div>

      <div className="pwa-prompt-actions">
        {!isIOS && (
          <button className="btn btn-primary btn-sm pwa-install-btn" onClick={handleInstall}>
            <Download size={13} />
            Install
          </button>
        )}
        <button className="btn btn-ghost btn-sm btn-icon" onClick={handleDismiss} aria-label="Dismiss">
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
