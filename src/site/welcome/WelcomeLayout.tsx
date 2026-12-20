import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Sema, type SemaExpressionName, type SemaLookPoint, SEMA_ON } from '../semaSwitch'
import { loadSitePrefs } from '../settings/settingsModel'
import { WEBSITE_URL } from '../core/addresses'
import { useShownTheme } from '../core/theme/colorMode'
import { useWideDesk } from '../ui/useMedia'
import { SignInArt } from './SignInArt'
import './welcome.css'

/** The one calm column every sign-in state is drawn in, so nothing moves when the state changes. On a desk one picture stands beside it. */
export function WelcomeLayout({
  channelLabel,
  expression = 'happy',
  lookAt = null,
  children,
}: {
  channelLabel: string | null
  expression?: SemaExpressionName
  lookAt?: SemaLookPoint | null
  children: ReactNode
}) {
  const dark = useShownTheme() === 'dark'
  const wide = useWideDesk()
  return (
    <main className="sx-wel" data-testid="welcome">
      <a className="sx-wel-back" href={WEBSITE_URL} data-testid="welcome-back">
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
        Back to Landing
      </a>
      <div className="sx-wel-column">
        <div className="sx-wel-mark">
          {SEMA_ON && loadSitePrefs().showSema && (
            <Sema
              size={72}
              expression={expression}
              interactive={true}
              followCursor={false}
              lookAt={lookAt}
              decorative={true}
            />
          )}
          <p className="sx-wel-wordmark">
            Syntax{channelLabel && <span className="sx-mark-channel sx-mark-rainbow">{channelLabel}</span>}
          </p>
        </div>
        {children}
      </div>
      {wide && (
        <aside className="sx-wel-side" aria-label="What Syntax Is">
          <SignInArt dark={dark} />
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

/** The shape of the form while it loads. The heading is real words, so the screen is never only grey. */
export function WelcomeLoading({ title, fields = 0 }: { title: string; fields?: number }) {
  return (
    <div className="sx-wel-loading" role="status" aria-busy="true" data-testid="welcome-form-loading">
      <h1 className="sx-wel-title">{title}</h1>
      {Array.from({ length: fields }, (_, i) => (
        <span key={i} className="sx-wel-loading-field" aria-hidden="true" />
      ))}
    </div>
  )
}
