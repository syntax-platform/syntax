import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { notify } from '../../../notice/notify'
import { Switch } from '../../../ui/action'
import { Key } from '../../../ui/key'
import { StateBlock } from '../../../ui/state'
import { CapsuleControl } from '../../../ui/tabs'
import { inWords, LABS, optionsOf, PARTS, SETTINGS, startOf, type ChoiceId, type Value } from '../../choices'
import { logError } from '../../log'
import { chooseHere, putAllBack, useSetupChanges, valueHere } from '../choicesHere'
import { devSetup } from '../devSetup'
import { Voice } from './Voice'

/** The list `npm run dev:set` prints, in the order a person looks for them. */
export const CHOICES = [
  { name: 'Settings', all: SETTINGS },
  { name: 'Labs', all: LABS },
  { name: 'Parts of Some Versions', all: PARTS },
].map(({ name, all }) => ({ name, all: Object.entries(all).map(([id, about]) => ({ id: id as ChoiceId, title: about.title, about: 'description' in about ? about.description : null })) }))
const EVERY = CHOICES.flatMap(group => group.all.map(({ id }) => id))

const said = (value: Value) => { const words = inWords(value); return words[0]!.toUpperCase() + words.slice(1) }

/** Everything that can be chosen for this checkout, changed at once and for every browser that opens it. */
export function Setup({ id: asked }: { id: string | null }) {
  useSetupChanges()
  const [busy, setBusy] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    row.current?.scrollIntoView({ block: 'center' })
    row.current?.querySelector<HTMLElement>('button, [role="switch"]')?.focus({ preventScroll: true })
  }, [asked])

  if (!devSetup()) return <div className="dv-alone"><StateBlock art="offline" title="Setup Needs the Dev Server" description="This is a build looked at on its own. Start Syntax with npm run dev." /></div>

  const changed = EVERY.filter(id => valueHere(id) !== startOf(id))
  const doing = async (change: Promise<void>) => {
    setBusy(true)
    try {
      await change
    } catch (error) {
      logError('dev', 'dev.setup_not_kept', 'Dev could not keep a change to its setup.', { reason: String(error) })
      notify('Dev could not keep that. Look at the window it was started in.', { tone: 'error', source: 'dev' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dv-scroll dv-setup" data-testid="dev-setup">
      <header className="dv-setup-head">
        <p>{changed.length ? <><b>{changed.length}</b> changed</> : 'Everything is as it starts'}</p>
        <Key size="small" width="words" tone="quiet" disabled={busy || !changed.length} data-testid="dev-setup-reset" onClick={() => void doing(putAllBack(EVERY))}>Put All Back</Key>
      </header>
      {CHOICES.map(({ name, all }) => (
        <section key={name} className="dv-group" aria-label={name}>
          <h2>{name}</h2>
          <div className="dv-choices">
            {all.map(({ id, title, about }) => {
              const value = valueHere(id)
              const options = optionsOf(id)
              const set = (to: Value) => void doing(chooseHere(id, to))
              return (
                <div key={id} ref={id === asked ? row : undefined} className="dv-choice" data-changed={value !== startOf(id) || undefined} data-asked={id === asked || undefined} data-testid={`dev-setup-${id}`}>
                  <span className="dv-choice-words">
                    {about ? <details open={id === asked || undefined}><summary>{title}<ChevronDown size={15} strokeWidth={2.2} aria-hidden="true" /></summary><p>{about}</p></details> : <b>{title}</b>}
                    {value !== startOf(id) && <small>Starts as {said(startOf(id))}</small>}
                  </span>
                  {typeof value === 'boolean'
                    ? <Switch ariaLabel={title} checked={value} disabled={busy} onCheckedChange={set} />
                    : <CapsuleControl size="small" ariaLabel={title} value={value} disabled={busy} onChange={set} choices={options.map(option => ({ value: option, label: said(option) }))} />}
                </div>
              )
            })}
          </div>
        </section>
      ))}
      <Voice />
    </div>
  )
}
