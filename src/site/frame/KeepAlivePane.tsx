import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { PageVisibilityProvider } from './pageVisibility'
import type { PhoneTab } from './routeState'

export interface KeepAlivePaneProps {
  tab: PhoneTab
  active: boolean
  shouldAnimate: boolean
  children: ReactNode
}

/**
 * Keeps a primary Dock page (Home, Library, Profile) mounted after its first
 * visit or idle pre-mount. Hidden panes carry both `hidden` and `inert` (plus
 * `content-visibility: hidden` in CSS) so returning to a tab is a style change
 * rather than a remount, while tests, keyboard focus and screen readers only
 * see the active page.
 */
export function KeepAlivePane({
  tab,
  active,
  shouldAnimate,
  children,
}: KeepAlivePaneProps) {
  const paneRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = paneRef.current
    if (!el) return
    if (active) {
      el.removeAttribute('inert')
      if ('inert' in el) {
        ;(el as HTMLElement & { inert: boolean }).inert = false
      }
    } else {
      el.setAttribute('inert', '')
      if ('inert' in el) {
        ;(el as HTMLElement & { inert: boolean }).inert = true
      }
    }
  }, [active])

  return (
    <div
      ref={paneRef}
      className={active && shouldAnimate ? 'sx-keepalive-pane sx-page-enter' : 'sx-keepalive-pane'}
      data-keepalive-tab={tab}
      data-keepalive-active={active ? 'true' : 'false'}
      hidden={!active}
    >
      <PageVisibilityProvider visible={active}>
        {children}
      </PageVisibilityProvider>
    </div>
  )
}
