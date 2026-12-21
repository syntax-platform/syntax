import { Sparkles } from 'lucide-react'
import { useEffect } from 'react'
import { Page } from '../ui/page'
import { CHANGES } from './changes'
import { UpdateParts, updateDay } from './Update'
import { markWhatsNewSeen } from './whatsNewState'
import './whatsNew.css'

/** Every update to Syntax on one page, newest first, each beside its day. Opening it counts as having seen them. */
export function WhatsNewPage() {
  useEffect(() => {
    try {
      markWhatsNewSeen()
    } catch {
      // markWhatsNewSeen logs its own failure; the page reads the same.
    }
  }, [])

  return (
    <Page title="What's New" icon={Sparkles} hue="amber" scene="news" width="read" className="sx-news-page" testId="page-whats-new">
      <ol className="sx-news" aria-label="Updates">
        {CHANGES.map((change, index) => (
          <li key={change.id} className="sx-news-update" data-testid="whats-new-page-update">
            <div className="sx-news-when">
              <span className="sx-news-dot" aria-hidden="true" />
              <time dateTime={change.date}>{updateDay(change)}</time>
              <div className="sx-news-badges">
                {change.version && <span className="sx-news-version" data-testid="whats-new-page-version">{change.version}</span>}
                {index === 0 && <span className="sx-news-latest">Latest</span>}
              </div>
            </div>
            <article className="sx-news-body">
              <UpdateParts change={change} />
            </article>
          </li>
        ))}
      </ol>
    </Page>
  )
}
