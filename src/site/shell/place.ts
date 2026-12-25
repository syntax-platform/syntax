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
  /** How many steps in Syntax are behind this one. */
  steps: number
  /** Home is open: the S is apart and your courses stand between its halves. */
  open: boolean
}

/** The departing page kept mounted while Home slides into view underneath it. */
export interface UnderPlace {
  path: string
  search: string
}

/** What each entry of the browser's history says about itself. `opened` is one that opening Home made, so closing it is Back. */
interface Entry {
  steps?: number
  open?: boolean
  opened?: boolean
}

/** Takes someone to `to`; `show` puts it on screen. */
export type Mover = (to: string, show: () => void, back: boolean) => void

export interface NavigateOptions {
  replace?: boolean
  /** Of Home: closed is only the S. Everything but the S itself leads to an open one. */
  open?: boolean
  /** Nobody pressed anything: an address is only put right, so nothing moves. */
  quiet?: boolean
}

/** What stands before every address when Syntax is not at the top of its host, as in a preview of a pull request. */
const BASE = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '')
const pathNow = () => {
  const { pathname } = window.location
  return BASE && (pathname === BASE || pathname.startsWith(`${BASE}/`)) ? pathname.slice(BASE.length) || '/' : pathname
}

const entry = (): Entry => (window.history.state as Entry | null) ?? {}

const read = (): Place => ({
  path: pathNow(),
  search: window.location.search,
  steps: entry().steps ?? 0,
  open: pathNow() === '/' && Boolean(entry().open),
})

let shown: Place = typeof window === 'undefined' ? { path: '/', search: '', steps: 0, open: false } : read()
/** Closing Home is on its way back through the history, which answers a moment later. */
let closing = false
let mover: Mover | null = null
/** The last move went through the history, so the page returns to how far down it was. */
let returned = false
/** The last move was a swipe that the browser drew itself, so nothing of ours may play on top of it. */
let byHand = false
/** The way back was asked for by Syntax, such as with the arrow in the bar, and not by the browser. */
let asked = false
/** The page that stays under Home while its ground goes down (travel.ts). */
let under: UnderPlace | null = null
const depths = new Map<number, number>()
const watchers = new Set<() => void>()

function show(next: Place, back = false, hand = false) {
  returned = back
  byHand = hand
  if (next.path !== '/') under = null
  shown = next
  for (const watch of watchers) watch()
}

const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => watchers.delete(watcher)
}

const isLesson = (path: string) => path.includes('/lesson/')

function navigate(to: string, { replace = false, open = true }: NavigateOptions = {}): void {
  const path = to.replace(/\?$/, '')
  // One lesson after another is one stay in the course, so the way back leads out of it.
  const stays = replace || (isLesson(shown.path) && isLesson(path))
  if (!stays) depths.set(shown.steps, window.scrollY)
  depths.delete(stays ? shown.steps : shown.steps + 1)
  const next: Entry = { steps: stays ? shown.steps : shown.steps + 1 }
  if (path === '/' && open) next.open = true
  window.history[stays ? 'replaceState' : 'pushState'](next, '', BASE + path)
}

const pushOpenHome = () => window.history.pushState({ steps: entry().steps === undefined ? 1 : entry().steps! + 1, open: true, opened: true } satisfies Entry, '', window.location.href)

/**
 * Opens Home, or closes it, in the same frame. Opening is a step in the browser's history and closing takes that step
 * back, so the browser's own Back closes it, Forward opens it, and doing it many times leaves one step and not many.
 */
export function openHome(open: boolean): void {
  if (shown.path !== '/' || shown.open === open) return
  show({ ...shown, open })
  // Pressed again before the history has answered: it is put right when it does.
  if (closing) return
  if (open) pushOpenHome()
  else if (entry().opened) {
    closing = true
    asked = true
    window.history.back()
  } else window.history.replaceState({ steps: shown.steps } satisfies Entry, '', window.location.href)
}

export const cameByHand = (): boolean => byHand

/**
 * Whether the browser has already drawn this step back or forward. An older Safari does not say, so there every one that
 * Syntax did not ask for counts as a swipe.
 */
function drawnByBrowser(event: PopStateEvent): boolean {
  const ours = asked
  asked = false
  return !ours && ((event.hasUAVisualTransition as boolean | undefined) ?? 'GestureEvent' in window)
}

export const useHomeOpen = (): boolean => useSyncExternalStore(watch, () => shown.open, () => false)

function onAddress(event: Event) {
  const next = read()
  const drawn = event.type === 'popstate' && drawnByBrowser(event as PopStateEvent)
  if (closing && event.type === 'popstate') {
    closing = false
    if (shown.open && next.path === '/') return pushOpenHome()
  }
  // Whatever else writes the address keeps count of the way back too.
  if (event.type !== 'popstate' && entry().steps === undefined) next.steps = shown.steps + (event.type === 'pushState' ? 1 : 0)
  if (event.type !== 'popstate' || next.path === shown.path) return show(next, false, drawn)
  const back = next.steps < shown.steps
  depths.set(shown.steps, window.scrollY)
  const arrive = () => show(next, true, drawn)
  if (!mover || drawn) arrive()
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

/** Keeps the page that is being left (path and query) frozen until `letGo`, so nothing flashes or unmounts on the way. */
export function keepUnder(): void {
  if (shown.path !== '/') under = { path: shown.path, search: shown.search }
}

export function letGo(): void {
  if (under === null) return
  under = null
  for (const watch of watchers) watch()
}

export const useUnderPlace = (): UnderPlace | null => useSyncExternalStore(watch, () => under, () => null)

export const usePageUnder = (): string | null => useSyncExternalStore(watch, () => under?.path ?? null, () => null)

/** Back to the page of Syntax you came from, or `otherwise` when this is the first one. */
export function goBack(otherwise: () => void): void {
  if (shown.steps > 0) {
    asked = true
    window.history.back()
  } else otherwise()
}

/** How far down this page was when it was left, when Back or Forward brought you to it again. */
export function returnedDepth(): number | null {
  return returned ? depths.get(shown.steps) ?? null : null
}

/** The page above this one, for someone who came straight to it. */
export function parentOf(path: string): string {
  const [, first, second, third] = path.split('/')
  if (first === 'course') return third === 'lesson' ? `/library?course=${second}` : '/library'
  if (first === 'admin' && second) return third ? `/admin/${second}` : '/admin'
  if (first === 'community' && second) return '/community'
  if (first === 'maker') return '/community'
  if (first === 'create' && second) return '/create'
  if (first === 'add') return '/settings/courses'
  if (first === 'get') return '/library'
  return '/'
}
