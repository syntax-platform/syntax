// The second tab: Classes, your Library, a school's Library and a class, as one place with one layer of cards
// (piece-1-library.md; build-1.md). The address says which face is shown; the title row changes it in place.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { useLocation, useSearch } from 'wouter'
import { logInfo, logWarn } from '../core/log'
import { notify } from '../notice/notify'
import { Part, Slot } from '../slots/Part'
import { ConfirmDialog } from '../ui/dialog'
import { FilterMenu, type FilterMenuGroup } from '../ui/menu/FilterMenu'
import { MenuItem } from '../ui/menu'
import { StateBlock } from '../ui/state/StateBlock'
import { recordCourseProgressOpened } from '../courses'
import { usePageVisible } from '../frame/pageVisibility'
import {
  LIBRARY_ORDERS,
  OTHER,
  SCHOOL_ORDERS,
  classFace,
  classesView,
  libraryCourses,
  orderSchool,
  schoolView,
  wallOf,
  wallView,
  type LibraryOrder,
  type SchoolOrder,
  type StripState,
} from './faces'
import type { ScenePocket } from './scene'
import { classColours } from './Pocket'
import { classScene, classesScene, wallScene, type LayerCard, type Scene } from './scene'
import { sizesFor } from './layout'
import { LibraryStrip } from './LibraryStrip'
import { faceOf, facePath, sameFace, type Face } from './place'
import { hasClasses, leaveClass, openingGrade, isPast } from './shelf/rules'
import { chooseDemoPerson, useLibraryData, type ShelfCourse } from './shelfData'
import { Stage } from './Stage'
import { TitleRow, type TitleWord } from './TitleRow'
import './library.css'
import './shelf.css'

export interface LibraryPlaceProps {
  searchValue: string
  onSearchChange: (next: string) => void
  onNavigate: (path: string) => void
  onSearchAllOfSyntax: () => void
  searchActionSignal?: { kind: 'enter' | 'down'; seq: number } | null
  samplesOverride?: boolean
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches)
    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}

/** The content's width and the window's size, read on resize only. */
function useBox(ref: React.RefObject<HTMLElement | null>): { width: number; windowWidth: number; windowHeight: number } {
  const [box, setBox] = useState(() => ({
    width: typeof window === 'undefined' ? 1100 : Math.min(1100, window.innerWidth - 48),
    windowWidth: typeof window === 'undefined' ? 1440 : window.innerWidth,
    windowHeight: typeof window === 'undefined' ? 900 : window.innerHeight,
  }))
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const width = el.clientWidth
      if (width > 0) setBox(prev => (prev.width === width && prev.windowWidth === window.innerWidth && prev.windowHeight === window.innerHeight ? prev : { width, windowWidth: window.innerWidth, windowHeight: window.innerHeight }))
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [ref])
  return box
}

const STRIP_STATES = new Set<string>(['all', 'in-progress', 'not-started', 'finished'])

