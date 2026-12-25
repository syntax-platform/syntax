import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { logWarn } from '../core/log'
import { StepSwap } from '../ui/motion/StepSwap'
import { StateBlock } from '../ui/state'
import type { CommunityChoice } from './community'
import { CommunityBar } from './CommunityBar'
import { CommunityFailed, CommunityMissing } from './CommunityStates'
import { CommunityBundlePage, CommunityCoursePage } from './CommunityItems'
import { CommunityHostProvider, useCommunity } from './communityHost'
import type { CommunityScreen } from './communityPath'
import { COMMUNITY_TABS, NO_CHOICE } from './CommunityTabs'
import { MakerProfile } from './MakerProfile'
import { isCarrying } from './carry'
import './community.css'

/** How a screen was left: how far down it was, and what was typed and chosen on it. */
interface Kept {
  scroll: number
  query: string
  choice: CommunityChoice
}

const keyOf = (screen: CommunityScreen | null) =>
  screen === null ? 'missing' : screen.kind === 'place' ? screen.view : `${screen.kind}:${screen.id}`

/**
 * Any screen of Community: one of its tabs, or the page of one thing on it, under Community's own bar. The one being
 * left fades out where it stands, then the next fades in. Pressed to, it opens at the top of its own content with the
 * bar still in place; Back opens it where it was left, with what was typed and chosen.
 */
export function CommunityScreens({ screen }: { screen: CommunityScreen | null }) {
  const host = useCommunity()
  const key = keyOf(screen)
  const kept = useRef(new Map<string, Kept>())
  const keptFor = (name: string) => {
    const known = kept.current.get(name) ?? { scroll: 0, query: '', choice: NO_CHOICE }
    kept.current.set(name, known)
    return known
  }
  const pressed = useRef(false)
  const edge = useRef<HTMLSpanElement>(null)
  const [, redraw] = useState(0)

  useEffect(() => {
    if (screen === null) logWarn('community', 'community.page_missing', 'A Community address led nowhere.')
  }, [screen === null])

  // A subject's address chooses that subject on Courses when it is pressed to or opened from a link. Back brings the
  // tab back as it was left, and the chips change it from there.
  const subject = screen?.kind === 'place' ? screen.subject : undefined
  const arrivedAt = useRef<string | undefined>(undefined)
  if (subject !== arrivedAt.current) {
    const fresh = pressed.current || !kept.current.has('courses')
    arrivedAt.current = subject
    if (subject && fresh) keptFor('courses').choice = { subject, maker: null }
  }

  // Save where the outgoing screen stood, compute where the incoming screen should open, and jump before paint.
  const standing = useRef(key)
  useLayoutEffect(() => {
    if (standing.current === key) return
    const left = window.scrollY
    keptFor(standing.current).scroll = left
    standing.current = key
    if (pressed.current) {
      // The bar is held under the site's own, which the marker leaves room for.
      const top = edge.current ? edge.current.getBoundingClientRect().top + left - (parseFloat(getComputedStyle(edge.current).scrollMarginTop) || 0) : 0
      keptFor(key).scroll = Math.max(0, Math.min(left, top))
    }
    pressed.current = false
    const target = keptFor(key).scroll
    if (window.scrollY !== target) window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior })
  }, [key])

  const inside = useMemo(() => ({
    ...host,
    go: (path: string) => {
      pressed.current = true
      host.go(path)
    },
  }), [host])
  const here = keptFor(key)
  const change = (patch: Partial<Kept>) => {
    Object.assign(here, patch)
    redraw(n => n + 1)
  }
  const ready = !host.failed && host.courses.length > 0
  const carried = isCarrying()

  return (
    <CommunityHostProvider value={inside}>
      <div className="cp" data-testid="community-browser">
        {ready && <CommunityBar screen={screen} query={here.query} onQuery={query => change({ query })} edge={edge} />}
        <StepSwap stepKey={key} direction={0} variant="lift" skip={carried}>
          <div className="sx-community-screen" data-carried={carried || undefined}>
            <Screen screen={screen} kept={here} change={change} />
          </div>
        </StepSwap>
      </div>
    </CommunityHostProvider>
  )
}

function Screen({ screen, kept, change }: { screen: CommunityScreen | null; kept: Kept; change: (patch: Partial<Kept>) => void }) {
  const { failed, courses } = useCommunity()
  if (screen === null) return <CommunityMissing what="Page" />
  if (failed) return <CommunityFailed />
  if (courses.length === 0) {
    return (
      <StateBlock
        art="empty"
        title="Nothing on Community Yet"
        description="Courses people share will appear here. You can still make your own with Create."
        testId="community-empty"
      />
    )
  }
  if (screen.kind === 'place') {
    const Tab = COMMUNITY_TABS[screen.view]
    return <Tab query={kept.query} onQuery={query => change({ query })} choice={kept.choice} onChoice={choice => change({ choice })} />
  }
  if (screen.kind === 'maker') return <MakerProfile id={screen.id} />
  return screen.kind === 'course' ? <CommunityCoursePage id={screen.id} /> : <CommunityBundlePage id={screen.id} />
}
