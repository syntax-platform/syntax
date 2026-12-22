import React from 'react'
import { createRoot } from 'react-dom/client'
import { LazyMotion, MotionConfig } from 'framer-motion'
import '@fontsource-variable/plus-jakarta-sans'
import '../site/core/theme/tokens.css'
import { Showcase } from './Showcase'

/** Every component a lesson can use, live, on a page of its own beside Syntax. */
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LazyMotion features={() => import('../site/core/motionFeatures').then(mod => mod.default)} strict>
      <MotionConfig reducedMotion="user">
        <Showcase />
      </MotionConfig>
    </LazyMotion>
  </React.StrictMode>,
)
