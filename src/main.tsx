import React from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import './site/theme/tokens.css'
import { SiteApp } from './site/SiteApp'
import { SiteRootErrorBoundary } from './site/SiteRootErrorBoundary'
import { initPartsBootGuard } from './site/slots/registry'

// Read safe mode, quarantine stuck boot marks, and arm global error handlers before any mod loads.
initPartsBootGuard()

function SyntaxRoot() {
  return (
    <MotionConfig reducedMotion="user">
      <SiteRootErrorBoundary>
        <SiteApp />
      </SiteRootErrorBoundary>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SyntaxRoot />
  </React.StrictMode>,
)
