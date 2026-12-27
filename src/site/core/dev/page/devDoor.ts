import { useSyncExternalStore } from 'react'
import { showAtEnd } from '../../../shell/barEnd'
import { stepsBehind } from '../../../shell/place'
import { readPile } from '../../../ui/sheet/pile'
import { onceHistoryIsStill } from '../../../ui/sheet/pileHost'
import { tabSession } from '../devHome'
import { changedHere } from '../choicesHere'

/**
 * The way into the Dev page and out of it. A state opens on a fresh page, so what must outlast that is kept in the tab's
 * own session storage, outside Dev's home, where no state can clear it.
 */
interface DevDoor {
  /** Where you were when you opened the Dev page. */
  from: string
  /** The place of the Dev page you were in last. */
  last: string
  /** Something was opened from the Dev page, so there is one press back to it. */
  away: boolean
  /** The state opened last. */
  state: { id: string; name: string } | null
}

const KEY = 'syntax.dev.page.v1'
const START: DevDoor = { from: '/', last: '/dev', away: false, state: null }
let door: DevDoor | null = null
/** How far back in this page's history you were. Null when you came by a fresh page, which has no way back to count. */
let steps: number | null = null
const listeners = new Set<() => void>()

function read(): DevDoor {
  if (door) return door
  door = START
  try {
    const kept = JSON.parse(tabSession()?.getItem(KEY) ?? 'null') as Partial<DevDoor> | null
    if (kept) door = { ...START, ...kept }
  } catch {
    // Not readable: it starts as new.
  }
  return door
}

export function changeDoor(next: Partial<DevDoor>): void {
  door = { ...read(), ...next }
  try {
    tabSession()?.setItem(KEY, JSON.stringify(door))
  } catch {
    // Not kept: it still works until the next page.
  }
  for (const listener of listeners) listener()
}

export const useDevDoor = (): DevDoor =>
  useSyncExternalStore(listener => (listeners.add(listener), () => void listeners.delete(listener)), read, () => START)

/** What a press does that loads a fresh page. A test replaces it, as jsdom cannot. */
export const freshPage = { open: (path: string) => window.location.assign(path) }

type Go = (path: string) => void

/** Into the Dev page, where you were in it. Open pop-ups close first: each is a step in the history. */
export function enterDev(go: Go): void {
  const from = window.location.pathname + window.location.search
  showAtEnd(null)
  for (const card of [...readPile()].reverse()) card.close()
  window.setTimeout(() => onceHistoryIsStill(() => {
    steps = stepsBehind()
    const { last } = read()
    changeDoor({ from, away: false })
    go(last)
  }), readPile().length ? 60 : 0)
}

/** Back to where you were, as it was. What was changed in Setup needs a fresh page. */
export function leaveDev(go: Go): void {
  const { from } = read()
  const back = steps === null ? 0 : stepsBehind() - steps
  steps = null
  if (changedHere()) freshPage.open(from)
  else if (back > 0) window.history.go(-back)
  else go(from)
}

/** Out of the Dev page to something it opens, with one press back. */
export function openFromDev(path: string): void {
  changeDoor({ away: true })
  freshPage.open(path)
}

/** Forgets what is in memory, as a fresh page does. */
export function resetDevDoorForTest(): void {
  door = null
  steps = null
}
