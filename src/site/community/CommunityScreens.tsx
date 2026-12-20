import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { logWarn } from '../core/log'
import { CommunityBrowser, type KeptBrowse } from './CommunityBrowser'
import { CommunityFailed, CommunityMissing } from './CommunityStates'
import { CommunityBundlePage, CommunityCoursePage, CommunityMakerPage } from './CommunityItems'
import { CommunityHostProvider, useCommunity } from './communityHost'
import { COMMUNITY_PLACES, type CommunityScreen } from './communityPath'
import { AllCoursesA, AllCoursesB, DiscoverA, DiscoverB, DiscoverC, MakerPageA, MakerPageB, MakersPlace } from './trial/Browse'
import { trialLook } from './trial/trial'
import { MakerProfile, PlaceBar, PLACES } from './trial/Place'
import './community.css'

const ITEM_PAGES = { course: CommunityCoursePage, bundle: CommunityBundlePage, maker: CommunityMakerPage }

/** How a screen was left: how far down it was and, for a list, what was typed and chosen. */
interface Kept extends KeptBrowse {
  scroll: number
}

const keyOf = (screen: CommunityScreen | null) =>
  screen === null ? 'missing' : screen.kind === 'place' ? screen.view : `${screen.kind}:${screen.id}`

/**
 * Any screen of Community: one of its lists, or the page of one thing on it. The one being left fades out where it
 * stands, then the next fades in: at its top when you pressed your way to it, and where you left it when you come back.
 * `titled` says the place's name over its list, where nothing around it does.
 */
export function CommunityScreens({ screen, end, titled }: { screen: CommunityScreen | null; end?: ReactNode; titled?: boolean }) {
  const host = useCommunity()
  const key = keyOf(screen)
  const kept = useRef(new Map<string, Kept>())
  const keptFor = (name: string) => {
    const known = kept.current.get(name) ?? { scroll: 0 }
    kept.current.set(name, known)
    return known
  }
  const pressed = useRef(false)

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

  // The address has changed and the old screen still stands, so this is how far down it was.
  const standing = useRef(key)
  useLayoutEffect(() => {
    if (standing.current === key) return
    keptFor(standing.current).scroll = window.scrollY
    standing.current = key
    // Something pressed opens at its top. A list, and anything Back leads to, opens where it was left.
    if (pressed.current && screen?.kind !== 'place') keptFor(key).scroll = 0
    pressed.current = false
  }, [key])

  const tabbed = trialLook() === 'tabs'
  const [queries, setQueries] = useState<Record<string, string>>({})
  const query = queries[key] ?? ''
  const setQuery = (next: string) => setQueries(now => ({ ...now, [key]: next }))

  const go = (path: string) => {
    pressed.current = true
    host.go(path)
  }

  return (
    <CommunityHostProvider value={{ ...host, go }}>
      {tabbed && titled && screen?.kind === 'place' && <PlaceHead view={screen.view} />}
      {tabbed && !host.failed && host.courses.length > 0 && <PlaceBar screen={screen} query={query} onQuery={setQuery} end={end} tabs={!titled} />}
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={key}
          className="sx-community-screen"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, transition: { duration: 0.09, ease: 'linear' } }}
        >
          <Standing scroll={() => keptFor(key).scroll} />
          <Screen screen={screen} end={end} titled={titled} kept={keptFor(key)} query={query} onQuery={setQuery} />
        </m.div>
      </AnimatePresence>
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

function Screen({ screen, end, titled, kept, query, onQuery }: { screen: CommunityScreen | null; end?: ReactNode; titled?: boolean; kept: KeptBrowse; query: string; onQuery: (next: string) => void }) {
  const { failed, courses } = useCommunity()
  if (screen === null) return <CommunityMissing what="Page" />
  if (trialLook() === 'tabs' && !failed && courses.length > 0) {
    if (screen.kind === 'place') {
      const Place = PLACES[screen.view]
      return <Place query={query} onQuery={onQuery} />
    }
    if (screen.kind === 'maker') return <MakerProfile id={screen.id} />
  }
  const b = trialLook() === 'b'
  if (screen.kind === 'place' && screen.view !== 'bundles') {
    const Place = screen.view === 'discover' ? (trialLook() === 'c' ? DiscoverC : b ? DiscoverB : DiscoverA) : screen.view === 'courses' ? (b ? AllCoursesB : AllCoursesA) : MakersPlace
    return (
      <>
        {titled && screen.view === 'discover' && <PlaceHead view={screen.view} />}
        <Place end={end} />
      </>
    )
  }
  if (screen.kind === 'maker' && !failed) {
    const Maker = b ? MakerPageB : MakerPageA
    return <Maker id={screen.id} />
  }
  if (screen.kind === 'place') {
    return (
      <>
        {titled && <PlaceHead view={screen.view} />}
        <CommunityBrowser view={screen.view} end={end} kept={kept} />
      </>
    )
  }
  if (failed) return <CommunityFailed />
  const Item = ITEM_PAGES[screen.kind]
  return <Item id={screen.id} />
}

/** The place's name and one line about it, centred over its list, in the shared page title's style (ui/page). */
function PlaceHead({ view }: { view: CommunityScreen extends infer S ? (S extends { kind: 'place'; view: infer V } ? V : never) : never }) {
  const place = COMMUNITY_PLACES.find(item => item.view === view)!
  return (
    <header className="sx-community-head">
      <h1 className="sx-page-name">{place.title}</h1>
      <p className="sx-page-lead">{place.lead}</p>
    </header>
  )
}
