import { Activity, useRef, type ReactNode } from 'react'

/** Pages the bar and the menu lead to. Once opened they stay, so coming back does not build them again. */
const KEEP = new Set(['library', 'community', 'maker', 'profile', 'settings', 'add', 'create', 'whats-new'])

/**
 * The pages already opened, each in its own place, so a swap from Community to the Library is a change of which one is
 * shown. A page out of sight keeps what is on it, and `Activity` stops everything it runs: its keys, timers and asks.
 */
export function KeptPages({ pageKey, showing, ahead, children }: {
  pageKey: string
  showing: boolean
  /** Pages nobody has opened yet, drawn out of sight while there is nothing else to do, so the first press finds them there. */
  ahead: ReadonlyMap<string, ReactNode>
  children: ReactNode
}) {
  const kept = useRef(new Map<string, ReactNode>())
  for (const [key, page] of ahead) if (!kept.current.has(key)) kept.current.set(key, page)
  if (showing && KEEP.has(pageKey)) kept.current.set(pageKey, children)
  return (
    <>
      {[...kept.current].map(([key, page]) => {
        const on = showing && key === pageKey
        return (
          <div key={key} className="sx-kept-page" hidden={!on}>
            <Activity mode={on ? 'visible' : 'hidden'}>{page}</Activity>
          </div>
        )
      })}
      {showing && !KEEP.has(pageKey) ? children : null}
    </>
  )
}
