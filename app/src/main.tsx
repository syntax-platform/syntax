import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './styles.css'
import './ui/syntaxPlatform.css'
import { SyntaxErrorBoundary } from './core/ErrorBoundary'
import { initGlobalErrorCapture } from './core/logger'
import { startDiagnostics } from './core/diagnostics'
import { SyntaxAuthProvider } from './core/clerkAuth'
import { AppShell } from './shell/AppShell'
import { AccountModal } from './ui/AccountModal'

// Diagnostics first: the boot journal must record this start before anything else can fail.
const diagnostics = startDiagnostics()
initGlobalErrorCapture()

function SyntaxRoot() {
  const [localAuthOpen, setLocalAuthOpen] = useState(false)

  // Ready once the shell has painted. The V1 runtime will also wait for activations to settle.
  useEffect(() => {
    requestAnimationFrame(() => diagnostics.markReady())
  }, [])

  function handleCloseLocalAuth() {
    setLocalAuthOpen(false)
    window.dispatchEvent(new CustomEvent('syntax:auth-modal-closed'))
  }

  return (
    <MotionConfig reducedMotion="user">
      <SyntaxErrorBoundary scope="app">
        <SyntaxAuthProvider onOpenLocalSignIn={() => setLocalAuthOpen(true)}>
          <AppShell />
          <AccountModal open={localAuthOpen} onClose={handleCloseLocalAuth} />
        </SyntaxAuthProvider>
      </SyntaxErrorBoundary>
    </MotionConfig>
  )
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SyntaxRoot />
  </React.StrictMode>,
)
