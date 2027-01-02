import { useLayoutEffect, useRef, type RefObject } from 'react'
import { routePreloadProps } from '../../frame/routePreload'
import { useMedia } from '../../ui/useMedia'
import { HAND } from '../hand'
import type { NavigateOptions } from '../place'
import { PLACES } from '../placeList'
import { TheS } from '../TheS'
import { useFinger } from './finger'
import { placeOfHalves } from './fold'
import { useHomeAsLeft } from './homeAsLeft'
import { House } from './House'
import '../../ui/line/line.css'
import './row.css'
import './mark.css'

export interface RowProps {
  path: string
  open: boolean
  onOpen: (open: boolean) => void
  onNavigate: (path: string, options?: NavigateOptions) => void
}

function under(place: HTMLElement): string {
  const room = parseFloat(getComputedStyle(place).getPropertyValue('padding-left')) || place.offsetWidth * 0.2
  return `translateX(${place.offsetLeft + room}px) scaleX(${(place.offsetWidth - 2 * room) / 100})`
}

/** In a hand the one line slides to the place that is lit, and only from another one. */
function useLine(row: RefObject<HTMLElement | null>, lit: string | undefined, hand: boolean) {
  const was = useRef<string>(undefined)
  // Where it stands under each place. They only move when the row changes width, so a press has nothing to measure.
  const spots = useRef(new Map<string, string>())
  useLayoutEffect(() => {
    if (!hand || typeof ResizeObserver === 'undefined') return spots.current.clear()
    const sizes = new ResizeObserver(() => {
      for (const place of row.current?.querySelectorAll<HTMLElement>('[data-place]') ?? []) spots.current.set(place.dataset.place!, under(place))
      const line = row.current?.querySelector<HTMLElement>('.sx-row-line')
      const spot = was.current && spots.current.get(was.current)
      if (!line || !spot || line.style.transform === spot) return
      line.style.transitionProperty = 'opacity'
      line.style.transform = spot
    })
    sizes.observe(row.current!)
    return () => sizes.disconnect()
  }, [row, hand])
  useLayoutEffect(() => {
    const line = row.current?.querySelector<HTMLElement>('.sx-row-line')
    if (!line) return
    // On to another place it slides; away from all of them it goes where it is.
    line.style.transitionProperty = was.current ? '' : 'opacity'
    was.current = lit
    const place = lit && row.current!.querySelector<HTMLElement>(`[data-place="${lit}"]`)
    if (!place) return
    line.style.transform = spots.current.get(lit) ?? under(place)
  }, [row, lit, hand])
}

/**
 * The S and the row of places, over every page. Home closed is only the S; open, the row between its halves; on a page,
 * the row with the house beside it. `data-home` is how Home is, or how it was left under the page. In a hand the row
 * stands under the thumb and answers the finger itself (finger.ts).
 */
export function Row({ path, open, onOpen, onNavigate }: RowProps) {
  const at = path !== '/' ? 'page' : open ? 'open' : 'closed'
  const home = useHomeAsLeft(at !== 'page', open)
  const hand = useMedia(HAND)
  const root = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    // Its places are worked out in the numbers of this window, so in another one they are worked out again, with nothing seen to move.
    const put = () => {
      const places = placeOfHalves(el)
      if (!places.length) return
      el.dataset.still = ''
      for (const [name, place] of places) el.style.setProperty(name, place)
      window.requestAnimationFrame(() => delete el.dataset.still)
    }
    // The observer below says so before the first picture, once the page is laid out anyway.
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(put)
    if (sizes) sizes.observe(row.current!)
    else put()
    // On a phone the height changes with every scroll, as the browser's own bar comes and goes, and nothing here moves with it.
    let wide = window.innerWidth
    const resized = () => {
      if (hand && window.innerWidth === wide) return
      wide = window.innerWidth
      put()
    }
    window.addEventListener('resize', resized)
    return () => {
      window.removeEventListener('resize', resized)
      sizes?.disconnect()
    }
  }, [hand])

  const { pressed, press, follow } = useFinger(row, path, id => {
    const to = PLACES.find(place => place.id === id)?.path ?? '/'
    if (!hand) onNavigate(to, { open: true })
    // Pressed where you already are: back to the top, as on every phone.
    else if (to === path) window.scrollTo({ top: 0, behavior: 'smooth' })
    // The next frame shows the place lit; its page is built after it.
    else requestAnimationFrame(() => window.setTimeout(() => onNavigate(to, { open: true })))
    return hand && to !== path
  })
  const here = PLACES.find(place => place.within.test(path))?.id ?? (hand && path.startsWith('/course/') ? 'library' : undefined)
  const lit = hand ? pressed ?? here : here
  useLine(row, lit, hand)

  return (
    <div ref={root} className="sx-dock" data-at={at} data-home={home} data-testid="row">
      <nav ref={row} className="sx-places" data-here={lit ? '' : undefined} aria-label="Places" inert={at === 'closed' || undefined} {...(hand && follow)}>
        <a href="/" className="sx-dock-house" data-place="home" data-line={hand ? undefined : ''} data-lit={lit === 'home' || undefined} aria-label="Home" title="Home" data-testid="place-home" draggable={false} inert={at !== 'page' || undefined} onClick={press('home')}>
          <span className="sx-dock-ground sx-notch" aria-hidden="true" />
          <House />
        </a>
        <span className="sx-dock-ground sx-notch" aria-hidden="true" />
        <span className="sx-dock-ground sx-dock-wide sx-notch" aria-hidden="true" />
        <i data-slot="left" />
        {PLACES.map(place => (
          <a
            key={place.id}
            href={place.path}
            className="sx-place"
            data-place={place.id}
            data-line={hand ? undefined : ''}
            data-lit={lit === place.id || undefined}
            aria-current={here === place.id ? 'page' : undefined}
            data-testid={`place-${place.id}`}
            draggable={false}
            {...routePreloadProps(place.path)}
            onClick={press(place.id)}
          >
            {place.label}
          </a>
        ))}
        <i data-slot="right" />
        {hand && <i className="sx-row-line" data-on={lit ? '' : undefined} aria-hidden="true" />}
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
  )
}
