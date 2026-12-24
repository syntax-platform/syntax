import { useEffect } from 'react'
import { logWarn } from '../core/log'
import { FramedWorld } from '../shell/World'
import { StateBlock } from '../ui/state'
import '../components/errorScreen.css'

interface NavigateProps {
  onNavigate: (path: string) => void
}

export function NotHerePage({
  path,
  onNavigate,
}: NavigateProps & { path: string }) {
  useEffect(() => {
    logWarn('navigation', 'navigation.not_found', `No screen matched "${path}".`, { path })
  }, [path])

  return (
    <section className="sx-not-here-page">
      <div className="sx-not-here-view"><FramedWorld /></div>
      <StateBlock
        className="sx-error-screen"
        title="Nothing Here"
        description="This address leads nowhere. Your courses are in the Library."
        primaryAction={{
          label: 'Go Home',
          onClick: () => onNavigate('/'),
        }}
        secondaryAction={{
          label: 'Open Your Library',
          onClick: () => onNavigate('/library'),
        }}
        role="status"
        testId="page-not-here"
      />
    </section>
  )
}
