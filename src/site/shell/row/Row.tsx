import { useLayoutEffect, useRef, type MouseEvent } from 'react'
import { routePreloadProps } from '../../frame/routePreload'
import type { NavigateOptions } from '../place'
import { PLACES } from '../placeList'
import { EDGE, Half, HALVES, Ink, LooseHalves, TheS } from '../TheS'
import { Marks, useMarks } from '../../ui/mark/Marks'
import { makeDivision, type Division, type Lean } from './division'
import { measure } from './fold'
import { makeHalves, type Halves } from './halves'
import { House } from './House'
import './row.css'
import './mark.css'

/** Home closed is only the S; open, the row between its halves; on a page, the row with the house beside it. */
export type RowState = 'closed' | 'open' | 'page'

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
}

/**
 * The S and the row of places: one thing over every page, which is never replaced and only changes. Library, Community and
 * Create never move. Closed, the row is folded behind the S; opened, the S stands apart at either end of it; on a page its
 * halves have gone to the corner and are the S again (halves.ts), the row has drawn in, and a ground of its own has
 * divided from it for the house (cell.ts).
 */
export function Row({ path, open, onOpen, onNavigate, held }: RowProps) {
  const at: RowState = path !== '/' ? 'page' : open ? 'open' : 'closed'
  const root = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const division = useRef<Division | null>(null)
  const halves = useRef<Halves | null>(null)
  const was = useRef<RowState | null>(null)
  const lines = useRef<HTMLSpanElement>(null)
  const house = useRef<HTMLAnchorElement>(null)
  const houseLines = useRef<HTMLSpanElement>(null)
  const marks = useMarks(nav, lines, `${path} ${at}`)
  useMarks(house, houseLines, at)

  useLayoutEffect(() => {
    const el = root.current!
    const drawn = (division.current = makeDivision(el))
    const flying = (halves.current = makeHalves(el, layer.current!))
    was.current = null
    const put = () => {
      const size = measure(el)
      if (size) drawn.size(size)
      flying.measure()
      marks.current?.choose(true)
    }
    still(el, put)
    if (typeof ResizeObserver === 'undefined') return () => {
      drawn.stop()
      flying.stop()
    }
    const navEl = nav.current!
    let size = `${el.offsetWidth} ${el.offsetHeight} ${navEl.offsetWidth}`
    const watch = new ResizeObserver(() => {
      const now = `${el.offsetWidth} ${el.offsetHeight} ${navEl.offsetWidth}`
      if (now === size) return
      size = now
      still(el, put)
    })
    watch.observe(el)
    watch.observe(navEl)
    // Cache resting geometry once the dock settles after opening Home, so the next page press avoids forced layout.
    const onSettled = (event: TransitionEvent) => {
      if (event.target === navEl && event.propertyName === 'transform' && el.dataset.at === 'open') {
        flying.measure()
      }
    }
    navEl.addEventListener('transitionend', onSettled)
    return () => {
      navEl.removeEventListener('transitionend', onSettled)
      watch.disconnect()
      drawn.stop()
      flying.stop()
    }
  }, [marks])

  useLayoutEffect(() => {
    const from = was.current
    was.current = at
    // Behind the S nobody sees it change.
    if (from !== at) {
      // The S that is closed on Home and the one in the corner are one whole S, which travels as one (travel.ts).
      const leaves = halves.current!.to(at === 'page' ? 1 : 0, from === null || from === 'closed' || at === 'closed' ? 'once' : undefined)
      // Its place in the row divides into the house's, once it has left.
      division.current!.to(at === 'page' ? 1 : 0, from === null || from === 'closed' ? 'once' : { after: at === 'page' ? leaves : 0 })
    }
  }, [at])

  useLayoutEffect(() => {
    if (held !== undefined) division.current!.hold(held)
  }, [held])

  const press = (to: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(to, { open: true })
  }
  const lean = (lean: Lean) => () => division.current?.lean(lean)

  return (
    <>
    <div ref={root} className="sx-dock" data-at={at} data-testid="row">
      <nav ref={nav} className="sx-places" aria-label="Places" inert={at === 'closed' || undefined} data-marks="">
        <span className="sx-dock-ground" aria-hidden="true">
          <i data-piece="middle" />
          <i data-piece="right" />
          <svg className="sx-dock-left"><g><path /><g><path className="sx-dock-ear" d="M0.5 -1V14A14 14 0 0 0 -14 0V-1Z" /></g></g></svg>
        </span>
        <a
          ref={house}
          href="/"
          className="sx-dock-house"
          data-marks=""
          data-mark-item=""
          data-mark-inset="4"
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
          <Marks ref={houseLines} />
        </a>
        <i data-slot="left" />
        {PLACES.map(place => (
          <a
            key={place.id}
            href={place.path}
            className="sx-place"
            data-mark-item=""
            aria-current={place.within.test(path) ? 'page' : undefined}
            data-testid={`place-${place.id}`}
            {...routePreloadProps(place.path)}
            onClick={press(place.path)}
          >
            <span className="sx-place-word">{place.label}</span>
          </a>
        ))}
        <i data-slot="right" />
        <Marks ref={lines} />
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
    <div ref={layer} className="sx-halves" aria-hidden="true">
      {HALVES.map(side => (
        <span key={side} className="sx-halves-end" data-end={side}>
          <span className="sx-s"><span className="sx-s-edge"><Half side={side} reach={EDGE} /></span><Ink side={side} /></span>
        </span>
      ))}
      <LooseHalves />
    </div>
    </>
  )
}
