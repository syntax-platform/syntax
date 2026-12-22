import { useEffect, useRef, type ReactNode } from 'react'
import { whenCalm } from '../core/whenCalm'
import type { KeptPage } from './keptPages'
import { PageVisibilityProvider } from './pageVisibility'

/**
 * Has the browser work out the styles and places of something it is passing over (`content-visibility: hidden`), in a
 * quiet moment, so that showing it is only showing it. Reading one place in there is what makes it do so.
 */
export const layOutAhead = (el: Element | null | undefined) => whenCalm(() => void el?.firstElementChild?.getBoundingClientRect())

/**
 * Keeps a page on the page while another is open, so going to it is a change of style and not a new page. A hidden one is
 * out of reach of the keyboard and of screen readers, and is neither laid out again nor drawn (frame.css).
 */
export function KeepAlivePane({ tab, active, children }: { tab: KeptPage; active: boolean; children: ReactNode }) {
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => (active ? undefined : layOutAhead(pane.current)), [active])
  return (
    <div ref={pane} className="sx-keepalive-pane" data-keepalive-tab={tab} data-keepalive-active={active ? 'true' : 'false'} hidden={!active} inert={!active}>
      <PageVisibilityProvider visible={active}>{children}</PageVisibilityProvider>
    </div>
  )
}
