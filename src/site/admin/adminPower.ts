// Whether this account runs Syntax. The server decides that on every call; the website only asks so it can show the way
// to the portal, and says nothing about it to anyone else.
import { useEffect, useSyncExternalStore } from 'react'
import { callServer } from '../core/server'

type Power = 'owner' | 'admin'

/** What the server said of an account. `sure` is false when it could not be asked, so it is asked again the next time it matters. */
type Known = { account: string; power: Power | null; sure: boolean } | null

let known: Known = null
let asking: string | null = null
const watchers = new Set<() => void>()
const watch = (watcher: () => void) => {
  watchers.add(watcher)
  return () => void watchers.delete(watcher)
}

const who = () => callServer<{ power: Power | null }>('POST', '/api/admin/who', {})

async function ask(account: string) {
  if (asking === account) return
  asking = account
  let reply = await who()
  // A server from before the portal has no such address, and a banned account is refused: both are a no.
  const answered = () => reply.ok || reply.status === 404 || reply.status === 403
  if (!answered()) {
    await new Promise(resolve => window.setTimeout(resolve, 800))
    if (asking === account) reply = await who()
  }
  if (asking !== account) return
  asking = null
  known = { account, power: reply.ok ? reply.value.power : null, sure: answered() }
  for (const watcher of watchers) watcher()
}

/** The account's power once it is known, and undefined until then. It is asked for only when `wanted`. */
export function useAdminPower(account: string | null, wanted: boolean): Power | null | undefined {
  const now = useSyncExternalStore(watch, () => known, () => known)
  const mine = now !== null && now.account === account
  const sure = mine && now.sure
  useEffect(() => {
    if (wanted && account && !sure) void ask(account)
  }, [wanted, account, sure])
  return mine ? now.power : undefined
}
