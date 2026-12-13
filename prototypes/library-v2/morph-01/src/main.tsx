import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '../../../../src/site/core/theme/tokens.css'
import '../../../../src/site/components/courseCover.css'
import '../../../../src/site/components/capsule/capsule.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
