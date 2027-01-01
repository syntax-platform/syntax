import { useEffect, useState } from 'react'
import { useSearch } from 'wouter'
import { getChannel, type SyntaxChannel } from '../core/channel'
import { switchChannel } from '../core/channelPreference'
import { Key } from '../ui/key'
import { SearchBox } from '../ui/searchBox'
import { byDay, CHANGES, latestChangeForChannel, type Change } from './changes'
import { labelOf } from './banner/choose'
import { dayName } from './day'
import { UpdateCard, UpdateLine } from './Update'
import { useSeenOnScreen } from './whatsNewState'
import './whatsNew.css'

export interface WhatsNewPageProps {
  channel?: SyntaxChannel
  /** Where Try It on Beta goes instead of leaving the page; tests use it. */
  onTryBeta?: (url: string) => void
}

/** How many of the newest have a banner. Older ones are a list. */
const CARDS = 6
/** How many older ones it lists, and how many more each time it is asked. */
const ROWS = 12

const saysAll = (change: Change, words: readonly string[]) => {
  const said = [change.name, change.version, labelOf(change), change.intro, dayName(change.date), ...(change.by ?? []), ...change.changes.flatMap(point => [point.title, point.text]), ...(change.fixes ?? [])].join(' ').toLowerCase()
  return words.every(word => said.includes(word))
}

/**
 * Every version of Syntax, on a sheet over the picture that Syntax stands in. The newest are banners that lie on each other,
 * with one of them open. The older ones are a list, a day at a time. On Stable, what is only on Beta is among them and leads there.
 */
export function WhatsNewPage({ channel = getChannel(), onTryBeta }: WhatsNewPageProps) {
  const [search, setSearch] = useState('')
  const [most, setMost] = useState(ROWS)
  useSeenOnScreen(true, channel)
  // `?update=v1.0.0-beta.30` leads to one version, opened.
  const asked = new URLSearchParams(useSearch()).get('update')
  useEffect(() => {
    if (asked) document.querySelector(`.sx-news-page [data-version="${CSS.escape(asked)}"]`)?.scrollIntoView({ block: 'center' })
  }, [asked])
  const tryBeta = channel === 'stable' ? () => switchChannel('beta', { source: 'settings', navigate: onTryBeta }) : undefined

  const latest = latestChangeForChannel(channel)
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const searching = words.length > 0
  // On Stable what is only on Beta comes first in the list, and the banners begin with what this Syntax is.
  const cards = latest ? CHANGES.slice(CHANGES.indexOf(latest), CHANGES.indexOf(latest) + CARDS) : []
  const opened = cards.find(change => change.version === asked) ?? latest
  const found = searching ? CHANGES.filter(change => saysAll(change, words)) : CHANGES.filter(change => !cards.includes(change))
  const shown = searching ? found : found.slice(0, Math.max(most, found.findIndex(change => change.version === asked) + 1))

  return (
    <div className="sx-news-page" data-testid="page-whats-new">
      <h1>What's New</h1>
      <div className="sx-news-sheet" data-folds="">
        {!searching && (
          <ul className="sx-deck" data-testid="whats-new-cards">
            {cards.map(change => <UpdateCard key={`${change.id}${change === opened}`} change={change} open={change === opened} onTryBeta={tryBeta} />)}
          </ul>
        )}
        <section className="sx-news-older">
          <div className="sx-news-older-head">
            <h2>{searching ? 'Found' : 'Older Updates'}</h2>
            <SearchBox className="sx-news-search" value={search} onChange={setSearch} label="Search Updates" testId="whats-new-search" />
          </div>
          {byDay(shown).map(({ date, changes }) => (
            <section key={date} className="sx-news-day" data-testid="whats-new-day">
              <h3><time dateTime={date}>{dayName(date)}</time></h3>
              <ul>{changes.map(change => <UpdateLine key={`${change.id}${change.version === asked}`} change={change} dated={false} open={change.version === asked} onTryBeta={tryBeta} />)}</ul>
            </section>
          ))}
          {!found.length && <p className="sx-news-none" role="status">No update says that.</p>}
          {shown.length < found.length && (
            <Key className="sx-news-all" size="small" width="words" tone="quiet" data-testid="whats-new-show-more" onClick={() => setMost(shown.length + ROWS)}>
              Show More
            </Key>
          )}
        </section>
      </div>
    </div>
  )
}
