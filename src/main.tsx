import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { HydrationReady } from '@/components/app/hydration-ready'
import { AuthProvider } from '@/auth/AuthContext'
import { AppLocaleProvider } from '@/i18n/AppLocaleProvider'
import { router } from '@/routes/router'
import './index.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element #root not found')

const app = (
  <StrictMode>
    <HydrationReady />
    <AuthProvider>
      <AppLocaleProvider>
        <RouterProvider router={router} />
      </AppLocaleProvider>
    </AuthProvider>
  </StrictMode>
)

if (rootEl.hasChildNodes()) {
  // A prerendered route may have a lazy module. Keep its HTML visible until
  // the router can hydrate the document instead of its loading fallback.
  if (router.state.initialized) {
    hydrateRoot(rootEl, app)
  } else {
    const unsubscribe = router.subscribe((state) => {
      if (!state.initialized) return
      unsubscribe()
      hydrateRoot(rootEl, app)
    })
  }
} else {
  createRoot(rootEl).render(app)
}
