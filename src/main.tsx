import React, { startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import './site/core/theme/tokens.css'
import { SiteApp } from './site/SiteApp'
import { SiteRootErrorBoundary } from './site/SiteRootErrorBoundary'
import { accountFiles, SyntaxAuthProvider } from './site/core/auth/clerkAuth'
import { logWarn } from './site/core/log'
import { listenForReports } from './site/core/logReport'
import { pageFiles } from './site/frame/routePreload'
import { maybePlayIntro } from './site/welcome/welcomeIntro'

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
const motionFeatures = () =>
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

/**
 * LazyMotion draws again as soon as these are in, which is often while the first screen is still being drawn. As an
 * ordinary change it would have React finish that screen in one go; as a transition it stays in short slices.
 */
function loadMotionFeatures(): ReturnType<typeof motionFeatures> {
  const features = motionFeatures()
  const then = features.then.bind(features) as (done: (value: unknown) => unknown) => Promise<unknown>
  return Object.assign(features, { then: (done: (value: unknown) => void) => then(value => startTransition(() => void done(value))) })
}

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

// The first render runs as a transition so React builds the tree in short slices and yields to the browser between them,
// instead of one long task that blocks input while Home is built. The start-up screen in index.html stands over it until
// the finished tree is there, so nothing half-built is ever shown.
const root = createRoot(document.getElementById('root')!)
const start = () =>
  startTransition(() => {
    root.render(
      <React.StrictMode>
        <SyntaxRoot />
      </React.StrictMode>,
    )
  })
listenForReports()
// Holds the start-up screen a little longer on the very first open.
maybePlayIntro()
// The start-up screen is the wait for the page a visit starts on, however long that takes.
const files = [pageFiles(location.pathname), accountFiles()].filter(file => file !== null)
if (files.length) void Promise.all(files).then(start)
else start()
