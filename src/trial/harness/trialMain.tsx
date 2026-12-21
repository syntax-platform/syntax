import React from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import '../../site/theme/tokens.css'
import { TrialApp } from './TrialApp'

window.__TRIAL_START_MS = performance.now()

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <TrialApp />
    </MotionConfig>
  </React.StrictMode>,
)
