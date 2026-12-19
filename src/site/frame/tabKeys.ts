import type { KeyboardEvent } from 'react'

/** Left and Right move between the tabs of one bar. */
export function handleTabArrowKeys(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-nav-tab]'))
  const index = tabs.indexOf(document.activeElement as HTMLElement)
  if (tabs.length < 2 || index === -1) return
  event.preventDefault()
  const step = event.key === 'ArrowRight' ? 1 : -1
  tabs[(index + step + tabs.length) % tabs.length]?.focus()
}
