// The way into the admin portal (portal.ts). To everyone who does not run Syntax, this page says what any wrong address
// says; the server refuses them by itself on every call. How Syntax is run: docs/running/admin.md.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { PageDoc } from '@syntax-platform/course'
import { useAccountState } from '../account/accountState'
import { log, logWarn } from '../core/log'
import { callServer } from '../core/server'
import { LessonPlayer } from '../create/aiWindow/LessonPlayer'
import { useShownPicture } from '../profile/profilePicture'
import { StateBlock } from '../ui/state'
import { PageWait } from '../ui/loading'
import type { NavigateOptions } from '../shell/place'
import { useAdminPower } from './adminPower'
import { adminMcpUrl } from './adminMcp'
import { fetchPortal, type Portal, type PortalHost, type PortalLesson } from './portal'

interface AdminPageProps {
  path: string
  onNavigate: (path: string, options?: NavigateOptions) => void
  /** Out of the portal: to where they were before it, or to a page. */
  onLeave: (to?: string) => void
  /** What everyone else finds at this address. */
  notHere: ReactNode
  /** The builder's own windows. */
  children?: ReactNode
}

export function AdminPage({ notHere, ...props }: AdminPageProps) {
  const { account } = useAccountState()
  const uid = account?.uid ?? null
  const power = useAdminPower(uid, true)
  // A wrong address to everyone the server does not say runs Syntax, and when it cannot be asked.
  if (uid && power === undefined) return <Full><PageWait /></Full>
  if (!power) return notHere
  return <Window {...props} key={uid} power={power} name={account!.displayName} />
}

const Full = ({ children }: { children: ReactNode }) => <main style={{ display: 'grid', placeItems: 'center', width: '100%', minHeight: '100dvh' }}>{children}</main>

function Window({ path, onNavigate, onLeave, power, name, children }: Omit<AdminPageProps, 'notHere'> & { power: PortalHost['power']; name: string }) {
  const { account } = useAccountState()
  const picture = useShownPicture(account)
  const place = useRef<HTMLDivElement>(null)
  const portal = useRef<Portal | null>(null)
  const [state, setState] = useState<'coming' | 'here' | 'failed'>('coming')
  const [tries, setTries] = useState(0)
  // The portal is opened once and lives by itself, so it always reaches what Syntax would do now.
  const now = useRef({ path, onNavigate, onLeave })
  now.current = { path, onNavigate, onLeave }
  const photo = picture.kind === 'photo' ? picture.url : null

  useEffect(() => {
    let gone = false
    setState('coming')
    fetchPortal().then(file => {
      if (gone || !place.current) return
      portal.current = file.open(place.current, {
        power, path: now.current.path, mcpUrl: adminMcpUrl(),
        person: { name, picture: photo },
        call: async (action, input) => {
          const reply = await callServer('POST', `/api/admin/${action}`, input)
          return reply.ok ? reply : { ok: false, status: reply.status, say: reply.say }
        },
        go: (to, options) => now.current.onNavigate(to, options),
        leave: to => now.current.onLeave(to),
        drawLesson,
        log: (level, event, message, data) => log(level, 'admin', event, message, data),
      })
      setState('here')
    }).catch(error => {
      if (gone) return
      logWarn('admin', 'admin.portal_failed', 'The admin portal did not open.', { reason: String(error) })
      setState('failed')
    })
    return () => {
      gone = true
      portal.current?.close()
      portal.current = null
    }
    // A new name or picture shows the next time it is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries, power])
  useLayoutEffect(() => portal.current?.show(path), [path])

  return (
    <>
      {state !== 'here' && (
        <Full>
          {state === 'coming' ? <PageWait /> : (
            <StateBlock art="failed" title="Admin Did Not Open" description="Check your connection, then try again." primaryAction={{ label: 'Try Again', onClick: () => setTries(tries + 1) }} secondaryAction={{ label: 'Leave', onClick: () => onLeave() }} testId="admin-failed" />
          )}
        </Full>
      )}
      <div ref={place} />
      {children}
    </>
  )
}

function drawLesson(into: HTMLElement, { name, pages, number, of, onNext }: PortalLesson): () => void {
  const root = createRoot(into)
  root.render(<LessonPlayer lessonId={String(number)} lessonName={name} pages={pages as PageDoc[]} lessonNumber={number} lessons={of} onNextLesson={onNext} />)
  // Not in the middle of the portal's own drawing.
  return () => void setTimeout(() => root.unmount())
}
