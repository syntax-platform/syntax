import { useEffect, useState } from 'react'
import { AppWindow, Bot, CircleHelp, Component as Controls, Layers2, Rows3 } from 'lucide-react'
import { useAccountState } from '../../../account/accountState'
import { CopyKey, useLogs } from '../../../logs/LogView'
import { Key } from '../../../ui/key'
import { pressLink } from '../../../ui/page'
import { useAuthActions } from '../../auth/clerkAuth'
import { logWarn } from '../../log'
import { valueHere, useSetupChanges } from '../choicesHere'
import { LABS, PARTS, SETTINGS, startOf, type ChoiceId } from '../../choices'
import { usingRealAccount } from '../devHome'
import { useDevDoor } from './devDoor'
import { DEV_PAGES, useDev } from './devParts'

interface About {
  port: number | null
  addresses: { name: string; url: string }[]
  git: { branch: string; commit: string; at: number; says: string; changed: number } | null
}

const PICTURES = [CircleHelp, Controls, Layers2, Rows3, Bot]
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function ago(at: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${many(minutes, 'minute')} ago`
  return minutes < 60 * 24 ? `${many(Math.round(minutes / 60), 'hour')} ago` : `${many(Math.round(minutes / 60 / 24), 'day')} ago`
}

/** Which copy of Syntax this is. Null while it is asked, and 'none' where there is no dev server to say. */
function useAbout(): About | 'none' | null {
  const [about, setAbout] = useState<About | 'none' | null>(null)
  useEffect(() => {
    let gone = false
    const ask = () => {
      if (document.visibilityState !== 'visible') return
      fetch('/__syntax-dev/about').then(answer => (answer.ok ? (answer.json() as Promise<About>) : Promise.reject(new Error(String(answer.status)))))
        .then(said => { if (!gone) setAbout(said) })
        .catch(error => {
          if (gone) return
          setAbout('none')
          logWarn('dev', 'dev.about_failed', 'Dev did not say which copy of Syntax this is.', { reason: String(error) })
        })
    }
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', ask)
    }
  }, [])
  return about
}

/** Which copy this is, how to open it elsewhere, and how it is now. */
export function Overview() {
  const about = useAbout()
  const git = about && about !== 'none' ? about.git : null
  return (
    <div className="dv-over">
      <div className="dv-main">
        <section className="dv-copy" aria-label="This Copy" data-testid="dev-copy">
          {about === null ? <span className="sx-shape dv-shape" /> : (
            <>
              <h2>{git ? git.branch || 'No Branch' : 'Syntax Dev'}</h2>
              {git && <p>{git.says}</p>}
              {git && <p className="dv-quiet"><code>{git.commit}</code>{ago(git.at)}{git.changed > 0 && <>, with {many(git.changed, 'changed file')}</>}</p>}
              {about === 'none' && <p className="dv-quiet">The dev server did not answer. Start it again with npm run dev.</p>}
            </>
          )}
        </section>
        {about !== null && about !== 'none' && (
          <section className="dv-part" aria-label="On Another Device">
            <h3>On Another Device</h3>
            {about.addresses.length ? about.addresses.map(({ name, url }) => (
              <div key={url} className="dv-address">
                <span>{name}</span>
                <a href={url}>{url.replace('http://', '')}</a>
                <CopyKey words={() => url} label="Copy" testId="dev-copy-address" />
              </div>
            )) : <p className="dv-quiet">Only this computer can open it. Start it with npm run dev -- --host 0.0.0.0</p>}
          </section>
        )}
        <section className="dv-part dv-part-pages" aria-label="Pages">
          <h3>Pages</h3>
          <Pages />
        </section>
      </div>
      <Now />
    </div>
  )
}

function Pages() {
  const { go } = useDev()
  return (
    <div className="dv-pages">
      {DEV_PAGES.map(({ path, name, about }, i) => {
        const Icon = PICTURES[i] ?? AppWindow
        return (
          <a key={path} href={path} className="dv-page" data-testid={`dev-page-${path.slice(5)}`} onClick={event => pressLink(event, () => go(path))}>
            <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
            <b>{name}</b>
            <span>{about}</span>
          </a>
        )
      })}
    </div>
  )
}

const EVERY = [...Object.keys(SETTINGS), ...Object.keys(LABS), ...Object.keys(PARTS)] as ChoiceId[]

/** How this Dev is now, each fact with the way to change it. */
function Now() {
  const { go } = useDev()
  const { account } = useAccountState()
  const auth = useAuthActions()
  const { state } = useDevDoor()
  const logs = useLogs()
  useSetupChanges()
  const real = usingRealAccount()
  const change = real ? auth.signInAsDev : auth.useRealAccount
  const changed = EVERY.filter(id => valueHere(id) !== startOf(id)).length
  const errors = logs.filter(entry => entry.level === 'error').length
  const warnings = logs.filter(entry => entry.level === 'warn').length
  const fact = (name: string, value: string, path: string, bad = false) => (
    <a className="dv-fact" href={path} data-bad={bad || undefined} data-testid={`dev-now-${name.toLowerCase()}`} onClick={event => pressLink(event, () => go(path))}>
      <span>{name}</span>
      <b>{value}</b>
    </a>
  )
  return (
    <aside className="dv-now" aria-label="Now">
      {fact('State', state?.name ?? 'None Opened', '/dev/states')}
      {fact('Setup', changed ? `${changed} Changed` : 'As It Starts', '/dev/setup')}
      {fact('Logs', errors ? `${many(errors, 'Error')}${warnings ? `, ${many(warnings, 'Warning')}` : ''}` : warnings ? many(warnings, 'Warning') : 'Nothing Wrong', '/dev/logs', errors > 0)}
      <div className="dv-fact" data-testid="dev-now-account">
        <span>Account</span>
        <b>{account?.displayName ?? 'Signed Out'}</b>
        {(change || (!account && auth.signInAsDev)) && (
          <Key size="small" width="words" tone="quiet" data-testid="dev-change-account" onClick={account ? change : auth.signInAsDev}>
            {account && !real ? 'Use a Real Account' : 'Use the Dev Account'}
          </Key>
        )}
      </div>
    </aside>
  )
}
