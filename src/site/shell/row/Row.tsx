import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { routePreloadProps } from '../../frame/routePreload'
import type { NavigateOptions } from '../place'
import { PLACES } from '../placeList'
import { TheS } from '../TheS'
import { makeDivision, type Division, type Lean } from './division'
import { measure } from './fold'
import { makeHalves, type Halves, type Way } from './halves'
import { House } from './House'
import { lights } from './light'
import './row.css'
import './mark.css'

/** Home closed is only the S; open, the row between its halves; on a page, the row with the house beside it. */
export type RowState = 'closed' | 'open' | 'page'

/** Puts the bar that marks where you are under the one you are on. It glides there, except when the window changes. */
function placeMark(nav: HTMLElement): void {
  const here = nav.querySelector<HTMLElement>('[aria-current] > .sx-place-word')
  let left = 0
  for (let at = here; at && at !== nav; at = at.offsetParent as HTMLElement | null) left += at.offsetLeft
  const wide = here?.offsetWidth ?? 0
  if (here) nav.style.setProperty('--mark', `translateX(${left}px) scaleX(${wide / 100})`)
  nav.toggleAttribute('data-marked', Boolean(here))
}

/** Stands everything in its place at once, whatever was moving. */
function still(root: HTMLElement, put: () => void): void {
  root.dataset.still = ''
  put()
  void root.offsetWidth
  delete root.dataset.still
}

export interface RowProps {
  path: string
  /** Home is open, or left open under the page. */
  open: boolean
  onOpen: (open: boolean) => void
  onNavigate: (path: string, options?: NavigateOptions) => void
  /** For the workshop page: how far the house has divided, whatever is open. */
  held?: number
  /** For the workshop page: another way for the halves of the S to go. */
  way?: Way
}

/**
 * The S and the row of places: one thing over every page, which is never replaced and only changes. Library, Community and
 * Create never move. Closed, the row is folded behind the S; opened, the S stands apart at either end of it; on a page its
 * halves have gone to the corner and are the S again (halves.ts), the row has drawn in, and a ground of its own has
 * divided from it for the house (cell.ts).
 */
export function Row({ path, open, onOpen, onNavigate, held, way = 'strokes' }: RowProps) {
  const at: RowState = path !== '/' ? 'page' : open ? 'open' : 'closed'
  const root = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const layer = useRef<SVGSVGElement>(null)
  const division = useRef<Division | null>(null)
  const halves = useRef<Halves | null>(null)
  const goes = useRef(way)
  const was = useRef<RowState | null>(null)
  const marked = useRef(false)

  useLayoutEffect(() => {
    const el = root.current!
    const drawn = (division.current = makeDivision(el))
    const flying = (halves.current = makeHalves(el, layer.current!, () => goes.current))
    was.current = null
    const put = () => {
      const size = measure(el)
      if (size) drawn.size(size)
      placeMark(nav.current!)
    }
    still(el, put)
    if (typeof ResizeObserver === 'undefined') return () => {
      drawn.stop()
      flying.stop()
    }
    let size = `${el.offsetWidth} ${el.offsetHeight} ${nav.current!.offsetWidth}`
    const watch = new ResizeObserver(() => {
      const now = `${el.offsetWidth} ${el.offsetHeight} ${nav.current!.offsetWidth}`
      if (now === size) return
      size = now
      still(el, put)
    })
    watch.observe(el)
    watch.observe(nav.current!)
    return () => {
      watch.disconnect()
      drawn.stop()
      flying.stop()
    }
  }, [])

  useLayoutEffect(() => {
    const [from, el] = [was.current, nav.current!]
    was.current = at
    // Behind the S nobody sees it change.
    if (from !== at) {
      division.current!.to(at === 'page' ? 1 : 0, from === null || from === 'closed' ? 'once' : undefined)
      // The S that is closed on Home and the one in the corner are one whole S, which travels as one (travel.ts).
      halves.current!.to(at === 'page' ? 1 : 0, from === null || from === 'closed' || at === 'closed' ? 'once' : undefined)
    }
    // Under nothing before, it does not glide: it is there, and only comes into sight.
    el.toggleAttribute('data-first-mark', !marked.current)
    placeMark(el)
    marked.current = el.hasAttribute('data-marked')
  }, [at, path])

  useLayoutEffect(() => {
    if (held !== undefined) division.current!.hold(held)
  }, [held])

  useLayoutEffect(() => {
    goes.current = way
  }, [way])

  const press = (to: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(to, { open: true })
  }
  const lean = (lean: Lean) => () => division.current?.lean(lean)

  return (
    <>
    <div ref={root} className="sx-dock" data-at={at} data-testid="row">
      <nav ref={nav} className="sx-places" aria-label="Places" inert={at === 'closed' || undefined} {...lights}>
        <span className="sx-dock-ground" aria-hidden="true">
          <i data-piece="middle" />
          <i data-piece="right" />
          <svg className="sx-dock-left"><g><path /><g><path className="sx-dock-ear" d="M0.5 -1V14A14 14 0 0 0 -14 0V-1Z" /></g></g></svg>
        </span>
        <a
          href="/"
          className="sx-dock-house"
          aria-label="Home"
          title="Home"
          data-testid="place-home"
          inert={at !== 'page' || undefined}
          onClick={press('/')}
          onPointerEnter={event => event.pointerType === 'mouse' && lean('over')()}
          onPointerLeave={lean('none')}
          onPointerDown={lean('down')}
          onPointerUp={lean('none')}
          onPointerCancel={lean('none')}
        >
          <House />
        </a>
        <i className="sx-dock-light" aria-hidden="true" />
        <i data-slot="left" />
        {PLACES.map(place => (
          <a
            key={place.id}
            href={place.path}
            className="sx-place"
            aria-current={place.within.test(path) ? 'page' : undefined}
            data-testid={`place-${place.id}`}
            {...routePreloadProps(place.path)}
            onClick={press(place.path)}
          >
            <span className="sx-place-word">{place.label}</span>
          </a>
        ))}
        <i data-slot="right" />
        <i className="sx-place-mark" aria-hidden="true" />
      </nav>
      <button
        type="button"
        className="sx-home-mark"
        aria-label={open ? 'Close Home' : 'Open Home'}
        aria-expanded={open}
        data-testid="home-mark"
        inert={at === 'page' || undefined}
        onClick={() => onOpen(!open)}
      >
        <TheS grows />
      </button>
    </div>
    <svg ref={layer} className="sx-halves" aria-hidden="true" focusable="false">
      <path data-half="left" />
      <path data-half="right" />
      <g data-spark="">{[0, 1, 2, 3].map(i => <rect key={i} x={-1.5} y={-1.5} width={3} height={3} />)}</g>
    </svg>
    </>
  )
}
