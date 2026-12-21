// First: anything below may read what is saved on this device.
import './site/core/storage/endOldDemo'
import React, { startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import './site/core/theme/tokens.css'
import { SiteApp, startPageFile } from './site/SiteApp'
import { migrateLegacyHashUrl } from './site/frame/legacyHash'
import { SiteRootErrorBoundary } from './site/SiteRootErrorBoundary'
import { SyntaxAuthProvider } from './site/core/auth/clerkAuth'
import { initPartsBootGuard } from './site/slots/registry'
import { handleChannelStartupRedirect } from './site/core/channel'
import { logWarn } from './site/core/log'
import { settle } from './site/core/arrival'

// Migrate legacy #/... URLs to clean History API paths before channel redirect and routing start.
migrateLegacyHashUrl()

// If the learner opted into Beta on app.syntax1.one, redirect before mounting the app.
// If ?channel=stable is present, clear the Beta preference and strip the query param.
const startupRedirect = handleChannelStartupRedirect()

// Read safe mode, quarantine stuck boot marks, and arm global error handlers before any mod loads.
initPartsBootGuard()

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

// Retried once, then logged: an uncaught failure here left every animated element at its start.
const loadMotionFeatures = () =>
  import('./site/core/motionFeatures')
    .catch(() => import('./site/core/motionFeatures'))
    .then(
      mod => mod.default,
      (error: unknown) => {
        logWarn('app', 'app.motion_load_failed', 'Animations could not load; Syntax works without them.', {
          reason: error instanceof Error ? error.message : String(error),
        })
        return new Promise<never>(() => {})
      },
    )

function SyntaxRoot() {
  // The first page has replaced the start-up screen and is settling in.
  React.useEffect(settle, [])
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
// ever shown; the page then settles in (core/arrival.ts).
/** The longest the start-up screen waits for the start page's own file before the site starts without it. */
const START_PAGE_WAIT_MS = 2500

const root = createRoot(document.getElementById('root')!)
if (startupRedirect.action === 'redirect') {
  // Navigation to Beta is in flight; avoid mounting the Stable tree.
} else if (import.meta.env.VITE_SYNTAX_CHANNEL === 'dev' && (location.pathname === '/dev/reports' || location.hash === '#/dev/reports')) {
  void import('./site/core/dev/reports/Reports').then(({ Reports }) => {
    root.render(<Reports />)
    settle()
  })
} else {
  if (import.meta.env.VITE_SYNTAX_CHANNEL === 'dev') void import('./site/core/dev/reports/record').then(m => m.record())
  const start = () =>
    startTransition(() => {
      root.render(
        <React.StrictMode>
          <SyntaxRoot />
        </React.StrictMode>,
      )
    })
  // A visit that starts on a page with a file of its own (Profile, Settings, a lesson) fetches that file now. When the
  // start-up screen already stands for the page, it waits for the file, at most START_PAGE_WAIT_MS, so the page takes
  // its place in one step (plan/blueprints/performance.md).
  const startPage = startPageFile(location.pathname || location.hash)
  if (startPage?.hold) {
    void Promise.race([startPage.load, new Promise(resolve => window.setTimeout(resolve, START_PAGE_WAIT_MS))]).then(start)
  } else {
    start()
  }
}
