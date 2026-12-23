import { SearchBox } from '../ui/searchBox'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useList, useView } from './adminData'
import { LongList, PersonLine, Rows, useSettled } from './adminParts'
import { counted } from './adminWords'

const SHOWS = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'makers', label: 'Makers' },
  { value: 'admins', label: 'Admins' },
  { value: 'banned', label: 'Banned' },
] as const
type Show = (typeof SHOWS)[number]['value']

export function People() {
  const [show, setShow] = useView<Show>('People show', 'everyone')
  const [words, setWords] = useView('People words', '')
  const q = useSettled(words)
  const list = useList('find_people', { show, ...(q ? { q } : {}) }, person => person.personId)
  return (
    <>
      <div className="adm-look">
        <SearchBox value={words} onChange={setWords} label="Search People" testId="admin-search-people" />
        <CapsuleControl choices={SHOWS} value={show} onChange={setShow} ariaLabel="Which People" />
      </div>
      <div>
        {list.state === 'here' && list.total > 0 && <p className="adm-quiet" role="status">{counted(list.total, 'person', 'people')}</p>}
        <LongList list={list} empty={q ? { title: 'Nobody Found', description: 'Look for a name, an email or an id.', art: 'search' } : { title: show === 'banned' ? 'Nobody Is Banned' : 'Nobody Here Yet' }}>
          {items => <Rows>{items.map(person => <PersonLine key={person.personId} person={person} />)}</Rows>}
        </LongList>
      </div>
    </>
  )
}
