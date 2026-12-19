// Which made-up AI state to show, if any. Dev builds only: on the live site this always answers null,
// so nobody can be shown work that never happened.
import { getChannel } from '../../core/channel'

export const DEMO_CHOICES = [
  { id: 'working', label: 'Working' },
  { id: 'recent', label: 'Worked Earlier' },
  { id: 'connected', label: 'Connected' },
  { id: 'none', label: 'None Yet' },
  { id: 'loading', label: 'Loading' },
  { id: 'offline', label: 'Offline' },
  { id: 'failed', label: 'Failed' },
] as const

export type DemoChoice = (typeof DEMO_CHOICES)[number]['id']

const KEY = 'syntax.dev.ai-demo.v1'
const listeners = new Set<() => void>()

export function isDemoAllowed(): boolean {
  const channel = getChannel()
  return import.meta.env.DEV || channel === 'dev' || channel === 'local'
}

const known = (value: string | null): DemoChoice | null => DEMO_CHOICES.find(choice => choice.id === value)?.id ?? null

/** The address wins (?aiDemo=working), so a state can be opened from a link. */
export function readDemoChoice(): DemoChoice | null {
  if (!isDemoAllowed()) return null
  const linked = known(new URLSearchParams(window.location.search).get('aiDemo'))
  if (linked) return linked
  try {
    return known(sessionStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function chooseDemo(choice: DemoChoice | null): void {
  const url = new URL(window.location.href)
  if (url.searchParams.has('aiDemo')) {
    url.searchParams.delete('aiDemo')
    window.history.replaceState(window.history.state, '', url)
  }
  try {
    if (choice) sessionStorage.setItem(KEY, choice)
    else sessionStorage.removeItem(KEY)
  } catch {
    // Without storage the choice cannot be kept, and the real state shows.
  }
  for (const listener of listeners) listener()
}

export function subscribeDemoChoice(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
