import { Activity, useRef, type ReactNode } from 'react'

/** Pages the bar and the menu lead to. Once opened they stay, so coming back does not build them again. */
const KEEP = new Set(['library', 'community', 'maker', 'profile', 'settings', 'add', 'create', 'whats-new'])

/**
 * The pages already opened, each in its own place, so a swap from Community to the Library is a change of which one is
 * shown. A page out of sight keeps what is on it, and `Activity` stops everything it runs: its keys, timers and asks.
 */
export function KeptPages({ pageKey, showing, children }: { pageKey: string; showing: boolean; children: ReactNode }) {
  const kept = useRef(new Map<string, ReactNode>())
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
