import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SiteAccount } from '../account'
import { useAccountState } from '../account/accountState'
import { ProfileMenu, type ProfileMenuModel } from '../frame/ProfileMenu'
import { SyntaxWord } from '../components/SyntaxWord'
import type { RouteState } from '../frame/routeState'
import { InitialPicture } from '../profile/InitialPicture'
import { useShownPicture } from '../profile/profilePicture'
import { Search } from '../search/Search'
import type { Doing } from '../search/useDoings'
import { Slot } from '../slots/Part'
import { Marks, useMarks } from '../ui/mark/Marks'
import { quietFocus } from '../ui/quietFocus'
import { keepArrivalRoute } from '../welcome/returnPath'
import { BackArrow } from './BackArrow'
import { showAtEnd, useAtEnd } from './barEnd'
import { openHome, useHomeOpen, type NavigateOptions } from './place'
import { PLACES } from './placeList'
import { ShellMenu, type ShellMenuModel } from './ShellMenu'
import { TheS } from './TheS'

export interface ShellBarProps {
  route: RouteState
  account: SiteAccount | null
  menu: ShellMenuModel
  profileMenu: ProfileMenuModel
  doings: readonly Doing[]
  onNavigate: (path: string, options?: NavigateOptions) => void
  onBack: () => void
}

/** What stands at the start of the bar: nothing, the name (in a hand the arrow), or the S. */
export const startAt = (path: string, open: boolean) => (path !== '/' ? 'page' : open ? 'open' : 'closed')

/** What a page is called in the bar. */
function placeName(route: RouteState): string {
  if (route.settingsTab === 'courses') return 'Your Courses'
  return route.screenTitle
}

/**
 * On an open Home the name of Syntax, which closes it (in a hand the arrow does); on a page the S, which leads to the very
 * beginning. The Library, Community and Create have the S alone: the marked place says where you are. Every page further in
 * has the arrow and its own name as one button. Which of them is there is up to shell.css (`data-at`), so it is right
 * before anything is measured.
 */
function Start({ route, onNavigate, onBack }: Pick<ShellBarProps, 'route' | 'onNavigate' | 'onBack'>) {
  const start = useRef<HTMLDivElement>(null)
  const word = useRef<HTMLButtonElement>(null)
  const home = route.cleanPath === '/'
  const open = useHomeOpen()
  const at = startAt(route.cleanPath, open)
  const [[was, now], setWas] = useState([at, at])
  if (now !== at) setWas([now, at])
  const named = at === 'open'
  // Light crosses the name when Home opens, and not where it is only come back to.
  const [opened, setOpened] = useState(false)
  if (opened !== (named && (opened || was === 'closed'))) setOpened(!opened)
  // The row says where you are and leads everywhere from here, so there is nothing to go back from.
  // Create's steps have their own way back inside the page.
  const place = PLACES.some(place => place.path === route.cleanPath) || route.cleanPath.startsWith('/create/connect')
  useLayoutEffect(() => {
    const [el, name] = [start.current, word.current]
    if (!el || !name || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const [wide, wordWide] = [el.offsetWidth, name.offsetWidth]
      el.style.setProperty('--start-wide', `${wide}px`)
      el.style.setProperty('--word-wide', `${wordWide}px`)
    }
    const watch = new ResizeObserver(measure)
    measure()
    watch.observe(el)
    watch.observe(name)
    void el.offsetWidth
    delete el.dataset.still
    return () => watch.disconnect()
  }, [])
  const close = () => {
    openHome(false)
    quietFocus(document.querySelector<HTMLElement>('.sx-home-mark'))
  }
  const lines = useRef<HTMLSpanElement>(null)
  useMarks(start, lines, `${at} ${route.cleanPath}`)
  return (
    <div ref={start} className="sx-shell-start" data-marks="" data-at={at} data-from={was} data-place={place || undefined} data-still="">
      <i className="sx-start-ground" aria-hidden="true" />
      <button ref={word} type="button" className="sx-shell-word" data-mark-item="" aria-label="Syntax, Close Home" title="Close Home" data-testid="shell-word" inert={!named || undefined} onClick={close}>
        <span className="sx-word-window"><SyntaxWord glint={opened} /></span>
      </button>
      <a
        href="/"
        className="sx-shell-mark"
        data-active={!home || undefined}
        data-mark-item={!home ? '' : undefined}
        aria-label="Syntax"
        title="Start"
        data-testid={home ? undefined : 'shell-mark'}
        aria-hidden={home || undefined}
        inert={home || undefined}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          onNavigate('/', { open: false })
        }}
      >
        <TheS />
      </a>
      <BackArrow away={place || (home && !open)} name={home || place ? undefined : placeName(route)} onBack={home ? close : onBack} />
      <Marks ref={lines} />
    </div>
  )
}

/** To the sign-in screen, and back to this page once signed in. */
function signInFrom(path: string, onNavigate: ShellBarProps['onNavigate']) {
  keepArrivalRoute(path)
  onNavigate('/')
}

/** At one end the S and the way back, in the middle the row of places, at the other end search, the menu and you. */
export function ShellBar({
  route,
  account,
  menu,
  profileMenu,
  doings,
  onNavigate,
  onBack,
}: ShellBarProps) {
  const picture = useShownPicture(account)
  const { settled } = useAccountState()
  const home = route.cleanPath === '/'
  const tools = useRef<HTMLDivElement>(null)
  const lines = useRef<HTMLSpanElement>(null)
  useMarks(tools, lines, route.cleanPath)
  // Another page is another place: nothing stays open over it.
  useEffect(() => () => showAtEnd(null), [route.cleanPath])
  return (
    <header className="sx-shell-bar" data-testid="shell-bar">
      <Start route={route} onNavigate={onNavigate} onBack={onBack} />
      <div ref={tools} className="sx-shell-tools sx-notch" data-marks="">
        <Marks ref={lines} />
        {account ? (
          <>
            <Search path={route.cleanPath} doings={doings} onNavigate={onNavigate} />
            <Slot id="frame.bar.end@1" model={{}} className="sx-bar-end-slot" />
            <ShellMenu menu={menu} onNavigate={onNavigate} />
            <ProfileMenu
              {...profileMenu}
              account={account}
              path={route.cleanPath}
              onNavigate={onNavigate}
              ariaLabel="Profile"
              picture={
                picture.kind === 'photo' ? (
                  <img src={picture.url} alt="" className="sx-profile-avatar" />
                ) : (
                  <InitialPicture name={account?.displayName ?? 'Syntax'} />
                )
              }
            />
          </>
        ) : (
          settled && (
            <button type="button" className="sx-shell-sign-in" data-mark-item="" data-testid="shell-sign-in" onClick={() => signInFrom(route.cleanPath, onNavigate)}>
              Sign In
            </button>
          )
        )}
      </div>
    </header>
  )
}
