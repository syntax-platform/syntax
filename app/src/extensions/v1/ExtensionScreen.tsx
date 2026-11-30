import { ErrorBoundary } from 'react-error-boundary'
import { diagnostic, formatMessage, messages, ACTION_LABELS, type Identifier } from '@syntax/api'
import { causeOf, startDiagnostics } from '../../core/diagnostics'
import { useExtensions } from './index'

/**
 * Renders a screen an extension registered, at #/x/<extension id>/<path>. The boundary blames
 * exactly this extension, and the rest of Syntax keeps working.
 */
export function ExtensionScreen({ extensionId, path, onLeave }: { extensionId: string; path: string; onLeave(): void }) {
  const { runtime } = useExtensions()
  const screen = runtime?.registries.screens.get(`${extensionId}:${path}` as Identifier)
  const record = runtime?.installs().find(install => install.id === extensionId)
  const name = record?.manifest.name ?? 'This extension'
  const status = record && runtime?.status(record.id)

  if (!screen) {
    const starting = !runtime || status?.state === 'activating'
    const title = starting ? 'Opening' : status?.state === 'failed' ? status.title : `${name} is not available`
    const body = starting ? 'One moment.' : status?.state === 'failed' ? status.body : 'It may be turned off, paused or not installed.'
    return (
      <main className="sx-workspace-page" aria-label={title}>
        <h1>{title}</h1>
        <p>{body}</p>
        {!starting && <button type="button" onClick={onLeave}>{ACTION_LABELS.openLibrary}</button>}
      </main>
    )
  }

  const Component = screen.component
  const problem = diagnostic('EXT_RENDER_THREW', { name })
  return (
    <ErrorBoundary
      resetKeys={[screen]}
      onError={(error, info) => {
        const cause = causeOf(error)
        startDiagnostics().log.emit({
          level: 'error', event: 'extension.render.failed', phase: 'render', code: problem.code, hint: problem.hint,
          extensionId, extensionVersion: record?.manifest.version,
          cause: { ...cause, stack: cause.stack ?? info.componentStack ?? undefined, owner: { extensionId, confidence: 'certain' } },
        })
      }}
      fallback={
        <main className="sx-workspace-page" role="alert" aria-label={problem.message}>
          <h1>{problem.message}</h1>
          <p>{formatMessage(messages.EXT_RENDER_THREW.body, { name })}</p>
          <button type="button" onClick={() => window.location.reload()}>{ACTION_LABELS.reload}</button>
          <button type="button" onClick={onLeave}>{ACTION_LABELS.openLibrary}</button>
        </main>
      }
    >
      <Component />
    </ErrorBoundary>
  )
}