export function LibraryPlace({ searchValue, onSearchChange, onNavigate, onSearchAllOfSyntax, searchActionSignal = null, samplesOverride }: LibraryPlaceProps) {
  const [location, setLocation] = useLocation()
  const search = useSearch()
  const params = useMemo(() => new URLSearchParams(search), [search])
  const data = useLibraryData({ samples: samplesOverride })
  const reduced = useReducedMotion()
  const visible = usePageVisible()
  const boxRef = useRef<HTMLDivElement>(null)
  const box = useBox(boxRef)
  const sizes = useMemo(() => sizesFor(box.width, box.windowWidth, box.windowHeight), [box])

  const classesHere = hasClasses(data.shelf)
  const asked = faceOf(location) ?? { kind: 'library' as const }
  // A face that cannot be shown falls back to one that can, with a log line saying why.
  const face: Face =
    (asked.kind === 'classes' && !classesHere) || (asked.kind === 'school' && !data.schools.has(asked.school))
      ? { kind: 'library' }
      : asked.kind === 'class' && !data.shelf.classes.some(entry => entry.id === asked.class && entry.gone === undefined)
        ? classesHere
          ? { kind: 'classes' }
          : { kind: 'library' }
        : asked
  useEffect(() => {
    if (!visible || !data.ready || sameFace(face, asked)) return
    logWarn('library', 'library.face_unavailable', 'That page of your Library is not here. Showing what is.', { asked: facePath(asked), shown: facePath(face) })
    setLocation(facePath(face), { replace: true })
  }, [visible, data.ready, face, asked, setLocation])

  // The demo shows a made-up person; `?person=cleo` chooses another.
  const person = params.get('person')
  useEffect(() => {
    if (person && data.demo) chooseDemoPerson(person)
  }, [person, data.demo])

  const go = useCallback(
    (next: Face) => {
      if (sameFace(next, face)) return
      logInfo('library', 'library.face_changed', `Showed ${facePath(next)}.`, { from: facePath(face), to: facePath(next) })
      onNavigate(facePath(next))
    },
    [face, onNavigate],
  )

  // ---- What each face holds ----

  const wallCards = useMemo(() => wallOf(data), [data])
  const onWall = useMemo(() => new Set(wallCards.map(card => card.courseId)), [wallCards])
  const classes = useMemo(() => classesView(data, wallCards), [data, wallCards])
  const mine = useMemo(() => libraryCourses(data, wallCards), [data, wallCards])

  const mineView = data.shelf.views.mine
  const order = (LIBRARY_ORDERS.some(item => item.id === mineView?.order) ? mineView!.order : 'added') as LibraryOrder
  const showParam = params.get('show') ?? 'all'
  const stripState = (STRIP_STATES.has(showParam) ? showParam : 'all') as StripState
  const subject = params.get('subject')

  const schoolId = face.kind === 'school' ? face.school : null
  const schoolKey = schoolId ? `school:${schoolId}` : null
  const schoolViewSaved = schoolKey ? data.shelf.views[schoolKey] : undefined
  const grade = schoolId ? (params.get('grade') ?? openingGrade(data.shelf, schoolId, data.facts) ?? null) : null
  const school = useMemo(() => (schoolId ? schoolView(data, schoolId, grade === 'all' ? null : grade) : null), [data, schoolId, grade])
  const schoolOrder = (SCHOOL_ORDERS.some(item => item.id === schoolViewSaved?.order) ? schoolViewSaved!.order : 'by-class') as SchoolOrder

  const hideFinished = face.kind === 'school' ? Boolean(schoolViewSaved?.hideFinished) : Boolean(mineView?.hideFinished)
  const wallCourses: readonly ShelfCourse[] = face.kind === 'school' ? (school?.courses ?? []) : mine
  const wall = useMemo(
    () =>
      wallView(wallCourses, {
        state: face.kind === 'school' ? 'all' : stripState,
        subject,
        query: searchValue,
        order: face.kind === 'school' ? 'name' : order,
        hideFinished,
      }),
    [wallCourses, face.kind, stripState, subject, searchValue, order, hideFinished],
  )
  const wallIds = face.kind === 'school' && school ? orderSchool(school, schoolOrder, wall.ids) : wall.ids
  const pileIds = face.kind === 'school' && school ? orderSchool(school, schoolOrder, wall.pile) : wall.pile

  const opened = useMemo(() => (face.kind === 'class' ? classFace(data, face.class, onWall) : null), [data, face, onWall])
  const [pastOpen, setPastOpen] = useState(false)

  const schoolMarks = useMemo(() => new Map([...data.schools].map(([id, value]) => [id, value.mark])), [data.schools])
  const classesSceneNow = useMemo(() => classesScene(classes, sizes, pastOpen, schoolMarks), [classes, sizes, pastOpen, schoolMarks])
  const pocketSlots: ScenePocket[] = classesHere ? classesSceneNow.pockets : []

  const scene: Scene = useMemo(() => {
    if (face.kind === 'classes') return classesSceneNow
    if (face.kind === 'class' && opened) return classScene(opened, sizes)
    const byClass = face.kind === 'school' && school && schoolOrder === 'by-class' && !hideFinished
    if (byClass) {
      const shown = new Set(wallIds)
      const sections = school.sections.map(section => ({ ...section, ids: section.ids.filter(id => shown.has(id)) })).filter(section => section.ids.length > 0)
      return wallScene(wallIds, [], sizes, { sections })
    }
    return wallScene(wallIds, pileIds, sizes, face.kind === 'school' && school ? { seconds: school.classNames } : {})
  }, [face, classesSceneNow, opened, sizes, school, schoolOrder, hideFinished, wallIds, pileIds])

  // The layer keeps every card it has held, so a card leaving a face fades where it stands instead of vanishing.
  const layerRef = useRef(new Map<string, LayerCard>())
  const layer = useMemo(() => {
    const next = new Map(layerRef.current)
    for (const course of mine) next.set(course.id, { key: course.id, course })
    for (const course of school?.courses ?? []) next.set(course.id, { key: course.id, course })
    for (const work of classes.work.values()) next.set(work.key, { key: work.key, work })
    for (const work of opened?.work.values() ?? []) next.set(work.key, { key: work.key, work })
    // Fresh progress for every course card kept; a school's course that is not yours stays marked so.
    for (const key of [...next.keys()]) {
      const course = data.courses.get(key)
      const held = next.get(key)!.course
      if (course && held) next.set(key, { key, course: held.notYours ? { ...course, notYours: true } : course })
    }
    layerRef.current = next
    return [...next.values()]
  }, [mine, school, classes, opened, data.courses])

  // ---- Saving a view ----

  const saveView = useCallback(
    (key: string, change: Partial<{ order: string; hideFinished: boolean; grade: string }>) => {
      const was = data.shelf.views[key] ?? { order: key === 'mine' ? 'added' : 'by-class', hideFinished: false }
      const ok = data.save({ ...data.shelf, views: { ...data.shelf.views, [key]: { ...was, ...change, at: Date.now() } } })
      if (!ok) notify('This browser would not save that. Free some space, then try again.', { tone: 'error', source: 'library' })
    },
    [data],
  )

  const setQuery = useCallback(
    (change: Record<string, string | null>) => {
      const next = new URLSearchParams(search)
      for (const [key, value] of Object.entries(change)) {
        if (value === null) next.delete(key)
        else next.set(key, value)
      }
      const text = next.toString()
      setLocation(`${facePath(face)}${text ? `?${text}` : ''}`, { replace: true })
    },
    [search, face, setLocation],
  )

  // ---- Presses ----

  const openCard = useCallback(
    (key: string) => {
      const course = data.courses.get(key) ?? layerRef.current.get(key)?.course
      if (!course) {
        const work = layerRef.current.get(key)?.work
        if (work?.courseId) return openCard(work.courseId)
        notify(`${work?.title ?? 'This'} opens with the class's next step, coming soon.`, { source: 'library' })
        logInfo('library', 'library.work_not_ready', 'An assignment was pressed; assignments open in a later piece.', { key })
        return
      }
      if (course.placeholder) {
        notify(`${course.name} is a made-up course in the demo, with no lessons.`, { source: 'library' })
        return
      }
      if (!data.courses.has(course.id)) {
        onNavigate(`/course/${encodeURIComponent(course.id)}`)
        return
      }
      recordCourseProgressOpened(course.id)
      logInfo('course', 'course.opened', `Opened course "${course.name}".`, { courseId: course.id, source: 'library', face: face.kind })
      onNavigate(`/course/${encodeURIComponent(course.id)}`)
    },
    [data.courses, face.kind, onNavigate],
  )

  const openPocket = useCallback(
    (id: string) => {
      if (id === OTHER) {
        go({ kind: 'library' })
        return
      }
      go({ kind: 'class', class: id })
    },
    [go],
  )

  const [menuFor, setMenuFor] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<string | null>(null)

  const pin = useCallback(
    (id: string) => {
      const pinned = data.shelf.pins.some(item => item.id === id && item.gone === undefined)
      const now = Date.now()
      const pins = pinned
        ? data.shelf.pins.map(item => (item.id === id && item.gone === undefined ? { ...item, gone: now } : item))
        : [...data.shelf.pins.filter(item => item.id !== id), { id, at: now }]
      if (!data.save({ ...data.shelf, pins })) notify('This browser would not save that. Free some space, then try again.', { tone: 'error' })
      logInfo('library', pinned ? 'classes.unpinned' : 'classes.pinned', `${pinned ? 'Unpinned' : 'Pinned'} ${id}.`, { classId: id })
    },
    [data],
  )

  const moveToPast = useCallback(
    (id: string) => {
      const before = data.shelf
      const name = data.classes.get(id)?.name ?? 'The class'
      const now = Date.now()
      data.save({ ...before, classes: before.classes.map(entry => (entry.id === id ? { ...entry, past: { at: now, why: 'you' as const } } : entry)) })
      logInfo('library', 'classes.moved_to_past', `Moved ${name} to Past Classes.`, { classId: id })
      notify(`${name} Moved to Past Classes`, { source: 'library', action: { label: 'Undo', onPress: () => data.save(before) } })
    },
    [data],
  )

  const confirmLeave = useCallback(() => {
    const id = leaving
    setLeaving(null)
    if (!id) return
    const name = data.classes.get(id)?.name ?? 'the class'
    const result = leaveClass(data.shelf, id, data.facts, Date.now())
    if (!data.save(result.shelf)) {
      notify('This browser would not save that. Free some space, then try again.', { tone: 'error' })
      return
    }
    logInfo('library', 'classes.left', `Left ${name}.`, { classId: id, leaving: result.leaving.length, staying: result.staying.length })
    notify(
      result.staying.length > 0
        ? `You left ${name}. The ${result.staying.length === 1 ? 'course' : `${result.staying.length} courses`} you started ${result.staying.length === 1 ? 'is' : 'are'} in Other Courses.`
        : `You left ${name}.`,
      { source: 'library' },
    )
  }, [leaving, data])

  const menuRows = useMemo(() => {
    if (!menuFor) return null
    const view = classes.pockets.get(menuFor)
    if (!view?.doc) return null
    const close = (then: () => void) => () => {
      setMenuFor(null)
      then()
    }
    const entry = data.shelf.classes.find(item => item.id === menuFor)
    const past = entry ? isPast(entry, data.facts) : false
    const standing =
      view.standing?.kind === 'official'
        ? `Official. Agreed by ${view.standing.by}.`
        : view.standing?.kind === 'yours'
          ? 'Made by You.'
          : `Unofficial. Made by ${view.standing?.kind === 'community' && view.standing.maker ? view.standing.maker : 'someone outside the school'}.`
    return {
      id: menuFor,
      rows: (
        <>
          {!past && (
            <MenuItem onSelect={close(() => pin(menuFor))} testId="pocket-pin">
              {view.pinned ? 'Unpin' : 'Pin to Top'}
            </MenuItem>
          )}
          <MenuItem onSelect={close(() => notify(standing, { source: 'library' }))} testId="pocket-who">
            Who Made This
          </MenuItem>
          {!past && (
            <MenuItem onSelect={close(() => moveToPast(menuFor))} testId="pocket-past">
              Move to Past Classes
            </MenuItem>
          )}
          <MenuItem onSelect={close(() => setLeaving(menuFor))} testId="pocket-leave">
            Leave This Class
          </MenuItem>
        </>
      ),
    }
  }, [menuFor, classes, data.shelf.classes, data.facts, pin, moveToPast])

  const addClass = useCallback(() => {
    logInfo('library', 'library.add_class', 'Add a Class was pressed.', { face: face.kind })
    notify('Ask your teacher for your class link, then open it here. Adding a class by its school comes next.', { source: 'library' })
  }, [face.kind])

  const pressPile = useCallback(() => {
    saveView(face.kind === 'school' && schoolKey ? schoolKey : 'mine', { hideFinished: false })
  }, [face.kind, schoolKey, saveView])

  // The frame's search: Enter opens the first card, Down moves into the wall.
  const lastSignal = useRef(0)
  useEffect(() => {
    if (!searchActionSignal || searchActionSignal.seq === lastSignal.current) return
    lastSignal.current = searchActionSignal.seq
    if (face.kind !== 'library' && face.kind !== 'school') return
    const first = wallIds[0]
    if (searchActionSignal.kind === 'enter') {
      if (first) openCard(first)
      else if (searchValue.trim()) onSearchAllOfSyntax()
    } else if (first) {
      boxRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(first)}"] a`)?.focus()
    }
  }, [searchActionSignal, face.kind, wallIds, openCard, searchValue, onSearchAllOfSyntax])

  // ---- Words ----

  const schoolsHere = useMemo(() => {
    const withClass = new Set(data.shelf.classes.filter(entry => entry.gone === undefined && entry.school).map(entry => entry.school!))
    return data.shelf.schools
      .filter(entry => entry.gone === undefined && withClass.has(entry.id) && data.schools.has(entry.id))
      .sort((a, b) => a.addedAt - b.addedAt)
      .map(entry => data.schools.get(entry.id)!)
  }, [data.shelf, data.schools])

  const words: TitleWord[] = [
    ...(classesHere ? [{ face: { kind: 'classes' } as Face, label: 'Classes' }] : []),
    { face: { kind: 'library' }, label: 'Library' },
    ...schoolsHere.map(item => ({ face: { kind: 'school', school: item.id } as Face, label: item.name, mark: item.mark })),
  ]
  const firstSchool = schoolsHere.length > 0 ? words.length - schoolsHere.length : -1
  const currentClassCount = classes.groups.flatMap(group => group.pockets).filter(id => id !== OTHER).length
  const count =
    face.kind === 'classes' ? String(currentClassCount) : face.kind === 'library' ? String(mine.length) : face.kind === 'school' ? String(school?.courses.length ?? 0) : null

  const emptyEverything = data.ready && face.kind === 'library' && mine.length === 0 && !classesHere
  const searchFoundNothing = (face.kind === 'library' || face.kind === 'school') && wallCourses.length > 0 && wallIds.length === 0 && pileIds.length === 0 && searchValue.trim().length > 0
  const onlyPast = face.kind === 'classes' && currentClassCount === 0 && classes.past !== null && classes.otherCount === 0

  // ---- The control row: the strip and the menu, on a Library only ----

  const menuGroups: FilterMenuGroup<string>[] = []
  if (wall.subjects.length > 0) {
    menuGroups.push({
      label: 'Subject',
      compact: true,
      itemTestIdPrefix: 'library-subject',
      options: [{ value: '', label: 'All Subjects' }, ...wall.subjects.map(item => ({ value: item, label: item }))],
      value: subject ?? '',
      onSelect: next => setQuery({ subject: next || null }),
    })
  }
  const orders = face.kind === 'school' ? SCHOOL_ORDERS : LIBRARY_ORDERS
  const currentOrder = face.kind === 'school' ? schoolOrder : order
  menuGroups.push({
    label: 'Order',
    itemTestIdPrefix: 'library-order',
    options: orders.map(item => ({ value: item.id, label: item.label })),
    value: currentOrder,
    onSelect: next => saveView(schoolKey ?? 'mine', { order: next }),
  })
  if (wallCourses.some(course => course.lessons > 0 && course.finished >= course.lessons)) {
    menuGroups.push({
      label: 'Finished',
      itemTestIdPrefix: 'library-finished',
      options: [
        { value: 'show', label: 'Show Finished' },
        { value: 'hide', label: 'Hide Finished' },
      ],
      value: hideFinished ? 'hide' : 'show',
      onSelect: next => saveView(schoolKey ?? 'mine', { hideFinished: next === 'hide' }),
    })
  }
  const orderLabel = orders.find(item => item.id === currentOrder)?.label ?? ''

  const gradeStrip = school && school.grades.length >= 2 ? ['all', ...school.grades] : []

  const controls =
    (face.kind === 'library' && mine.length > 0) || (face.kind === 'school' && school && school.courses.length > 0) ? (
      <div className="sx-shelf-controls" data-testid="library-controls-row">
        {face.kind === 'library' && wall.strip.length > 0 && (
          <Part
            id="library.strip@1"
            model={{ states: wall.strip, subjects: wall.subjects, activeState: stripState, activeSubject: subject, onSelect: next => setQuery({ show: next === 'all' ? null : next }) }}
            className="sx-part-token-scope"
          >
            <LibraryStrip
              states={wall.strip}
              activeState={stripState}
              onSelect={next => setQuery({ show: next === 'all' ? null : next })}
            />
          </Part>
        )}
        {face.kind === 'school' && gradeStrip.length > 0 && (
          <LibraryStrip
            states={gradeStrip}
            activeState={grade ?? 'all'}
            labelOf={value => (value === 'all' ? 'All Grades' : `Grade ${value}`)}
            ariaLabel="Grade"
            onSelect={next => {
              saveView(schoolKey!, { grade: next })
              setQuery({ grade: next })
            }}
          />
        )}
        <span className="sx-shelf-controls-end">
          <FilterMenu
            className="sx-lib-menu-wrap"
            triggerClassName="sx-lib-menu-trigger"
            triggerLabel={subject ?? orderLabel}
            triggerAriaLabel={`Filter and order: ${subject ?? 'All Subjects'}, ${orderLabel}${hideFinished ? ', finished hidden' : ''}`}
            filtered={subject !== null || hideFinished}
            ariaLabel="Filter and order"
            groups={menuGroups}
            align="end"
            testId="library-view-menu"
            triggerTestId="library-menu-trigger"
            panelTestId="library-menu-dropdown"
            onClear={() => setQuery({ subject: null })}
            clearLabel="Show all subjects"
          />
          {face.kind === 'library' && (
            <Part id="library.add-button@1" model={{ onNavigate }}>
              <a
                href="#/add"
                className="sx-lib-add-btn sx-pressable"
                data-testid="library-add-course"
                onClick={event => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
                  event.preventDefault()
                  onNavigate('/add')
                }}
              >
                <Plus size={16} strokeWidth={2} aria-hidden="true" />
                <span>Add a Course</span>
              </a>
            </Part>
          )}
        </span>
      </div>
    ) : null

  const gridModel = { count: wallIds.length, total: wallCourses.length, activeState: stripState, activeSubject: subject, searchValue }
  const firstVisit = schoolKey !== null && schoolViewSaved === undefined

  return (
    <section className="sx-shelf-page" data-testid="page-library" data-face={face.kind}>
      <TitleRow
        words={words}
        firstSchool={firstSchool}
        current={face.kind === 'class' ? { kind: 'classes' } : face}
        count={count}
        quietAdd={!classesHere && schoolsHere.length === 0}
        onChoose={go}
        onAddClass={addClass}
      />

      {face.kind === 'class' && opened && (
        <header className="sx-shelf-class-header" style={classColours(opened.doc.colour ?? opened.school?.colour)} data-testid="library-class-header">
          <span className="sx-shelf-class-school">{opened.school ? `${opened.school.name}, Grade ${opened.doc.grades.join(', ')}` : 'Made by You'}</span>
          <h1 className="sx-shelf-class-name">{opened.doc.name}</h1>
          <span className="sx-shelf-class-by">
            {[opened.doc.teacher, opened.standing.kind === 'official' ? `Official, agreed by ${opened.standing.by}.` : opened.standing.kind === 'community' ? `Unofficial, made by ${opened.standing.maker ?? 'someone outside the school'}.` : 'Made by You.'].filter(Boolean).join('. ')}
          </span>
        </header>
      )}

      {face.kind === 'school' && firstVisit && school && <p className="sx-shelf-first-note">Every course at {school.school.name}.</p>}
      {data.demo && (
        <p className="sx-shelf-demo-note" data-testid="library-demo-person">
          Demo: {data.demo.people.find(item => item.id === data.demo!.person)?.who}.{' '}
          {data.demo.people
            .filter(item => item.id !== data.demo!.person)
            .map(item => (
              <a key={item.id} href={`#${facePath(face)}?person=${item.id}`}>
                Show {item.id.charAt(0).toUpperCase() + item.id.slice(1)}
              </a>
            ))}
        </p>
      )}

      {controls}
      <Slot id="library.before-grid@1" model={gridModel} className="sx-lib-before-grid-slot" />

      <div ref={boxRef} className="sx-shelf-box">
        {emptyEverything ? (
          <StateBlock
            art="empty"
            title="Nothing Here Yet"
            description="Add your school's classes, or any course you like."
            primaryAction={{ label: 'Add a Class', onClick: addClass, testId: 'library-empty-add-class' }}
            secondaryAction={{ label: 'Add a Course', onClick: () => onNavigate('/add'), variant: 'primary', testId: 'library-empty-add-course' }}
            testId="library-empty"
          />
        ) : searchFoundNothing ? (
          <StateBlock
            art="search"
            title={`Nothing Called "${searchValue.trim().slice(0, 20)}" Here`}
            primaryAction={{ label: 'Clear Search', onClick: () => onSearchChange(''), testId: 'library-clear-search' }}
            testId="library-nothing-found"
          />
        ) : onlyPast ? (
          <StateBlock
            art="empty"
            title="Your School Year Is Over"
            description="Your classes from this year are in Past Classes below."
            primaryAction={{ label: 'Add a Class', onClick: addClass }}
            testId="library-year-over"
          />
        ) : null}
        {!emptyEverything && data.ready && (
          <Part id="library.grid@1" model={gridModel}>
            <Stage
              scene={searchFoundNothing ? { ...scene, cards: new Map(), height: 0 } : scene}
              layer={layer}
              pockets={classes.pockets}
              pocketSlots={pocketSlots}
              sizes={sizes}
              reduced={reduced}
              onOpenCard={openCard}
              onOpenPocket={openPocket}
              menu={menuRows}
              onPocketMenu={setMenuFor}
              onOpenSchool={id => go({ kind: 'school', school: id })}
              onTogglePast={() => setPastOpen(open => !open)}
              onPressPile={pressPile}
            />
          </Part>
        )}
        {(face.kind === 'library' || face.kind === 'school') && pileIds.length > 0 && wallIds.length === 0 && !searchFoundNothing && (
          <p className="sx-shelf-all-done">Every course here is done.</p>
        )}
      </div>

      <ConfirmDialog
        open={leaving !== null}
        title={`Leave ${leaving ? (data.classes.get(leaving)?.name ?? 'This Class') : 'This Class'}?`}
        body="Courses you started stay in your Library."
        confirmLabel="Leave"
        confirmTone="danger"
        onConfirm={confirmLeave}
        onCancel={() => setLeaving(null)}
        testId="library-leave-dialog"
      />
    </section>
  )
}
