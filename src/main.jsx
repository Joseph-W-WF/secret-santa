import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'

// Offline support + automatic updates.
// When a new version is deployed, the new service worker installs in the
// background and this reloads the page once so everyone gets it straight away.
// We also check for updates every hour and whenever the app is reopened.
// A rescue file may have reloaded us to get here: reset its loop guard.
try { sessionStorage.removeItem('ss-rescue') } catch { /* ignore */ }

registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => registration.update().catch(() => {})
    setInterval(check, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check()
    })
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
