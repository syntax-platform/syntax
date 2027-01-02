// Whose account a name on GitHub belongs to. An admin ties them together (server/src/contributors.ts), and everybody may know.
import { useEffect, useSyncExternalStore } from 'react'
import { callServer, serverUrl } from '../core/server'
import type { Maker } from '../courses/maker'
import { makerPerson, type Person } from './person'

let accounts: ReadonlyMap<string, Maker> | null = null
let asking: Promise<void> | null = null
const listeners = new Set<() => void>()
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Once in a visit. When there is no answer, the next name that is shown asks again. */
function ask() {
  if (accounts || asking || !serverUrl()) return
  asking = callServer<{ contributors: { github: string; maker: Maker }[] }>('GET', '/api/contributors', undefined, { auth: 'none' })
    .then(reply => {
      if (!reply.ok) return
      accounts = new Map(reply.value.contributors.map(({ github, maker }) => [github.toLowerCase(), maker]))
      listeners.forEach(listener => listener())
    })
    .finally(() => { asking = null })
}

/** Somebody known by their name on GitHub is their account, once one is known to be theirs. */
export function useWho(person: Person): Person {
  const github = person.kind === 'builder' ? person.name : null
  const known = useSyncExternalStore(listen, () => accounts, () => accounts)
  useEffect(() => { if (github) ask() }, [github])
  const maker = github ? known?.get(github.toLowerCase()) : undefined
  return maker && github ? makerPerson({ ...maker, github }) : person
}

export function forgetContributorsForTest(): void {
  accounts = null
  asking = null
}
