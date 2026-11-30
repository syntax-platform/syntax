import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import './styles.css'
import './ui/syntaxPlatform.css'
import { SyntaxErrorBoundary } from './core/ErrorBoundary'
import { initGlobalErrorCapture } from './core/logger'
import { startDiagnostics } from './core/diagnostics'
import { startExtensions } from './extensions/v1'
import { SyntaxAuthProvider } from './core/clerkAuth'
import { AppShell } from './shell/AppShell'
import { AccountModal } from './ui/AccountModal'

// Diagnostics first: the boot journal must record this start before anything else can fail.
const diagnostics = startDiagnostics()
diagnostics.holdReady(startExtensions(diagnostics))
initGlobalErrorCapture()

// Inside the root error boundary: if the shell throws on first render, React discards this subtree
// before committing, so a broken start never reaches ready or stable.
function BootReady() {
  useEffect(() => {
    const frame = requestAnimationFrame(() => diagnostics.markReady())
    return () => cancelAnimationFrame(frame)
  }, [])
  return null
}

function SyntaxRoot() {
  const [localAuthOpen, setLocalAuthOpen] = useState(false)

  function handleCloseLocalAuth() {
    setLocalAuthOpen(false)
    window.dispatchEvent(new CustomEvent('syntax:auth-modal-closed'))
  }

  return (
    <MotionConfig reducedMotion="user">
      <SyntaxErrorBoundary scope="app" onError={diagnostics.markBootFailed}>
        <SyntaxAuthProvider onOpenLocalSignIn={() => setLocalAuthOpen(true)}>
          <AppShell />
          <AccountModal open={localAuthOpen} onClose={handleCloseLocalAuth} />
        </SyntaxAuthProvider>
        <BootReady />
      </SyntaxErrorBoundary>
    </MotionConfig>
  )
}

void diagnostics.decision.then(decision => {
  if (decision.mode === 'recovery') {
    window.__syntaxShowRecovery?.()
    return
  }
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <SyntaxRoot />
    </React.StrictMode>,
  )
})
