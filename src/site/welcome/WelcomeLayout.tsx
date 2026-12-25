import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { WEBSITE_URL } from '../core/addresses'
import { useNoBar } from '../core/theme/colorMode'
import { TheS } from '../shell/TheS'
import { FramedWorld } from '../shell/World'
import { useWideDesk } from '../ui/useMedia'
import '../ui/loading/loading.css'
import './welcome.css'

/** The one calm column every sign-in state is drawn in, so nothing moves when the state changes. On a desk one picture stands beside it. */
export function WelcomeLayout({ children, waiting = false, signedIn = false }: { children: ReactNode; waiting?: boolean; signedIn?: boolean }) {
  const wide = useWideDesk()
  useNoBar()
  return (
    <main className="sx-wel" data-signed-in={signedIn || undefined} data-testid="welcome">
      {!signedIn && (
        <a className="sx-wel-back" href={WEBSITE_URL} data-testid="welcome-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          Back to Landing
        </a>
      )}
      <div className="sx-wel-column">
        <p className="sx-wel-mark" data-boot-lands>
          <TheS className={waiting ? 'sx-breathing' : undefined} />
          <span className="sx-sr-only">Syntax</span>
        </p>
        {children}
      </div>
      {wide && (
        <aside className="sx-wel-side" aria-label="What Syntax Is">
          <FramedWorld />
          <p className="sx-wel-words">
            <strong>Learn by Doing</strong>
            Get it wrong, and the lesson shows you exactly why.
          </p>
        </aside>
      )}
    </main>
  )
}

/** Why sign-in cannot go on, in plain words, with what to do next when there is something to do. */
export function WelcomeMessage({
  title,
  body,
  action,
  testId,
}: {
  title: string
  body: string
  action?: ReactNode
  testId: string
}) {
  return (
    <div className="sx-wel-message" role="alert" data-testid={testId}>
      <h1 className="sx-wel-title">{title}</h1>
      <p className="sx-wel-body">{body}</p>
      {action}
    </div>
  )
}
