import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Link } from 'wouter'
import { getChannel } from '../core/channel'
import { useShownTheme } from '../core/theme/colorMode'
import { builder } from '../maker/person'
import { MakerName } from '../maker/MakerName'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Banner } from './banner/Banner'
import { BannerLine } from './banner/BannerLine'
import { labelOf, shortLabelOf } from './banner/choose'
import { isBetaChange, isLarge, type Change, type ChangePoint } from './changes'
import { dayName } from './day'

/** Whether to say that a version is only on Beta: only Stable has versions it does not have yet. */
export const onlyOnBeta = (change: Change, channel = getChannel()) => channel === 'stable' && isBetaChange(change)

/** "24 December · Made by @jacubDev" */
export function UpdateMeta({ change }: { change: Change }) {
  return (
    <p className="sx-news-meta">
      <time dateTime={change.date}>{dayName(change.date)}</time>
      {onlyOnBeta(change) && !labelOf(change).includes('Beta') && <span data-testid="whats-new-beta">Beta</span>}
      {change.by && change.by.length > 0 && (
        <span data-testid="whats-new-by">
          Made by {change.by.map((name, i) => <span key={name}>{i > 0 && (i === change.by!.length - 1 ? ' and ' : ', ')}<MakerName person={builder(name)} /></span>)}
        </span>
      )}
    </p>
  )
}

/** Its banner, with the real app in it by day or by night, as the page is. `numbered` sets its version in the place. */
export function UpdateBanner({ change, large = isLarge(change), titled, numbered }: { change: Change; large?: boolean; titled?: boolean; numbered?: boolean }) {
  const dark = useShownTheme() === 'dark'
  const { picture } = change
  const of = numbered ? { ...change, banner: { ...change.banner, word: shortLabelOf(change) } } : change
  return <Banner of={of} large={large} titled={titled} screens={picture && [{ src: dark ? picture.night : picture.day, phone: picture.phone }]} />
}

/** From Stable to Beta, for what is only there. */
function TryBeta({ change, onTryBeta }: { change: Change; onTryBeta?: () => void }) {
  if (!onTryBeta || !isBetaChange(change)) return null
  return (
    <button type="button" className="sx-news-link" data-testid="whats-new-try-beta" onClick={onTryBeta}>
      Try It on Beta
    </button>
  )
}

/** One version: its banner, which opens to what changed. */
export function UpdateRow({ change, open, onTryBeta }: { change: Change; open?: boolean; onTryBeta?: () => void }) {
  return (
    <li data-testid="whats-new-update" data-version={change.version}>
      <details open={open}>
        <summary>
          <UpdateBanner change={change} titled={!change.banner?.word} />
          <BannerLine of={change} name={change.name} beta={onlyOnBeta(change)} />
        </summary>
        <div className="sx-deck-more">
          <UpdateMeta change={change} />
          <UpdateChanges change={change} />
          <TryBeta change={change} onTryBeta={onTryBeta} />
        </div>
      </details>
    </li>
  )
}

/** One version told in full: its name in the middle, who made it and when, then what changed. */
export function UpdateTold({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <>
      <div className="sx-news-who">
        <h2 className="sx-news-name">{change.name}</h2>
        <UpdateMeta change={change} />
      </div>
      <UpdateChanges change={change} onGo={onGo} />
    </>
  )
}

/** An earlier one that was missed too, as one line that opens: its place, which it is, and its name. */
export function UpdateLine({ change, onGo }: { change: Change; onGo?: () => void }) {
  return (
    <li data-testid="whats-new-update" data-version={change.version}>
      <details className="sx-news-line">
        <summary>
          <span className="sx-news-line-place"><Banner of={change} /></span>
          <span className="sx-news-line-words">
            <strong>{change.name}</strong>
            <span>{[shortLabelOf(change), dayName(change.date)].filter(Boolean).join(' · ')}</span>
          </span>
          <ChevronDown size={20} strokeWidth={2.2} aria-hidden="true" />
        </summary>
        <UpdateChanges change={change} onGo={onGo} />
      </details>
    </li>
  )
}

/** What changed: the few things that matter, each with its picture, and the small fixes folded away under them. */
export function UpdateChanges({ change, onGo }: { change: Change; onGo?: () => void }) {
  const { intro, changes, fixes = [] } = change
  const list = <ul className="sx-news-fix-list">{fixes.map(fix => <li key={fix}>{fix}</li>)}</ul>
  return (
    <div className="sx-news-changes">
      {intro && <Short className="sx-news-intro">{intro}</Short>}
      {changes.length > 0 && <ul>{changes.map(point => <li key={point.title}><Point point={point} onGo={onGo} /></li>)}</ul>}
      {fixes.length > 0 && (changes.length > 0 ? (
        <details className="sx-news-fixes" data-testid="whats-new-fixes">
          <summary>{fixes.length} Small {fixes.length === 1 ? 'Fix' : 'Fixes'}<ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" /></summary>
          {list}
        </details>
      ) : list)}
    </div>
  )
}

/**
 * Words that take two lines at most. Written updates always fit (npm run whats-new -- check), so this is for those told by
 * their commits: what is cut off ends in "…", and only then is it a button, which opens the rest.
 */
function Short({ className, picture, name, children }: { className: string; picture?: ReactNode; name?: ReactNode; children: string }) {
  const words = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const el = words.current
    if (!el || open || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1))
    watch.observe(el)
    return () => watch.disconnect()
    // A button has words of its own to watch, so becoming one starts again.
  }, [open, cut, children])
  const inside = <>{picture}<span className="sx-news-point-words">{name}<span ref={words} className="sx-news-short" data-open={open || undefined}>{children}</span></span></>
  if (!cut) return <div className={className}>{inside}</div>
  return (
    <button type="button" className={className} aria-expanded={open} data-testid="whats-new-rest" onClick={() => setOpen(!open)}>
      {inside}
      <ChevronDown className="sx-news-rest-arrow" size={18} strokeWidth={2.2} aria-hidden="true" />
    </button>
  )
}

function Point({ point: { title, text, to, art }, onGo }: { point: ChangePoint; onGo?: () => void }) {
  const picture = art && <span className="sx-news-point-picture"><LessonPicture lesson={{ id: title, hue: art.on, art: `sculpted:${art.shape}` }} /></span>
  const name = <strong>{title}</strong>
  if (!to && text) return <Short className="sx-news-point" picture={picture} name={name}>{text}</Short>
  const inside = <>{picture}<span className="sx-news-point-words">{name}{text && <span>{text}</span>}</span></>
  return to ? (
    <Link className="sx-news-point" href={to} onClick={onGo}>{inside}<ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" /></Link>
  ) : <div className="sx-news-point">{inside}</div>
}
