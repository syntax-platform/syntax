import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PageVisibilityProvider } from './pageVisibility'
import type { PhoneTab } from './routeState'

export interface KeepAlivePaneProps {
  tab: PhoneTab
  active: boolean
  shouldAnimate: boolean
  children: ReactNode
}

type EnterPhase = 'idle' | 'entering' | 'shown'

/**
 * Keeps a primary Dock page (Home, Library, Profile) mounted after its first
 * visit or idle pre-mount. Hidden panes carry both `hidden` and `inert` (plus
 * `content-visibility: hidden` in CSS) so returning to a tab is a style change
 * rather than a remount, while tests, keyboard focus and screen readers only
 * see the active page.
 *
 * The shared page entrance runs only on the first time a pane becomes visible.
 * Returning to a kept-alive tab shows it immediately with no entrance.
 */
export function KeepAlivePane({
  tab,
  active,
  shouldAnimate,
  children,
}: KeepAlivePaneProps) {
  const paneRef = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<EnterPhase>(() => (active ? 'entering' : 'idle'))

  if (active && phase === 'idle') {
    setPhase('entering')
  } else if (!active && phase === 'entering') {
    setPhase('shown')
  }

  useEffect(() => {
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

  const animateNow = active && shouldAnimate && phase === 'entering'

  return (
    <div
      ref={paneRef}
      className={animateNow ? 'sx-keepalive-pane sx-page-enter' : 'sx-keepalive-pane'}
      data-keepalive-tab={tab}
      data-keepalive-active={active ? 'true' : 'false'}
      hidden={!active}
      onAnimationEnd={event => {
        if (event.target === paneRef.current && event.animationName === 'sx-page-fade-in') {
          setPhase('shown')
        }
      }}
    >
      <PageVisibilityProvider visible={active}>
        {children}
      </PageVisibilityProvider>
    </div>
  )
}
