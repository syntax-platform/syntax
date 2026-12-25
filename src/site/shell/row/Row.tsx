import { useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { routePreloadProps } from '../../frame/routePreload'
import type { SiteAccount } from '../../account'
import { useMedia } from '../../ui/useMedia'
import { YourPicture } from '../../profile/YourPicture'
import { HAND } from '../hand'
import type { NavigateOptions } from '../place'
import { PLACES } from '../placeList'
import { TheS } from '../TheS'
import { placeHalves } from './fold'
import { House } from './House'
import { Tabs } from './Tabs'
import '../../ui/line/line.css'
import './row.css'
import './mark.css'

export interface RowProps {
  path: string
  open: boolean
  account: SiteAccount | null
  onOpen: (open: boolean) => void
  onNavigate: (path: string, options?: NavigateOptions) => void
}

/**
 * The S and the row of places, over every page. Home closed is only the S; open, the row between its halves; on a page,
 * the row with the house beside it. In a hand the places are tabs, always there, and the S of an open Home goes to the
 * middle of them. `data-home` is how Home is, or how it was left under the page.
 */
export function Row({ path, open, account, onOpen, onNavigate }: RowProps) {
  const at = path !== '/' ? 'page' : open ? 'open' : 'closed'
  const [home, setHome] = useState(at === 'closed' ? 'closed' : 'open')
  if (at !== 'page' && home !== at) setHome(at)
  const hand = useMedia(HAND)
  const root = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const put = () => {
      el.dataset.still = ''
      placeHalves(el)
      void el.offsetWidth
      delete el.dataset.still
    }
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
    sizes?.observe(el.querySelector('.sx-places, .sx-corner')!)
    return () => {
      window.removeEventListener('resize', resized)
      sizes?.disconnect()
    }
  }, [hand])

  // In a hand the bar moves with the browser's own, so where the S goes is read again as it sets out.
  useLayoutEffect(() => {
    if (hand) placeHalves(root.current!)
  }, [hand, open])
  const you = useMemo(() => account && <YourPicture account={account} />, [account])

  const press = (to: string) => (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(to, { open: true })
  }

  return (
    <div ref={root} className="sx-dock" data-at={at} data-home={home} data-testid="row">
      {hand ? (
        <>
          <i className="sx-corner" />
          <Tabs path={path} open={open} you={you} onNavigate={onNavigate} />
        </>
      ) : (
        <nav className="sx-places" aria-label="Places" inert={at === 'closed' || undefined}>
          <a href="/" className="sx-dock-house" data-line="" aria-label="Home" title="Home" data-testid="place-home" inert={at !== 'page' || undefined} onClick={press('/')}>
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
              data-line=""
              aria-current={place.within.test(path) ? 'page' : undefined}
              data-testid={`place-${place.id}`}
              {...routePreloadProps(place.path)}
              onClick={press(place.path)}
            >
              {place.label}
            </a>
          ))}
          <i data-slot="right" />
        </nav>
      )}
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
