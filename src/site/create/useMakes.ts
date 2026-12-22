import { useEffect, useState } from 'react'
import { useAccountState } from '../account/accountState'
import { useAi } from '../ai/aiStore'
import { listMadeCourses, readDevCreatePreset, subscribeMadeCourses } from './space/createClient'
import { keepMakes, keptMakes } from './makesKept'

/**
 * Whether this person makes courses already: an AI is connected, or there are courses they made. Then Create is their own
 * place, and otherwise the page that shows how to begin. Until the account answers it is what it was last time, so a visit
 * starts on the right one of the two. Null on the very first visit, until there is an answer.
 */
export function useMakes(): boolean | null {
  const { account, settled } = useAccountState()
  const { connections } = useAi()
  const preset = readDevCreatePreset()
  const connected = connections.status === 'ready' && connections.list.length > 0
  const none = connections.status === 'ready' && connections.list.length === 0
  const [made, setMade] = useState<boolean | null>(null)

  useEffect(() => {
    if (!none) return
    let gone = false
    const ask = () => void listMadeCourses().then(reply => {
      if (!gone && reply.ok) setMade(reply.value.length > 0)
    })
    ask()
    const stop = subscribeMadeCourses(ask)
    return () => {
      gone = true
      stop()
    }
  }, [none])

  const known = connected ? true : none && made !== null ? made : null
  useEffect(() => {
    if (known !== null) keepMakes(known)
  }, [known])

  if (preset !== null) return preset !== 'none'
  if (known !== null) return known
  if (settled && !account) return false
  return keptMakes() ?? (connections.status === 'problem' ? false : null)
}

/** Asks before Create is ever opened, so that its first visit starts on the right page too. Draws nothing. */
export default function AskMakes({ onKnown }: { onKnown: () => void }) {
  const makes = useMakes()
  useEffect(() => {
    if (makes !== null) onKnown()
  }, [makes, onKnown])
  return null
}
