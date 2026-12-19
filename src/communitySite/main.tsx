import React from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import '../site/core/theme/tokens.css'
import { CommunityWebsite } from './CommunityWebsite'

/** Syntax Community, the website: its own page, beside Syntax and not inside it (DECISIONS N99). */
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LazyMotion features={() => import('../site/core/motionFeatures').then(mod => mod.default)} strict>
      <MotionConfig reducedMotion="user">
        <CommunityWebsite />
      </MotionConfig>
    </LazyMotion>
  </React.StrictMode>,
)
