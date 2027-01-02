import { createContext, useContext } from 'react'

export interface DevDo {
  path: string
  /** Room for two things beside each other. */
  wide: boolean
  /** To another address of the Dev page, or to a page of Syntax's own frame under /dev. */
  go: (path: string, options?: { replace?: boolean }) => void
}
export const DevContext = createContext<DevDo | null>(null)
export const useDev = (): DevDo => useContext(DevContext)!

/** The pages of Syntax's own frame that are only in Dev (sitePages.tsx). */
export const DEV_PAGES = [
  { path: '/dev/catalogue', name: 'Catalogue', about: 'Every lesson type' },
  { path: '/dev/parts', name: 'Questions', about: 'Ways to answer' },
  { path: '/dev/ui', name: 'Controls', about: 'Buttons, menus' },
  { path: '/dev/popups', name: 'Pop-ups', about: 'One over another' },
  { path: '/dev/flow', name: 'Every Page', about: 'A course in one go' },
  { path: '/dev/ai-window', name: 'AI Window', about: 'A course in a chat' },
] as const

/** The words someone looks for are all in it. */
export const finds = (words: string) => {
  const asked = words.toLowerCase().split(/\s+/).filter(Boolean)
  return (text: string) => asked.every(word => text.toLowerCase().includes(word))
}
