import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { PageVisibilityProvider } from './pageVisibility'
import type { PhoneTab } from './routeState'

export interface KeepAlivePaneProps {
  tab: PhoneTab
  active: boolean
  shouldAnimate: boolean
  children: ReactNode
}

type EnterPhase = 'idle' | 'entering' | 'shown'

const TAB_ORDER: Record<PhoneTab, number> = { home: 0, library: 1, profile: 2 }

// The tab shown last, shared by every pane, so the page coming in can slide
// from the side of the tab it replaces (Library comes from the right when
// leaving Home, Home from the left when leaving Library).
let lastShownTab: PhoneTab | null = null

function enterSide(tab: PhoneTab): number {
  const from = lastShownTab
  return from && from !== tab ? Math.sign(TAB_ORDER[tab] - TAB_ORDER[from]) : 0
}

/**
 * Keeps a primary Dock page (Home, Library, Profile) mounted after its first
 * visit or idle pre-mount. Hidden panes carry both `hidden` and `inert` (plus
 * `content-visibility: hidden` in CSS) so returning to a tab is a style change
 * rather than a remount, while tests, keyboard focus and screen readers only
 * see the active page.
 *
 * Every time a pane becomes visible it plays the shared page entrance: a short
 * fade and slide from the side of the previous tab. It uses opacity and
 * transform only, and the transform is not kept after the entrance, so fixed
 * children are positioned normally once it ends.
 */
export function KeepAlivePane({
  tab,
  active,
  shouldAnimate,
  children,
}: KeepAlivePaneProps) {
  const paneRef = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const [phase, setPhase] = useState<EnterPhase>(() => (active ? (reducedMotion ? 'shown' : 'entering') : 'idle'))
  const [enterDx, setEnterDx] = useState(() => (active ? enterSide(tab) : 0))

  if (active && phase === 'idle') {
    setEnterDx(enterSide(tab))
    setPhase(reducedMotion ? 'shown' : 'entering')
  } else if (!active && phase !== 'idle') {
    setPhase('idle')
  }

  useEffect(() => {
    if (active) lastShownTab = tab
  }, [active, tab])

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

  const animateNow = active && shouldAnimate && !reducedMotion && phase === 'entering'
  const style = animateNow && enterDx !== 0
    ? ({ '--sx-page-dx': `${enterDx * 28}px`, '--sx-page-dy': '0px', '--sx-page-from': 0.5 } as CSSProperties)
    : undefined

  return (
    <div
      ref={paneRef}
      className={animateNow ? 'sx-keepalive-pane sx-page-enter' : 'sx-keepalive-pane'}
      style={style}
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
