import { useEffect } from 'react'
import { logWarn } from '../core/log'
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
      <StateBlock
        className="sx-error-screen"
        title="There's nothing at this address."
        description="Check the link or open your Library to find your course."
        primaryAction={{
          label: 'Go Home',
          onClick: () => onNavigate('/'),
          variant: 'primary',
        }}
        secondaryAction={{
          label: 'Open Your Library',
          onClick: () => onNavigate('/library'),
          variant: 'outline',
        }}
        role="status"
        testId="page-not-here"
      />
    </section>
  )
}
