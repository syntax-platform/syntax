// Whether this account runs Syntax. The server decides that on every call; the website only asks so it can show the way
// to the portal, and says nothing about it to anyone else.
import { useEffect, useSyncExternalStore } from 'react'
import type { Power } from './contract'
import { callServer } from '../core/server'

type Known = { account: string; power: Power | null } | null

let known: Known = null
let asking: string | null = null
const watchers = new Set<() => void>()
const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => void watchers.delete(watcher)
}

async function ask(account: string) {
  if (asking === account) return
  asking = account
  const reply = await callServer<{ power: Power | null }>('POST', '/api/admin/who', {})
  if (asking !== account) return
  asking = null
  // A server from before the portal has no such address, and a banned account is refused: both are a no. A dropped connection is not an answer.
  if (reply.ok) known = { account, power: reply.value.power }
  else if (reply.status === 404 || reply.status === 403) known = { account, power: null }
  else return
  for (const watcher of watchers) watcher()
}

/** The account's power once it is known, and undefined until then. It is asked for only when `wanted`. */
export function useAdminPower(account: string | null, wanted: boolean): Power | null | undefined {
  const now = useSyncExternalStore(watch, () => known, () => known)
  const mine = now !== null && now.account === account
  useEffect(() => {
    if (wanted && account && !mine) void ask(account)
  }, [wanted, account, mine])
  return mine ? now.power : undefined
}

export const askAgain = (account: string) => void ask(account)
