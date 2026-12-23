import { SearchBox } from '../ui/searchBox'
import { StateBlock } from '../ui/state'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useList, useView } from './adminData'
import { useAdmin } from './AdminHost'
import { LongList, PersonLine, Rows, useSettled } from './adminParts'
import { personPath } from './adminPath'
import { Panes } from './Panes'
import { Person } from './Person'

const SHOWS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'makers', label: 'Makers' },
  { value: 'admins', label: 'Admins' },
  { value: 'banned', label: 'Banned' },
] as const
type Show = (typeof SHOWS)[number]['value']

export function People({ id }: { id: string | null }) {
  const { wide } = useAdmin()
  const [show, setShow] = useView<Show>('People show', 'everyone')
  const [words, setWords] = useView('People words', '')
  const q = useSettled(words)
  const list = useList('find_people', { show, ...(q ? { q } : {}) }, person => person.personId)
  const personId = id ?? (wide ? list.items[0]?.personId : null) ?? null
  return (
    <Panes
      name="People"
      open={personId && personPath(personId)}
      look={
        <>
          <SearchBox value={words} onChange={setWords} label={list.total && show === 'everyone' && !q ? `Search ${list.total} People` : 'Search People'} testId="admin-search-people" />
          <CapsuleControl size="small" choices={SHOWS} value={show} onChange={setShow} ariaLabel="Which People" />
        </>
      }
      list={
        <LongList list={list} empty={q ? { title: 'Nobody Found', description: 'Look for a name, an email or an id.', art: 'search' } : { title: show === 'banned' ? 'Nobody Is Banned' : 'Nobody Here Yet' }}>
          {items => <Rows>{items.map(person => <PersonLine key={person.personId} person={person} />)}</Rows>}
        </LongList>
      }
    >
      {personId ? <Person personId={personId} /> : list.state === 'here' && <div className="adm-alone"><StateBlock compact title="Nobody Chosen" /></div>}
    </Panes>
  )
}
