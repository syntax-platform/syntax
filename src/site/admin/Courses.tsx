import { SearchBox } from '../ui/searchBox'
import { StateBlock } from '../ui/state'
import { CapsuleControl } from '../ui/tabs/CapsuleControl'
import { useList, useView } from './adminData'
import { useAdmin } from './AdminHost'
import { CourseLine, LongList, Rows, useSettled } from './adminParts'
import { coursePath } from './adminPath'
import { Course } from './Course'
import { Panes } from './Panes'

const SHOWS = [
  { value: 'published', label: 'Published' },
  { value: 'waiting', label: 'New' },
  { value: 'taken_down', label: 'Taken Down' },
  { value: 'drafts', label: 'Drafts' },
] as const
type Show = (typeof SHOWS)[number]['value']
const NONE: Record<Show, string> = { published: 'Nothing Is Published Yet', waiting: 'Every Release Is Looked At', taken_down: 'Nothing Is Taken Down', drafts: 'No Drafts' }

export function Courses({ id }: { id: string | null }) {
  const { wide } = useAdmin()
  const [show, setShow] = useView<Show>('Courses show', 'published')
  const [words, setWords] = useView('Courses words', '')
  const q = useSettled(words)
  const list = useList('find_courses', { show, ...(q ? { q } : {}) }, course => course.courseId)
  const courseId = id ?? (wide ? list.items[0]?.courseId : null) ?? null
  return (
    <Panes
      name="Courses"
      open={courseId && coursePath(courseId)}
      look={
        <>
          <SearchBox value={words} onChange={setWords} label="Search Courses" testId="admin-search-courses" />
          <CapsuleControl size="small" choices={SHOWS} value={show} onChange={setShow} ariaLabel="Which Courses" />
        </>
      }
      list={
        <LongList list={list} empty={q ? { title: 'No Course Found', description: 'Look for its name or its maker.', art: 'search' } : { title: NONE[show] }}>
          {items => <Rows>{items.map(course => <CourseLine key={course.courseId} course={course} />)}</Rows>}
        </LongList>
      }
    >
      {courseId ? <Course courseId={courseId} /> : list.state === 'here' && <div className="adm-alone"><StateBlock compact title="No Course Chosen" /></div>}
    </Panes>
  )
}
