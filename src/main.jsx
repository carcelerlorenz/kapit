import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './index.css'
import App from './App.jsx'
import './install.js' // catch Chrome's "can install" event from the start

// The BDRRMC dashboard lives at /dashboard and is loaded only there, so the
// resident app stays small and fast.
const DashboardApp = lazy(() => import('./dashboard/DashboardApp.jsx'))
const isDashboard = window.location.pathname.startsWith('/dashboard')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isDashboard ? (
      <Suspense fallback={null}>
        <DashboardApp />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
)
