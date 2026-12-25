import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { Key } from '../ui/key'
import { SearchBox } from '../ui/searchBox'
import { byDay, CHANGES, latestChangeForChannel, nameOf, type Change, type ChangeDay } from './changes'
import { dayName, TryBeta, UpdateLine, UpdateMeta, UpdateParts, UpdatePicture } from './Update'
import { useSeenOnScreen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Where Try It on Beta goes instead of leaving the page; tests use it. */
  onTryBeta?: (url: string) => void
}

const LINES = 5

const saysAll = (change: Change, words: readonly string[]) => {
  const said = [nameOf(change), change.version, change.intro, dayName(change.date), ...change.parts.flatMap(part => [part.title, ...part.points.flatMap(point => [point.lead, point.text])])].join(' ').toLowerCase()
  return words.every(word => said.includes(word))
}

/**
 * Every version of Syntax on a sheet over the picture that Syntax stands in: the newest told in full, then a day at a
 * time, each with its largest update and the small ones as lines that fold out. On Stable, what is only on Beta leads there.
 */
export function WhatsNewPage({ channel = getChannel(), onTryBeta }: WhatsNewPageProps) {
  const [search, setSearch] = useState('')
  useSeenOnScreen(true, channel)
  const tryBeta = channel === 'stable' ? () => switchChannel('beta', { source: 'settings', navigate: onTryBeta }) : undefined

  const latest = latestChangeForChannel(channel)
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const searching = words.length > 0
  const days = byDay(searching ? CHANGES.filter(change => saysAll(change, words)) : CHANGES.filter(change => change !== latest))

  return (
    <div className="sx-news-page" data-testid="page-whats-new">
      <h1>What's New</h1>
      <div className="sx-news-sheet">
        {latest && !searching && (
          <section className="sx-news-row" data-testid="whats-new-latest">
            <h2 className="sx-news-day">Latest</h2>
            <article>
              <UpdateMeta change={latest} day />
              <h3 className="sx-news-name">{nameOf(latest)}</h3>
              {latest.intro && <p className="sx-news-intro">{latest.intro}</p>}
              <UpdatePicture change={latest} />
              <UpdateParts change={latest} />
            </article>
          </section>
        )}
        <SearchBox className="sx-news-search" value={search} onChange={setSearch} label="Search Updates" testId="whats-new-search" />
        {days.map(day => <Day key={day.date} day={day} whole={searching} onTryBeta={tryBeta} />)}
        {!days.length && <p className="sx-news-none" role="status">No update says that.</p>}
      </div>
    </div>
  )
}

function Day({ day, whole, onTryBeta }: { day: ChangeDay; whole: boolean; onTryBeta?: () => void }) {
  const [all, setAll] = useState(false)
  const headline = whole ? undefined : day.changes.find(change => change.picture)
  const small = day.changes.filter(change => change !== headline)
  const shown = whole || all || small.length <= LINES + 1 ? small : small.slice(0, LINES)
  return (
    <section className="sx-news-row" data-testid="whats-new-day">
      <h2 className="sx-news-day"><time dateTime={day.date}>{dayName(day.date)}</time></h2>
      <div>
        {headline && (
          <article data-testid="whats-new-headline">
            <UpdatePicture change={headline} />
            <UpdateMeta change={headline} />
            <h3 className="sx-news-name">{nameOf(headline)}</h3>
            {headline.intro && <p className="sx-news-intro">{headline.intro}</p>}
            <details className="sx-news-line">
              <summary>
                <span>What Changed</span>
                <ChevronDown size={18} strokeWidth={2.2} aria-hidden="true" />
              </summary>
              <div className="sx-news-line-more">
                <UpdateParts change={headline} />
                <TryBeta change={headline} onTryBeta={onTryBeta} />
              </div>
            </details>
          </article>
        )}
        <ul className="sx-news-lines">
          {shown.map(change => <UpdateLine key={change.id} change={change} onTryBeta={onTryBeta} />)}
        </ul>
        {small.length > LINES + 1 && !whole && (
          <Key className="sx-news-all" size="small" width="words" tone="quiet" aria-expanded={all} data-testid="whats-new-day-all" onClick={() => setAll(!all)}>
            {all ? 'Show Less' : `Show ${small.length - LINES} More`}
          </Key>
        )}
      </div>
    </section>
  )
}
