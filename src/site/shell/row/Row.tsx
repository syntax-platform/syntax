import { useLayoutEffect, useRef, type RefObject } from 'react'
import { routePreloadProps } from '../../frame/routePreload'
import { useMedia } from '../../ui/useMedia'
import { HAND } from '../hand'
import type { NavigateOptions } from '../place'
import { PLACES } from '../placeList'
import { LowerHalf, TheS } from '../TheS'
import { useFinger } from './finger'
import { placeRow } from './fold'
import './row.css'
import './mark.css'

export interface RowProps {
  path: string
  open: boolean
  onOpen: (open: boolean) => void
  onNavigate: (path: string, options?: NavigateOptions) => void
}

const top = (path: string) =>
  (path === '/' ? document.querySelector('.sx-home-scroll') : window)?.scrollTo({ top: 0, behavior: 'smooth' })

/** The one line under the names. It goes from name to name, and with nothing to stand under it closes where it stood. */
function useLine(row: RefObject<HTMLElement | null>, here: string | undefined) {
  const closed = useRef(-Infinity)
  useLayoutEffect(() => {
    if (!here) return
    const line = row.current!.querySelector<HTMLElement>('.sx-row-line')!
    line.dataset.under = here
    // Once it has closed it opens under its name, and does not come from the one it stood under before.
    line.toggleAttribute('data-anew', performance.now() - closed.current > 400)
    closed.current = Infinity
    return () => { closed.current = performance.now() }
  }, [row, here])
}

/**
 * The S and the row of places, over every page. Home closed is only the S, large; from then on it stands open round the
 * names. On a computer there is room for the name Home, so nothing of it changes from place to place but the line. A hand
 * has no such room: on a page the S closes at the start of the names, and is itself the way to Home.
 */
export function Row({ path, open, onOpen, onNavigate }: RowProps) {
  const at = path !== '/' ? 'page' : open ? 'open' : 'closed'
  const hand = useMedia(HAND)
  const root = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const put = () => placeRow(root.current!)
    put()
    // On a phone the height changes with every scroll, as the browser's own bar comes and goes, and nothing here moves with it.
    let wide = window.innerWidth
    const resized = () => {
      if (hand && window.innerWidth === wide) return
      wide = window.innerWidth
      put()
    }
    window.addEventListener('resize', resized)
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(put)
    sizes?.observe(row.current!)
    return () => {
      window.removeEventListener('resize', resized)
      sizes?.disconnect()
    }
  }, [hand])

  const { pressed, press, follow } = useFinger(row, path, id => {
    const to = PLACES.find(place => place.id === id)?.path ?? '/'
    // Pressed where you already are: back to the top, as on every phone.
    if (to === path) top(path)
    else if (!hand) onNavigate(to, { open: true })
    // The next frame shows the place lit; its page is built after it.
    else requestAnimationFrame(() => window.setTimeout(() => onNavigate(to, { open: true })))
    return hand && to !== path
  })
  const home = path === '/'
  const here = PLACES.find(place => place.within.test(path))?.id ?? (hand && path.startsWith('/course/') ? 'library' : home && !hand ? 'home' : undefined)
  useLine(row, here)
  const link = (id: string) => ({
    'data-place': id,
    'data-lit': pressed === id || undefined,
    'aria-current': here === id ? ('page' as const) : undefined,
    'data-testid': `place-${id}`,
    draggable: false,
    onClick: press(id),
  })

  return (
    <div ref={root} className="sx-dock" data-at={at} data-testid="row">
      <nav ref={row} className="sx-places" aria-label="Places" inert={at === 'closed' || undefined} {...(hand && follow)}>
        <span className="sx-dock-ground sx-notch" aria-hidden="true" />
        <i data-slot="left" />
        <a href="/" className="sx-place-home" aria-label="Home" inert={(hand && home) || undefined} {...link('home')}>
          {hand ? <LowerHalf /> : 'Home'}
        </a>
        {PLACES.map(place => (
          <a key={place.id} href={place.path} className="sx-place" {...routePreloadProps(place.path)} {...link(place.id)}>
            {place.label}
          </a>
        ))}
        <i data-slot="right" />
        <i className="sx-row-line" data-on={here ? '' : undefined} aria-hidden="true"><i /></i>
      </nav>
      {/* On a page its two halves are one more way to Home, for a mouse: the keyboard has the name between them. */}
      <button
        type="button"
        className="sx-home-mark"
        aria-label={open ? 'Close Home' : 'Open Home'}
        aria-expanded={open}
        data-testid="home-mark"
        aria-hidden={at === 'page' || undefined}
        tabIndex={at === 'page' ? -1 : undefined}
        onClick={() => (at === 'page' ? onNavigate('/', { open: true }) : onOpen(!open))}
      >
        <TheS grows />
      </button>
    </div>
  )
}
