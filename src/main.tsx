import React, { startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import './site/core/theme/tokens.css'
import { SiteApp } from './site/SiteApp'
import { SiteRootErrorBoundary } from './site/SiteRootErrorBoundary'
import { SyntaxAuthProvider } from './site/core/auth/clerkAuth'
import { initPartsBootGuard } from './site/slots/registry'
import { openSignInWindow } from './site/account/signInWindowStore'
import { takeEntryLink } from './site/entryLinks'

// Read safe mode, quarantine stuck boot marks, and arm global error handlers before any mod loads.
initPartsBootGuard()

// A link from the site's own pages (Start Course, Sign In) is turned into the app's own address
// before anything reads it.
const entry = takeEntryLink()

// Load the primary font face now, while React builds the first screen. A face
// only starts loading when text first needs it, so without this Home's first
// layout runs in fallback fonts (loading system font files from disk) and is
// laid out a second time when the face arrives. (A <link rel=preload> in
// index.html would start even earlier but holds back the boot screen's first
// paint.) Retries briefly in case the stylesheet with the @font-face rule has
// not been applied yet.
function warmPrimaryFont(attempt = 0): void {
  if (typeof document === 'undefined' || !document.fonts?.load) return
  document.fonts
    .load('400 1em "Plus Jakarta Sans Variable"')
    .then(faces => {
      if (faces.length === 0 && attempt < 40) window.setTimeout(() => warmPrimaryFont(attempt + 1), 25)
    })
    .catch(() => {})
}
warmPrimaryFont()

const loadMotionFeatures = () => import('./site/core/motionFeatures').then(mod => mod.default)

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

// The first render runs as a transition so React builds the tree in short
// slices and yields to the browser between them, instead of one long task
// that blocks input while Home is built. The boot screen in index.html stays
// up until the finished tree commits in one piece, so nothing half-built is
// ever shown.
const root = createRoot(document.getElementById('root')!)
startTransition(() => {
  root.render(
    <React.StrictMode>
      <SyntaxRoot />
    </React.StrictMode>,
  )
})

if (entry?.kind === 'sign-in') openSignInWindow(entry.tab, 'site')
