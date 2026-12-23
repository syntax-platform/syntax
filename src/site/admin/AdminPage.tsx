// Where Syntax is run. The server refuses everyone who does not run it on every single call; to them this page says what
// any wrong address says. How it is run: docs/running/admin.md.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ChangeName, Power } from './contract'
import { useAccountState } from '../account/accountState'
import { logWarn } from '../core/log'
import { holdDepth } from '../frame/usePageDepth'
import { notify } from '../notice/notify'
import { NotHerePage } from '../pages/Placeholders'
import { returnedDepth } from '../shell/place'
import { PageWait } from '../ui/loading'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { changeAdmin, refreshAdmin, useMissed, useRead } from './adminData'
import { AdminHostProvider } from './AdminHost'
import { ADMIN_TABS, type AdminPlace } from './adminPath'
import { askAgain, useAdminPower } from './adminPower'
import { AskSheet, type Ask } from './AskSheet'
import { Course } from './Course'
import { Courses } from './Courses'
import { Inbox } from './Inbox'
import { Overview } from './Overview'
import { People } from './People'
import { Person } from './Person'
import { Record } from './Record'
import './admin.css'

const FRESH_MS = 60_000

export function AdminPage({ place, path, onNavigate }: { place: AdminPlace; path: string; onNavigate: (path: string) => void }) {
  const { account } = useAccountState()
  const uid = account?.uid ?? null
  const power = useAdminPower(uid, true)
  if (power === null) return <NotHerePage path={path} onNavigate={onNavigate} />
  if (power === undefined) return <PageWait onTryAgain={() => uid && askAgain(uid)} />
  return <Portal place={place} path={path} power={power} onNavigate={onNavigate} />
}

function Portal({ place, path, power, onNavigate }: { place: AdminPlace; path: string; power: Power; onNavigate: (path: string) => void }) {
  const [asked, setAsked] = useState<Ask | null>(null)
  const missed = useMissed()
  const { value: overview } = useRead('overview', { days: 30 })
  const waiting = overview ? overview.waiting.courses + overview.waiting.reports + overview.waiting.requests : 0

  // Its places are one page to the frame, so each opens at its own top here, and on the way back where it was left.
  const shown = useRef(path)
  useLayoutEffect(() => {
    if (shown.current === path) return
    shown.current = path
    const top = returnedDepth() ?? 0
    window.scrollTo({ top })
    return holdDepth(top)
  }, [path])

  // It is left open on a second screen: what it says stays true, and nothing is asked for while nobody looks.
  useEffect(() => {
    const fresh = () => document.visibilityState === 'visible' && refreshAdmin()
    const timer = window.setInterval(fresh, FRESH_MS)
    document.addEventListener('visibilitychange', fresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', fresh)
    }
  }, [])

  const act = useCallback(async (name: ChangeName, input: object, said: string): Promise<boolean> => {
    const reply = await changeAdmin(name, input)
    if (!reply.ok) {
      logWarn('admin', 'admin.refused', reply.say, { action: name, status: reply.status })
      notify(reply.say, { tone: 'error' })
      return false
    }
    const { value } = reply
    notify(said, {
      tone: 'success',
      ...(value.done && value.canUndo ? { action: { label: 'Undo', onPress: () => void act('undo_action', { actionId: value.actionId }, 'Undone') } } : {}),
    })
    return true
  }, [])
  const host = useMemo(() => ({ power, go: onNavigate, act, ask: setAsked }), [power, onNavigate, act])

  return (
    <AdminHostProvider value={host}>
      <section className="adm" aria-label="Admin" data-testid="page-admin">
        <h1 className="sx-sr-only">Admin</h1>
        <CapsuleControl
          className="adm-tabs"
          ariaLabel="Admin"
          choices={ADMIN_TABS.map(({ value, label }) => ({ value, label, ...(value === 'inbox' && waiting ? { count: waiting } : {}) }))}
          value={place.tab}
          onChange={next => onNavigate(ADMIN_TABS.find(tab => tab.value === next)!.path)}
        />
        {missed && <p className="adm-missed" role="status">No answer just now. This is from before. <button type="button" onClick={refreshAdmin}>Try Again</button></p>}
        <div className="adm-place" key={`${place.tab} ${place.id ?? ''}`}>
          {place.tab === 'overview' && <Overview />}
          {place.tab === 'inbox' && <Inbox />}
          {place.tab === 'people' && (place.id ? <Person personId={place.id} /> : <People />)}
          {place.tab === 'courses' && (place.id ? <Course courseId={place.id} /> : <Courses />)}
          {place.tab === 'record' && <Record />}
        </div>
        <AskSheet ask={asked} onClose={() => setAsked(null)} act={act} />
      </section>
    </AdminHostProvider>
  )
}
