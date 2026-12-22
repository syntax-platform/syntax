import type { ReactNode } from 'react'
import { PageVisibilityProvider } from './pageVisibility'

/** The pages that stay mounted once they were opened. Home is always there. */
export type KeptPage = 'home' | 'library' | 'profile'

/**
 * Keeps the Library and the Profile mounted after their first visit, so going back to one is a change of style and not a
 * new page. A hidden one is out of reach of the keyboard and of screen readers, and draws nothing (frame.css).
 */
export function KeepAlivePane({ tab, active, children }: { tab: KeptPage; active: boolean; children: ReactNode }) {
  return (
    <div className="sx-keepalive-pane" data-keepalive-tab={tab} data-keepalive-active={active ? 'true' : 'false'} hidden={!active} inert={!active}>
      <PageVisibilityProvider visible={active}>{children}</PageVisibilityProvider>
    </div>
  )
}
