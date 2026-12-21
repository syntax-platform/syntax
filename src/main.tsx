import React, { startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import './site/theme/tokens.css'
import { SiteApp } from './site/SiteApp'
import { SiteRootErrorBoundary } from './site/SiteRootErrorBoundary'
import { SyntaxAuthProvider } from './site/clerkAuth'
import { initPartsBootGuard } from './site/slots/registry'

// Read safe mode, quarantine stuck boot marks, and arm global error handlers before any mod loads.
initPartsBootGuard()

const loadMotionFeatures = () => import('./site/motionFeatures').then(mod => mod.default)

function SyntaxRoot() {
  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <SiteRootErrorBoundary>
          <SyntaxAuthProvider>
            <SiteApp />
          </SyntaxAuthProvider>
        </SiteRootErrorBoundary>
      </MotionConfig>
    </LazyMotion>
  )
}

const root = createRoot(document.getElementById('root')!)
startTransition(() => {
  root.render(
    <React.StrictMode>
      <SyntaxRoot />
    </React.StrictMode>,
  )
})
