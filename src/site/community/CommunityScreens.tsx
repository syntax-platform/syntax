import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { logWarn } from '../core/log'
import { StateBlock } from '../ui/state'
import type { CommunityChoice } from './community'
import { CommunityBar } from './CommunityBar'
import { CommunityFailed, CommunityMissing } from './CommunityStates'
import { CommunityBundlePage, CommunityCoursePage } from './CommunityItems'
import { CommunityHostProvider, useCommunity } from './communityHost'
import { COMMUNITY_PLACES, type CommunityScreen } from './communityPath'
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
 * bar still in place; Back opens it where it was left, with what was typed and chosen. `titled` is the website, which
 * says the place's name over its list and holds the tabs in its own bar.
 */
export function CommunityScreens({ screen, end, titled }: { screen: CommunityScreen | null; end?: ReactNode; titled?: boolean }) {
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

  // The browser would put the old screen at the new one's place while it is still fading out.
  useEffect(() => {
    const before = history.scrollRestoration
    history.scrollRestoration = 'manual'
    return () => {
      history.scrollRestoration = before
    }
  }, [])

  // A subject's address chooses that subject on Courses when it is pressed to or opened from a link. Back brings the
  // tab back as it was left, and the chips change it from there.
  const subject = screen?.kind === 'place' ? screen.subject : undefined
  const arrivedAt = useRef<string | undefined>(undefined)
  if (subject !== arrivedAt.current) {
    const fresh = pressed.current || !kept.current.has('courses')
    arrivedAt.current = subject
    if (subject && fresh) keptFor('courses').choice = { subject, maker: null }
  }

  // The address has changed and the old screen still stands, so this is how far down it was. Something pressed opens
  // at the top of its own content: the bar's place when the bar is held, and where the page already is when it is not.
  const standing = useRef(key)
  useLayoutEffect(() => {
    if (standing.current === key) return
    const left = window.scrollY
    keptFor(standing.current).scroll = left
    standing.current = key
    if (pressed.current) {
      const top = !titled && edge.current ? edge.current.getBoundingClientRect().top + left : 0
      keptFor(key).scroll = Math.max(0, Math.min(left, top))
    }
    pressed.current = false
  }, [key])

  const go = (path: string) => {
    pressed.current = true
    host.go(path)
  }
  const here = keptFor(key)
  const change = (patch: Partial<Kept>) => {
    Object.assign(here, patch)
    redraw(n => n + 1)
  }
  const ready = !host.failed && host.courses.length > 0
  const carried = isCarrying()

  return (
    <CommunityHostProvider value={{ ...host, go }}>
      <div className="cp" data-testid="community-browser">
        {titled && screen?.kind === 'place' && <PlaceHead view={screen.view} />}
        {ready && <CommunityBar screen={screen} query={here.query} onQuery={query => change({ query })} end={end} tabs={!titled} edge={edge} />}
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={key}
            className="sx-community-screen"
            initial={carried ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, transition: { duration: 0.09, ease: 'linear' } }}
            data-carried={carried || undefined}
          >
            <Standing scroll={() => keptFor(key).scroll} />
            <Screen screen={screen} kept={here} change={change} />
          </m.div>
        </AnimatePresence>
      </div>
    </CommunityHostProvider>
  )
}

/** Puts the page at its place before the screen it stands in is first painted. */
function Standing({ scroll }: { scroll: () => number }) {
  const first = useRef(true)
  useLayoutEffect(() => {
    if (first.current && window.scrollY !== scroll()) window.scrollTo({ top: scroll(), behavior: 'instant' as ScrollBehavior })
    first.current = false
  }, [])
  return null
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

/** The place's name and one line about it, centred over its list, in the shared page title's style (ui/page). */
function PlaceHead({ view }: { view: (typeof COMMUNITY_PLACES)[number]['view'] }) {
  const place = COMMUNITY_PLACES.find(item => item.view === view)!
  return (
    <header className="sx-community-head">
      <h1 className="sx-page-name">{place.title}</h1>
      <p className="sx-page-lead">{place.lead}</p>
    </header>
  )
}
