import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, List, Moon, Sun } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import { applyColorMode, useShownTheme } from '../site/core/theme/colorMode'
import { logWarn } from '../site/core/log'
import { Sheet } from '../site/ui/sheet'
import { CapsuleControl } from '../site/ui/tabs'
import { usePhone } from '../site/ui/useMedia'
import { Authoring } from './Authoring'
import { authored, coursePages, exhibits, figures, type Exhibit } from './exhibits'
import { LivePage } from './LivePage'
import { STUDIES, type Study } from './studies'
import './showcase.css'

type Frame = 'desk' | 'phone'

/** The phone view is this same page in a real phone-sized window, so a phone's own layout is what shows. */
const INSIDE_PHONE = new URLSearchParams(window.location.search).get('view') === 'phone'

/** Which piece is being looked at: the last one whose top has passed the upper third of the window. */
function useCurrentPiece(ids: readonly string[], hung: boolean): string {
  const [current, setCurrent] = useState(ids[0] ?? '')
  useEffect(() => {
    if (!hung || typeof IntersectionObserver === 'undefined') return
    const showing = new Set<string>()
    const watcher = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) showing.add(entry.target.id)
        else showing.delete(entry.target.id)
      }
      const first = ids.find(id => showing.has(id))
      if (first) setCurrent(first)
    }, { rootMargin: '-20% 0px -65% 0px' })
    for (const id of ids) {
      const piece = document.getElementById(id)
      if (piece) watcher.observe(piece)
    }
    return () => watcher.disconnect()
  }, [ids, hung])
  return current
}

function PieceHead({ id, name, purpose, children }: { id: string; name: string; purpose: string; children?: React.ReactNode }) {
  return (
    <header className="sx-show-head">
      <div>
        <h3 id={`${id}-name`}>{name}</h3>
        <p>{purpose}</p>
      </div>
      {children}
    </header>
  )
}

function KindPiece({ exhibit, more }: { exhibit: Exhibit; more: readonly PageDoc[] }) {
  const pages = useMemo(() => [...exhibit.pages, ...more], [exhibit, more])
  const [at, setAt] = useState(0)
  const page = pages[at] ?? pages[0]!
  const step = (by: number) => setAt((at + by + pages.length) % pages.length)
  return (
    <article id={exhibit.id} className="sx-show-piece" aria-labelledby={`${exhibit.id}-name`} data-testid={`showcase-${exhibit.id}`}>
      <PieceHead id={exhibit.id} name={exhibit.name} purpose={exhibit.purpose}>
        {pages.length > 1 ? (
          <div className="sx-show-step" role="group" aria-label={`Examples of ${exhibit.name}`}>
            <button type="button" aria-label="Previous example" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" size={20} /></button>
            <span aria-live="polite">{at + 1} of {pages.length}</span>
            <button type="button" aria-label="Next example" onClick={() => step(1)}><ChevronRight aria-hidden="true" size={20} /></button>
          </div>
        ) : null}
      </PieceHead>
      <LivePage key={`${at}-${page.id}`} page={page} name={exhibit.name} />
      <Authoring page={authored(page)} declaration={exhibit.declaration} name={exhibit.name} />
    </article>
  )
}

function StudyPiece({ study }: { study: Study }) {
  const { View } = study
  return (
    <article id={study.id} className="sx-show-piece" aria-labelledby={`${study.id}-name`} data-testid={`showcase-${study.id}`}>
      <PieceHead id={study.id} name={study.name} purpose={study.purpose} />
      <div className="sx-show-study"><View /></div>
      <Authoring page={study.page} name={study.name} />
    </article>
  )
}

interface Shelf { name: string; about: string; pieces: { id: string; name: string }[] }

