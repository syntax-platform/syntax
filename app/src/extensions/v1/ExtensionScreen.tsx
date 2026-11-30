import { useLayoutEffect, useRef, type ComponentType } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { diagnostic, formatMessage, messages, ACTION_LABELS, type ExtensionId, type Identifier } from '@syntax/api'
import { causeOf, startDiagnostics, type JournalStep } from '../../core/diagnostics'
import { useExtensions } from './index'

function ScreenContent({ component: Component, startRender }: { component: ComponentType; startRender(): () => void }) {
  const clear = startRender()
  useLayoutEffect(() => { clear() })
  return <Component />
}

/**
 * Renders a screen an extension registered, at #/x/<extension id>/<path>. The boundary blames
 * exactly this extension, and the rest of Syntax keeps working.
 */
export function ExtensionScreen({ extensionId, path, onLeave }: { extensionId: string; path: string; onLeave(): void }) {
  const { runtime } = useExtensions()
  const screen = runtime?.registries.screens.get(`${extensionId}:${path}` as Identifier)
  const installed = runtime?.installs().find(install => install.id === extensionId)
  const record = runtime?.runningRecord(extensionId as ExtensionId) ?? installed
  const name = record?.manifest.name ?? 'This extension'
  const status = record && runtime?.status(record.id)
  const { journal, log } = startDiagnostics()
  const clearRender = useRef<(() => void) | undefined>(undefined)
  const route = `/x/${extensionId}/${path}`
  useLayoutEffect(() => {
    if (!screen) return
    journal.screen({ extensionId, route })
    return () => journal.screen(undefined)
  }, [journal, extensionId, route, screen])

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

  const problem = diagnostic('EXT_RENDER_THREW', { name })
  return (
    <ErrorBoundary
      resetKeys={[screen]}
      onError={(error, info) => {
        clearRender.current?.()
        const cause = causeOf(error)
        log.emit({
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
      <ScreenContent component={screen.component} startRender={() => {
        if (!record) return () => {}
        const step: Omit<JournalStep, 'at'> = {
          kind: 'render', extensionId, version: record.manifest.version, buildHash: record.revision, detail: route,
        }
        const clear = journal.beginStep(step)
        clearRender.current = clear
        return clear
      }} />
    </ErrorBoundary>
  )
}
