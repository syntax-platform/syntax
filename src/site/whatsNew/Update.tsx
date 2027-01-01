import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Link } from 'wouter'
import { getChannel } from '../core/channel'
import { useShownTheme } from '../core/theme/colorMode'
import { officialCourses } from '../courses'
import { builder } from '../maker/person'
import { MakerName } from '../maker/MakerName'
import { LessonPicture } from '../pixelCards/LessonTile'
import { Banner } from './banner/Banner'
import { BannerLine } from './banner/BannerLine'
import { labelOf, shortLabelOf } from './banner/choose'
import { isBetaChange, isLarge, type Change, type ChangePoint } from './changes'
import { dayName } from './day'
import { updateIcon, type UpdateIconName } from './icons'

/** Whether to say that a version is only on Beta: only Stable has versions it does not have yet. */
export const onlyOnBeta = (change: Change, channel = getChannel()) => channel === 'stable' && isBetaChange(change)

/** "@jacubDev and @ada", each of them opening a profile. */
function Makers({ names }: { names: readonly string[] }) {
  return <span className="sx-news-by" data-testid="whats-new-by">{names.map((name, i) => <span key={name}>{i > 0 && (i === names.length - 1 ? ' and ' : ', ')}<MakerName person={builder(name)} /></span>)}</span>
}

/** Its day. Who made it stands at each change, and here only when there is none. */
export function UpdateMeta({ change }: { change: Change }) {
  const { by = [], changes, fixes = [] } = change
  return (
    <p className="sx-news-meta">
      <time dateTime={change.date}>{dayName(change.date)}</time>
      {onlyOnBeta(change) && !labelOf(change).includes('Beta') && <span data-testid="whats-new-beta">Beta</span>}
      {by.length > 0 && !changes.length && !fixes.length && <Makers names={by} />}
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

/** One version told in full: a title with its day at the end of the same line, then what changed. */
export function UpdateTold({ change, title = change.name, onGo }: { change: Change; title?: string; onGo?: () => void }) {
  return (
    <>
      <div className="sx-news-who">
        <h2 className="sx-news-name">{title}</h2>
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

/** What changed: a row for each thing that matters, as in every list of Syntax, and the small fixes folded away under them. */
export function UpdateChanges({ change, onGo }: { change: Change; onGo?: () => void }) {
  const { intro, changes, fixes = [], by = [] } = change
  const list = <ul className="sx-news-fix-list">{fixes.map(fix => <li key={fix}>{fix} {by.length > 0 && <Makers names={by} />}</li>)}</ul>
  return (
    <div className="sx-news-changes">
      {intro && <p className="sx-news-intro"><Short of={change.name}>{intro}</Short></p>}
      {changes.length > 0 && <ul>{changes.map(point => <li key={point.title}><Point point={point} by={point.by ?? by} onGo={onGo} /></li>)}</ul>}
      {fixes.length > 0 && (changes.length > 0 ? (
        <details className="sx-news-fixes" data-testid="whats-new-fixes">
          <summary>{fixes.length} Small {fixes.length === 1 ? 'Fix' : 'Fixes'}<ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" /></summary>
          {list}
        </details>
      ) : list)}
    </div>
  )
}

/** What part of Syntax it is about, as a sign. */
function Icon({ name }: { name: UpdateIconName }) {
  const { width, height, ground, solid, faint } = updateIcon(name)
  return (
    <span className="sx-news-icon" style={{ background: ground }} aria-hidden="true">
      <svg width={width * 2} height={height * 2} viewBox={`0 0 ${width} ${height}`} fill="#fff" shapeRendering="crispEdges">
        <path d={solid} />
        <path d={faint} opacity={0.55} />
      </svg>
    </span>
  )
}

/**
 * Words that take three lines at most. Written updates always fit (npm run whats-new -- check), so this is for those told by
 * their commits: what is cut off ends in "…", and only then the whole row is a button, which opens the rest.
 */
function Short({ of, children }: { of: string; children: ReactNode }) {
  const words = useRef<HTMLSpanElement>(null)
  const [cut, setCut] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const el = words.current
    if (!el || open || typeof ResizeObserver === 'undefined') return
    // A name's 44px to press reaches a little under the last line, which is less than a line that was cut off.
    const watch = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 14))
    watch.observe(el)
    return () => watch.disconnect()
  }, [open])
  return (
    <>
      <span ref={words} className="sx-news-short" data-open={open || undefined}>{children}</span>
      {cut && (
        <button type="button" className="sx-news-rest" aria-expanded={open} aria-label={`All of ${of}`} data-testid="whats-new-rest" onClick={() => setOpen(!open)}>
          <ChevronDown className="sx-news-rest-arrow" size={18} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </>
  )
}

function Point({ point: { title, text, to, icon, course: id }, by, onGo }: { point: ChangePoint; by: readonly string[]; onGo?: () => void }) {
  const course = id ? officialCourses().find(one => one.id === id) : undefined
  const href = course ? `/course/${encodeURIComponent(course.id)}` : to
  return (
    <div className="sx-news-point">
      {course ? <span className="sx-news-point-picture"><LessonPicture lesson={{ id: course.id, hue: course.cover.hue, art: course.cover.art }} /></span> : icon && <Icon name={icon} />}
      <div className="sx-news-point-words">
        {href ? <Link className="sx-news-point-title" href={href} onClick={onGo}>{title}</Link> : <strong className="sx-news-point-title">{title}</strong>}
        {(text || by.length > 0) && <Short of={title}>{text}{by.length > 0 && <> <Makers names={by} /></>}</Short>}
      </div>
      {href && <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />}
    </div>
  )
}
