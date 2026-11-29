import { SyntaxErrorBoundary } from '../core/ErrorBoundary'
import { reportModFailure, useMods } from '../extensions/mods/host'

export function ModScreenPage({ id, screenId, onNavigate }: {
  id: string
  screenId: string
  onNavigate: (path: string) => void
}) {
  const mod = useMods(state => state.active).get(id)
  const phase = useMods(state => state.phase)
  const screen = mod?.screens.get(screenId)
  if (!mod || !screen) return (
    <main className="sx-workspace-page">
      <p role="status">{phase === 'loading' ? 'Loading mod…' : 'This mod screen is unavailable.'}</p>
      <button type="button" className="sx-btn-ghost" onClick={() => onNavigate('/extensions')}>Open Mods</button>
    </main>
  )
  const Component = screen.component
  return (
    <main className="sx-workspace-page" data-syntax-mod-root={id} data-loader={mod.mode}>
      <SyntaxErrorBoundary
        scope={screen.title}
        extensionName={mod.manifest.name}
        resetKeys={[mod.revision, screen.id]}
        onExitScope={() => onNavigate('/extensions')}
        exitLabel="Open Mods"
        onError={error => { void reportModFailure(id, mod.revision, error).catch(console.error) }}
      >
        <Component key={mod.revision + ':' + screen.id} ctx={mod.context} />
      </SyntaxErrorBoundary>
    </main>
  )
}
