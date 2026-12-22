import { useSyncExternalStore } from 'react'
import type { BaseLocationHook } from 'wouter'
import 'wouter/use-browser-location'

/**
 * Where you are in Syntax: the one owner of the address, the way back, and how far down each page was. The page on screen
 * follows `shown`, not the address bar, so a press on the browser's own Back moves the same way as the arrow in the bar.
 */
interface Place {
  path: string
  search: string
  /** How many pages of Syntax are behind this one. */
  steps: number
}

/** Takes someone to `to`; `show` puts it on screen. */
export type Mover = (to: string, show: () => void, back: boolean) => void

export interface NavigateOptions {
  replace?: boolean
}

const read = (): Place => ({
  path: window.location.pathname,
  search: window.location.search,
  steps: (window.history.state as { steps?: number } | null)?.steps ?? 0,
})

let shown: Place = typeof window === 'undefined' ? { path: '/', search: '', steps: 0 } : read()
let mover: Mover | null = null
/** The last move went through the history, so the page returns to how far down it was. */
let returned = false
const depths = new Map<number, number>()
const watchers = new Set<() => void>()

function show(next: Place, back = false) {
  returned = back
  shown = next
  for (const watch of watchers) watch()
}

const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => watchers.delete(watcher)
}

const isLesson = (path: string) => path.includes('/lesson/')

function navigate(to: string, { replace = false }: NavigateOptions = {}): void {
  const path = to.replace(/\?$/, '')
  // One lesson after another is one stay in the course, so the way back leads out of it.
  const stays = replace || (isLesson(shown.path) && isLesson(path))
  if (!stays) depths.set(shown.steps, window.scrollY)
  depths.delete(stays ? shown.steps : shown.steps + 1)
  window.history[stays ? 'replaceState' : 'pushState']({ steps: stays ? shown.steps : shown.steps + 1 }, '', path)
}

function onAddress(event: Event) {
  const next = read()
  // Whatever else writes the address keeps count of the way back too.
  if (event.type !== 'popstate' && window.history.state?.steps === undefined) next.steps = shown.steps + (event.type === 'pushState' ? 1 : 0)
  if (event.type !== 'popstate' || next.path === shown.path) return show(next)
  const back = next.steps < shown.steps
  depths.set(shown.steps, window.scrollY)
  const arrive = () => show(next, true)
  // A swipe on an iPhone has already shown the move by the time the page hears of it.
  if (!mover || (event as PopStateEvent).hasUAVisualTransition) arrive()
  else mover(next.path + next.search, arrive, back)
}

if (typeof window !== 'undefined') {
  for (const type of ['popstate', 'pushState', 'replaceState', 'hashchange']) window.addEventListener(type, onAddress)
  // Pages arrive before their list is back, so putting it where it was is done here (returnedDepth), except on a reload.
  window.history.scrollRestoration = 'manual'
  window.addEventListener('pagehide', () => { window.history.scrollRestoration = 'auto' })
  window.addEventListener('pageshow', () => { window.history.scrollRestoration = 'manual' })
}

/** wouter reads and writes the address through this. */
export const useSitePlace: BaseLocationHook & { searchHook: () => string } = Object.assign(
  () => [useSyncExternalStore(watch, () => shown.path), navigate] as [string, typeof navigate],
  { searchHook: () => useSyncExternalStore(watch, () => shown.search) },
)

export function setMover(next: Mover | null): void {
  mover = next
}

/** Back to the page of Syntax you came from, or `otherwise` when this is the first one. */
export function goBack(otherwise: () => void): void {
  if (shown.steps > 0) window.history.back()
  else otherwise()
}

/** How far down this page was when it was left, when Back or Forward brought you to it again. */
export function returnedDepth(): number | null {
  return returned ? depths.get(shown.steps) ?? null : null
}

/** The page above this one, for someone who came straight to it. */
export function parentOf(path: string): string {
  const [, first, second, third] = path.split('/')
  if (first === 'course') return third === 'lesson' ? `/library?course=${second}` : '/library'
  if (first === 'settings' && second === 'community' && third) return '/settings/community'
  if (first === 'maker') return '/settings/community'
  if (first === 'create' && second) return '/create'
  if (first === 'add') return '/settings/courses'
  if (first === 'get') return '/library'
  return '/'
}
