import { useState } from 'react'
import { Switch } from '../../ui/action'
import { notify } from '../../notice/notify'
import { hasPart } from '../channel'
import { useAllLabs } from '../labs'
import { inWords, isPart, LABS, PARTS, type ChoiceId, type LabId, type PartId } from '../choices'

const GROUPS = [
  { name: 'Parts of Some Versions', all: Object.entries(PARTS) },
  { name: 'Labs', all: Object.entries(LABS) },
] as const

/** Everything that only some people or some versions have, with a switch each, for this checkout's Dev. The dev server keeps it (scripts/dev-setup.mjs). */
export function DevSetupList() {
  const labs = useAllLabs()
  const [changing, setChanging] = useState(false)

  const change = async (id: ChoiceId, on: boolean) => {
    setChanging(true)
    try {
      // The dev server keeps it and opens every page of this Dev again.
      const answer = await fetch('/__syntax-dev/setup', { method: 'POST', body: JSON.stringify({ id, to: inWords(on) }) })
      if (!answer.ok) throw new Error(String(answer.status))
    } catch {
      setChanging(false)
      notify('Dev could not keep that. Look at the window it was started in.', { tone: 'error', source: 'dev' })
    }
  }

  return (
    <div className="sx-dev-setup" data-testid="dev-setup">
      {GROUPS.map(({ name, all }) => (
        <section key={name} aria-label={name}>
          <h3>{name}</h3>
          {all.map(([id, { title, description }]) => (
            <label key={id} className="sx-dev-setup-row">
              <span><b>{title}</b><small>{description}</small></span>
              <Switch
                ariaLabel={title}
                checked={isPart(id) ? hasPart(id as PartId) : labs[id as LabId]}
                disabled={changing}
                data-testid={`dev-setup-${id}`}
                onCheckedChange={on => void change(id as ChoiceId, on)}
              />
            </label>
          ))}
        </section>
      ))}
    </div>
  )
}
