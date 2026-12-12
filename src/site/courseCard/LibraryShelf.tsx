import { useEffect, useRef, useState } from 'react'
import { Button } from '../ui/action'
import { CapsuleControl, type CapsuleChoice } from '../components/capsule/CapsuleControl'
import { logInfo } from '../core/log'
import { CoursePicture } from './CoursePicture'
import { CourseTile } from './CourseTile'
import { bindCentered, useFinePointer, useReducedMotion } from './media'
import {
  emptyShelf,
  shelfView,
  type EmptyShelf,
  type ShelfCourse,
  type ShelfFilter,
} from './shelf'
import './courseCard.css'

const FILTERS: readonly CapsuleChoice<ShelfFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'finished', label: 'Finished' },
]

export interface LibraryShelfProps {
  courses: readonly ShelfCourse[]
  onOpen: (course: ShelfCourse) => void
  onNavigate: (path: string) => void
}

function emptyCopy(kind: EmptyShelf, topic: string): string {
  if (kind === 'search') return `No course on ${topic} yet. Make one with the AI you already use.`
  if (kind === 'finished') return 'No finished course yet. Open one and work through it.'
  if (kind === 'progress') return 'No course in progress. Open one to begin.'
  return 'No courses here yet. Add one to start your shelf.'
}

export function LibraryShelf({ courses, onOpen, onNavigate }: LibraryShelfProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<ShelfFilter>('all')
  const [continueHot, setContinueHot] = useState(false)
  const [continueCenter, setContinueCenter] = useState(false)
  const continueRef = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const fine = useFinePointer()
  const view = shelfView(courses, filter, query)
  const empty = emptyShelf(view, filter, courses.length)
  const featuredId = view.featured?.id ?? ''

  useEffect(() => {
    if (fine || reduced || !featuredId) {
      setContinueCenter(false)
      return
    }
    return bindCentered(`continue:${featuredId}`, continueRef.current, setContinueCenter)
  }, [fine, reduced, featuredId])

  useEffect(() => {
    if (empty === 'search') {
      logInfo('library', 'library.search_empty', `No course on ${view.trimmed} yet.`, { topic: view.trimmed })
    } else if (empty === 'finished') {
      logInfo('library', 'library.filter_empty', 'No finished course to show.')
    } else if (empty === 'progress') {
      logInfo('library', 'library.filter_empty', 'No course in progress to show.')
    } else if (empty === 'none') {
      logInfo('library', 'library.empty', 'No courses on the shelf.')
    }
  }, [empty, view.trimmed])

  const open = (course: ShelfCourse) => {
    logInfo('library', 'library.course_opened', `Opened ${course.name}.`, { id: course.id })
    onOpen(course)
  }

  const makeCourse = () => {
    const topic = view.trimmed
    logInfo('library', 'library.make_course', `Asked to make a course on ${topic}.`, { topic })
    onNavigate(`/create?topic=${encodeURIComponent(topic)}`)
  }

  return (
    <section className="sx-shelf" data-testid="library-shelf">
      <div className="sx-shelf-head">
        <h1 className="sx-shelf-title">Library</h1>
        <div className="sx-shelf-search">
          <label className="sx-shelf-search-label" htmlFor="shelf-search">
            Search Courses
          </label>
          <input
            id="shelf-search"
            className="sx-input"
            type="search"
            value={query}
            placeholder="Search Courses"
            autoComplete="off"
            data-testid="shelf-search"
            onChange={event => setQuery(event.target.value)}
          />
        </div>
      </div>

      <CapsuleControl
        choices={FILTERS}
        value={filter}
        onChange={setFilter}
        ariaLabel="Filter courses"
        testId="shelf-filter"
      />

      {view.featured ? (
        <article
          ref={continueRef}
          className="sx-shelf-continue"
          data-testid="shelf-continue"
          onPointerEnter={event => {
            if (event.pointerType === 'mouse') setContinueHot(true)
          }}
          onPointerLeave={event => {
            if (event.pointerType === 'mouse') setContinueHot(false)
          }}
        >
          <CoursePicture
            sceneId={view.featured.sceneId}
            active={!reduced && (fine ? continueHot : continueCenter)}
            finished={false}
            reduced={reduced}
          />
          <div className="sx-shelf-continue-copy">
            <h2 className="sx-shelf-continue-name">{view.featured.name}</h2>
            <p className="sx-shelf-continue-next">{view.featured.nextLesson}</p>
          </div>
          <Button
            variant="primary"
            aria-label={`Continue ${view.featured.name}`}
            data-testid="shelf-continue-button"
            onFocus={() => setContinueHot(true)}
            onBlur={() => setContinueHot(false)}
            onClick={() => open(view.featured!)}
          >
            Continue
          </Button>
        </article>
      ) : null}

      {empty ? (
        <div className="sx-shelf-empty" role="status" data-testid="shelf-empty">
          <p>{emptyCopy(empty, view.trimmed)}</p>
          {empty === 'search' ? (
            <Button variant="primary" data-testid="shelf-make" onClick={makeCourse}>
              Make This Course
            </Button>
          ) : null}
          {empty === 'none' ? (
            <Button variant="primary" onClick={() => onNavigate('/add')}>
              Add a Course
            </Button>
          ) : null}
          {empty === 'finished' || empty === 'progress' ? (
            <Button variant="outline" onClick={() => setFilter('all')}>
              Show All
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="sx-shelf-grid">
          {view.grid.map(course => (
            <li key={course.id}>
              <CourseTile course={course} onOpen={open} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
