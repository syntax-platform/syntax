import type { ReactNode } from 'react'
import { Sema, type SemaExpressionName, type SemaLookPoint } from '../sema/Sema'
import { loadSitePrefs } from '../settings/settingsModel'
import './welcome.css'

/** The one calm column every sign-in state is drawn in, so nothing moves when the state changes. */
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
  return (
    <main className="sx-wel" data-testid="welcome">
      <div className="sx-wel-column">
        <div className="sx-wel-mark">
          {loadSitePrefs().showSema && (
            <Sema
              size={72}
              expression={expression}
              skin="blueberry"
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
