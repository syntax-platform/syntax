// The Dev page: everything a builder of Syntax needs while running it, one press away. It has the whole window.
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BookOpen, Layers, LayoutDashboard, ScrollText, Search, SlidersHorizontal } from 'lucide-react'
import { SiteToaster } from '../../../notice/SiteToaster'
import { LogView, useLogs } from '../../../logs/LogView'
import { BackDrawing } from '../../../shell/BackArrow'
import { pressLink } from '../../../ui/page'
import { PageWait } from '../../../ui/loading'
import { StateBlock } from '../../../ui/state'
import { useTwoPanes } from '../../../ui/panes'
import { leaveBoot } from '../../boot'
import { usePageEscape } from '../../escape'
import { logError, setLogRoute } from '../../log'
import { useNoBar } from '../../theme/colorMode'
import { whenIdle } from '../../whenIdle'
import { DEV_PLACES, type DevPlace, type DevTab } from './devPlace'
import { DevContext, type DevDo } from './devParts'
import { Overview } from './Overview'
import { Setup } from './Setup'
import '../../../frame/frame.css'
import '../../../shell/backArrow.css'
import './devPage.css'

// These know every lesson type or every course, so the page opens before them.
const loadStates = () => import('./States')
const loadCourses = () => import('./Courses')
const loadFinder = () => import('./Finder')
const States = lazy(loadStates)
const Courses = lazy(loadCourses)
const Finder = lazy(loadFinder)

const ICONS = { overview: LayoutDashboard, states: Layers, courses: BookOpen, setup: SlidersHorizontal, logs: ScrollText } satisfies Record<DevTab, unknown>

export default function DevPage({ path, place, onNavigate, onLeave }: { path: string; place: DevPlace; onNavigate: DevDo['go']; onLeave: () => void }) {
  const wide = useTwoPanes()
  const [finding, setFinding] = useState(false)
  const { label, path: home } = DEV_PLACES.find(({ value }) => value === place.tab)!
  const wrong = useLogs().filter(entry => entry.level === 'warn' || entry.level === 'error').length
  useNoBar()

  useEffect(() => void leaveBoot(), [])
  useEffect(() => { document.title = `${label} · Dev` }, [label])
  useEffect(() => setLogRoute(path), [path])
  useEffect(() => whenIdle(() => void Promise.all([loadStates(), loadCourses(), loadFinder()])), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      event.preventDefault()
      setFinding(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // One course or log on a small screen is a screen of its own: its way back is to the list, as far down as it was.
  const inside = place.id !== null && !wide && (place.tab === 'courses' || place.tab === 'logs')
  const depths = useRef(new Map<string, number>())
  const go = useCallback<DevDo['go']>((to, options) => {
    depths.current.set(path, window.scrollY)
    onNavigate(to, options)
    window.setTimeout(() => window.scrollTo({ top: 0 }))
  }, [path, onNavigate])
  const course = place.made ? path.replace(/\/made\/?$/, '') : null
  const stepBack = () => {
    const to = course ?? home
    onNavigate(to)
    window.setTimeout(() => window.scrollTo({ top: depths.current.get(to) ?? 0 }))
  }
  const back = inside || course
  usePageEscape(back ? stepBack : onLeave)
  const shared = useMemo(() => ({ path, wide, go }), [path, wide, go])

  return (
    <DevContext.Provider value={shared}>
      <div className="dv" data-testid="page-dev" data-dev-page="syntax-dev-page">
        <a href="#dev-content" className="sx-skip-link">Skip to content</a>
        <header className="dv-bar">
          <button type="button" className="sx-back dv-leave" data-testid="dev-leave" title={back ? undefined : 'Leave Dev (Ctrl .)'} onClick={back ? stepBack : onLeave}>
            <BackDrawing />{course ? 'Course' : inside ? label : 'Leave'}
          </button>
          {!wide && !inside && <span className="dv-bar-name" aria-hidden="true">{label}</span>}
          <button type="button" className="dv-find" aria-label="Search" title="Search (⌘K)" data-testid="dev-find" onClick={() => setFinding(true)}>
            <Search size={20} strokeWidth={2.1} aria-hidden="true" />
          </button>
        </header>
        <nav className="dv-places" aria-label="Dev">
          {DEV_PLACES.map(({ value, label, path: to }) => {
            const Icon = ICONS[value]
            return (
              <a key={value} href={to} aria-current={value === place.tab ? 'page' : undefined} data-testid={`dev-place-${value}`} onClick={event => pressLink(event, () => { if (path !== to) go(to) })}>
                <span className="dv-place-face">
                  <Icon size={21} strokeWidth={2} aria-hidden="true" />
                  {label}
                  {value === 'logs' && wrong > 0 && <b>{wrong}<span className="sx-sr-only"> warnings and errors</span></b>}
                </span>
              </a>
            )
          })}
        </nav>
        <main id="dev-content" className="dv-sheet" tabIndex={-1}>
          <h1 className="sx-sr-only">{label}</h1>
          <Broken key={place.tab}>
            <Suspense fallback={<PageWait label={`Opening ${label}`} />}>
              <div className="dv-place" key={place.tab}>
                {place.tab === 'overview' && <Overview />}
                {place.tab === 'states' && <States group={place.id} />}
                {place.tab === 'courses' && <Courses id={place.id} made={place.made === true} />}
                {place.tab === 'setup' && <Setup id={place.id} />}
                {place.tab === 'logs' && <LogView openId={place.id} onOpen={id => go(id ? `/dev/logs/${id}` : '/dev/logs', { replace: wide })} />}
              </div>
            </Suspense>
          </Broken>
        </main>
        <SiteToaster foot="calc(72px + env(safe-area-inset-bottom, 0px))" />
        {finding && <Suspense fallback={null}><Finder onClose={() => setFinding(false)} /></Suspense>}
      </div>
    </DevContext.Provider>
  )
}

/** One place that breaks says so, and the others still open. */
class Broken extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError = (error: Error) => ({ error })
  override componentDidCatch(error: Error) {
    logError('dev', 'dev.place_broke', 'A place of the Dev page broke.', { error: error.stack ?? error.message })
  }
  override render() {
    if (!this.state.error) return this.props.children
    return <div className="dv-alone"><StateBlock art="failed" title="This Place Broke" description={this.state.error.message} primaryAction={{ label: 'Try Again', onClick: () => this.setState({ error: null }) }} /></div>
  }
}
