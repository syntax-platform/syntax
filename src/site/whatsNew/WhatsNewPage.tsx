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
        {CHANGES.map(change => (
          <li key={change.id} className="sx-news-update" data-testid="whats-new-page-update">
            <header className="sx-news-when">
              <time dateTime={change.date}>{updateDay(change)}</time>
              {change.version && (
                <span className="sx-news-version" data-testid="whats-new-page-version">
                  {change.version}
                </span>
              )}
            </header>
            <article className="sx-news-body">
              <UpdateParts change={change} />
            </article>
          </li>
        ))}
      </ol>
    </Page>
  )
}