function Index({ shelves, current, onPick }: { shelves: Shelf[]; current: string; onPick: (id: string) => void }) {
  const list = useRef<HTMLElement>(null)
  useEffect(() => {
    const link = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (!list.current || !link) return
    const top = link.offsetTop - list.current.offsetTop
    if (top < list.current.scrollTop + 32) list.current.scrollTop = top - 64
    else if (top > list.current.scrollTop + list.current.clientHeight - 80) list.current.scrollTop = top - list.current.clientHeight + 112
  }, [current])
  return (
    <nav ref={list} className="sx-show-index" aria-label="Components">
      {shelves.map(shelf => (
        <div key={shelf.name}>
          <h2>{shelf.name}</h2>
          <ul>
            {shelf.pieces.map(piece => (
              <li key={piece.id}>
                <a href={`#${piece.id}`} aria-current={piece.id === current ? 'true' : undefined} onClick={event => {
                  event.preventDefault()
                  onPick(piece.id)
                }}>{piece.name}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** The page inside the phone, scrolled and lit from out here. Both pages come from the same address. */
function PhoneView({ piece, theme, onReady }: { piece: string; theme: 'light' | 'dark'; onReady: (phone: Window | null) => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [src] = useState(() => `${window.location.pathname}?view=phone&theme=${theme}#${piece}`)
  const light = () => {
    const page = frame.current?.contentDocument?.documentElement
    if (!page) return
    page.dataset.theme = theme
    page.style.colorScheme = theme
    page.style.background = ''
  }
  useEffect(light, [theme])
  return (
    <div className="sx-show-phone">
      <iframe ref={frame} src={src} title="Components on a phone" data-testid="showcase-phone" onLoad={() => {
        light()
        onReady(frame.current?.contentWindow ?? null)
      }} />
    </div>
  )
}

/** Straight there: a long glide would pass pieces that have not been drawn yet, and end in the wrong place. */
const scrollTo = (page: Window, id: string) => {
  page.document.getElementById(id)?.scrollIntoView({ block: 'start' })
  page.history.replaceState(null, '', `${page.location.pathname}${page.location.search}#${id}`)
}

export function Showcase() {
  const theme = useShownTheme()
  const phone = usePhone()
  const [frame, setFrame] = useState<Frame>('desk')
  const [listOpen, setListOpen] = useState(false)
  const [more, setMore] = useState<ReadonlyMap<string, PageDoc[]>>(new Map())
  const phonePage = useRef<Window | null>(null)
  const [picked, setPicked] = useState<string | null>(null)

  const { kinds, above, shelves, ids } = useMemo(() => {
    const kinds = exhibits()
    const above = figures()
    const shelves: Shelf[] = [
      { name: 'In Lessons', about: 'Every kind of page a lesson can use today.', pieces: kinds },
      { name: 'Above a Page', about: 'What can stand over any of them.', pieces: above },
      { name: 'Studies', about: 'Working ideas for what comes next. Not in lessons yet.', pieces: STUDIES },
    ]
    return { kinds, above, shelves, ids: shelves.flatMap(shelf => shelf.pieces.map(piece => piece.id)) }
  }, [])
  const inPhone = frame === 'phone' && !phone
  const passing = useCurrentPiece(ids, !inPhone)
  const current = inPhone ? picked ?? passing : passing

  useEffect(() => {
    let left = false
    import('../site/courses/realCourses').then(({ realCourses }) => {
      if (!left) setMore(coursePages(realCourses().values()))
    }, error => logWarn('courses', 'showcase.examples_missing', 'The Showcase could not load the examples from real courses.', { error: String(error) }))
    const asked = window.location.hash.slice(1)
    if (asked) document.getElementById(asked)?.scrollIntoView({ block: 'start' })
    return () => { left = true }
  }, [])

  const go = (id: string) => {
    setListOpen(false)
    setPicked(id)
    scrollTo(inPhone && phonePage.current ? phonePage.current : window, id)
  }
  const changeFrame = (next: Frame) => {
    setPicked(current)
    setFrame(next)
    // Back on the desk the page is where the phone was left.
    if (next === 'desk') requestAnimationFrame(() => document.getElementById(current)?.scrollIntoView({ block: 'start' }))
  }
  const themeButton = (
    <button type="button" className="sx-show-round" aria-label={theme === 'dark' ? 'Use Light' : 'Use Dark'} onClick={() => applyColorMode(theme === 'dark' ? 'light' : 'dark')}>
      {theme === 'dark' ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
    </button>
  )
  const index = <Index shelves={shelves} current={current} onPick={go} />

  return (
    <div className="sx-show" data-frame={inPhone ? 'phone' : 'desk'} data-inside={INSIDE_PHONE || undefined} data-testid="showcase">
      {phone ? (
        INSIDE_PHONE ? null : (
          <header className="sx-show-bar">
            <a href="./" aria-label="Open Syntax"><img src="./favicon.svg" alt="" width={32} height={32} /></a>
            <b>Components</b>
            {themeButton}
            <button type="button" className="sx-show-round" aria-label="All Components" onClick={() => setListOpen(true)}><List aria-hidden="true" size={20} /></button>
          </header>
        )
      ) : (
        <aside className="sx-show-side">
          <div className="sx-show-mark">
            <a href="./" aria-label="Open Syntax"><img src="./favicon.svg" alt="" width={36} height={36} /></a>
            {themeButton}
          </div>
          {index}
          <CapsuleControl<Frame>
            ariaLabel="Preview size"
            value={frame}
            onChange={changeFrame}
            choices={[{ value: 'desk', label: 'Desk' }, { value: 'phone', label: 'Phone' }]}
            testId="showcase-frame"
          />
        </aside>
      )}
      <main className="sx-show-wall">
        {inPhone ? <PhoneView piece={picked ?? passing} theme={theme} onReady={page => { phonePage.current = page }} /> : (
          <>
            <header className="sx-show-title">
              <h1>Components</h1>
              <p>Everything a Syntax lesson can be made of. Each one here is real, so try it.</p>
            </header>
            {shelves.map(shelf => (
              <section key={shelf.name} className="sx-show-shelf" aria-label={shelf.name}>
                <div className="sx-show-shelf-head"><h2>{shelf.name}</h2><p>{shelf.about}</p></div>
                {shelf.pieces === kinds || shelf.pieces === above
                  ? (shelf.pieces as Exhibit[]).map(exhibit => <KindPiece key={exhibit.id} exhibit={exhibit} more={(exhibit.declaration && more.get(exhibit.id)) || NONE} />)
                  : STUDIES.map(study => <StudyPiece key={study.id} study={study} />)}
              </section>
            ))}
          </>
        )}
      </main>
      {phone && !INSIDE_PHONE ? <Sheet open={listOpen} onClose={() => setListOpen(false)} title="Components" testId="showcase-list">{index}</Sheet> : null}
    </div>
  )
}

const NONE: readonly PageDoc[] = []
