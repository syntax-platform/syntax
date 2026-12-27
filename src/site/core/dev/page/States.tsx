import { useState, type ReactNode } from 'react'
import { useAccountState } from '../../../account/accountState'
import { notify } from '../../../notice/notify'
import { Key } from '../../../ui/key'
import { pressLink } from '../../../ui/page'
import { SearchBox } from '../../../ui/searchBox'
import { StateBlock } from '../../../ui/state'
import { CapsuleControl } from '../../../ui/tabs'
import { useAuthActions } from '../../auth/clerkAuth'
import { logError } from '../../log'
import { usingRealAccount } from '../devHome'
import { DEV_STATE_GROUPS, DEV_STATES, openDevState } from '../devStates'
import { useDevDoor } from './devDoor'
import { finds, useDev } from './devParts'
import { WELCOMES } from './devWelcome'

const slug = (name: string) => name.toLowerCase().replace(/ /g, '-')
const GROUPS = ['Welcome', ...DEV_STATE_GROUPS]

/** Opens a state, and says so when it will not. */
export function useOpenState(): (id: string) => Promise<void> {
  const signedIn = useAccountState().account !== null
  const auth = useAuthActions()
  return async id => {
    try {
      await openDevState(id, async () => (signedIn ? auth.signOut() : true))
    } catch (error) {
      logError('dev', 'dev.state_failed', `The state "${id}" did not open.`, { id, reason: String(error) })
      notify('That state did not open. Logs says why.', { tone: 'error', source: 'dev' })
    }
  }
}

/** Every state a screen can be in, each one press away. */
export default function States({ group }: { group: string | null }) {
  const { go } = useDev()
  const { state: now } = useDevDoor()
  const { signInAsDev } = useAuthActions()
  const open = useOpenState()
  const [words, setWords] = useState('')
  const [opening, setOpening] = useState<string | null>(null)
  const chosen = words ? null : GROUPS.find(name => slug(name) === group)
  const found = finds(words)

  const shown = GROUPS.filter(name => !chosen || name === chosen).flatMap(name => {
    const tiles: ReactNode[] = name === 'Welcome'
      ? WELCOMES.filter(item => found(`${name} ${item.label}`)).map(item => (
        <button key={item.id} type="button" className="dv-tile" data-testid={`dev-${item.id}`} onClick={item.play}>{item.label}</button>
      ))
      : DEV_STATES.filter(state => state.group === name && found(`${name} ${state.label} ${state.id}`)).map(state => (
        <a
          key={state.id}
          href={`/?state=${state.id}`}
          className="dv-tile"
          aria-current={state.id === now?.id || undefined}
          data-opening={state.id === opening || undefined}
          data-testid={`dev-state-${state.id}`}
          onClick={event => pressLink(event, () => {
            if (opening) return
            setOpening(state.id)
            void open(state.id).finally(() => setOpening(null))
          })}
        >
          {state.label}
        </a>
      ))
    return tiles.length ? [{ name, tiles }] : []
  })

  return (
    <div className="dv-states">
      <div className="dv-look">
        <SearchBox value={words} onChange={setWords} label="Search States" testId="dev-states-search" />
        <CapsuleControl
          size="small"
          ariaLabel="Screens"
          testId="dev-states-groups"
          value={words ? null : chosen ? slug(chosen) : 'all'}
          onChange={next => { setWords(''); go(next === 'all' ? '/dev/states' : `/dev/states/${next}`, { replace: true }) }}
          choices={[{ value: 'all', label: 'All' }, ...GROUPS.map(name => ({ value: slug(name), label: name }))]}
        />
      </div>
      <div className="dv-scroll">
        {usingRealAccount() && (
          <div className="dv-notice" data-testid="dev-states-real">
            <p>You are using a real account. A state opens in the Dev account and leaves yours as it is.</p>
            {signInAsDev && <Key size="small" width="words" tone="quiet" onClick={signInAsDev}>Use the Dev Account</Key>}
          </div>
        )}
        {now && !words && !chosen && (
          <p className="dv-open-now" data-testid="dev-states-now">Open now: <b>{now.name}</b></p>
        )}
        {shown.map(({ name, tiles }) => (
          <section key={name} className="dv-group" aria-label={name} data-testid={`dev-states-${slug(name)}`}>
            <h2>{name}</h2>
            <div className="dv-tiles">{tiles}</div>
          </section>
        ))}
        {shown.length === 0 && <StateBlock compact art="search" title="No State Like That" />}
      </div>
    </div>
  )
}
