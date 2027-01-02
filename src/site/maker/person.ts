// Whose profile a pop-up shows. A maker is an account on Syntax (courses/maker.ts), with its name on GitHub if it helps to
// make Syntax. A builder is only that name, which every update carries, until an account is known for it (contributors.ts).
import { useSyncExternalStore } from 'react'
import type { Maker } from '../courses/maker'
import type { CourseCoverHue } from '../library/libraryModel'
import { PLANET_HUES, hashCategoryKey } from '../ui/planet'

export type Person = ({ kind: 'maker'; github?: string | null } & Maker) | { kind: 'builder'; name: string }

export const builder = (name: string): Person => ({ kind: 'builder', name })
export const makerPerson = (maker: Maker & { github?: string | null }): Person => ({ kind: 'maker', ...maker })

export const onGitHub = (github: string) => `https://github.com/${encodeURIComponent(github)}`
/** The whole profile, or a builder's page on GitHub. */
export const addressOf = (person: Person) =>
  person.kind === 'builder' ? onGitHub(person.name) : `/maker/${encodeURIComponent(person.id)}`

/** Nobody has told Syntax their colour, so it is made from who they are and is the same everywhere. */
export const colourOf = (person: Person): CourseCoverHue =>
  PLANET_HUES[hashCategoryKey(person.kind === 'builder' ? person.name : person.id) % PLANET_HUES.length]!

interface Shown { person: Person | null; open: boolean }
let shown: Shown = { person: null, open: false }
const listeners = new Set<() => void>()
const tell = (next: Shown) => {
  shown = next
  listeners.forEach(listener => listener())
}
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const openPerson = (person: Person) => tell({ person, open: true })
/** Who it was stays, so the pop-up keeps its words while it leaves. */
export const closePerson = () => tell({ ...shown, open: false })
export const useShownPerson = () => useSyncExternalStore(listen, () => shown, () => shown)

/** The pop-up and what it asks the server come apart from the page, and are fetched as soon as a name is on it. */
export const loadMakerWindow = () => import('./MakerWindow')
