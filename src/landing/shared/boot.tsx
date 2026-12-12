// What both pages do first: the font, Syntax's tokens, the saved color mode, then React.
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import '../../site/core/theme/tokens.css'
import { applyColorMode, readColorModePreference } from '../../site/core/theme/colorMode'
import './landing.css'

export function boot(page: ReactNode): void {
  applyColorMode(readColorModePreference())
  const root = document.getElementById('root')
  if (!root) return
  createRoot(root).render(<StrictMode>{page}</StrictMode>)
}
