import type { ActionRow } from './contract'
import { useList } from './adminData'
import { ActionLine, LongList } from './adminParts'
import { dayHeading } from './adminWords'

/** Everything admins and their AIs changed, under the day it happened. */
export function Record() {
  const list = useList('list_actions', {}, action => action.actionId)
  return (
    <div className="adm-record">
    <LongList list={list} empty={{ title: 'Nothing Yet', description: 'Everything an admin or their AI changes is written down here.' }}>
      {items => {
        const days: { heading: string; actions: ActionRow[] }[] = []
        for (const action of items) {
          const heading = dayHeading(action.at)
          if (days.at(-1)?.heading !== heading) days.push({ heading, actions: [] })
          days.at(-1)!.actions.push(action)
        }
        return days.map(({ heading, actions }) => (
          <section key={heading} className="adm-day">
            <h2>{heading}</h2>
            <ul className="adm-acts">{actions.map(action => <ActionLine key={action.actionId} action={action} />)}</ul>
          </section>
        ))
      }}
    </LongList>
    </div>
  )
}
