import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { OfficialMark } from '../components/OfficialMark'
import { SYNTAX_MAKER } from '../courses/maker'
import { coverOfMade, type MadeCourse } from '../create/space/createClient'
import { LessonPicture } from '../pixelCards/LessonTile'
import { InitialPicture } from '../profile/InitialPicture'
import { orbitLayout } from '../profile/orbitGeometry'
import { ProfileOrbitStage } from '../profile/ProfileOrbit'
import { TheS } from '../shell/TheS'
import { Key } from '../ui/key'
import { Arrive } from '../ui/loading'
import { Sheet } from '../ui/sheet'
import { usePhone } from '../ui/useMedia'
import { Banner } from '../whatsNew/banner/Banner'
import { updatesBy } from '../whatsNew/changes'
import { dayName } from '../whatsNew/day'
import { shortLabelOf } from '../whatsNew/banner/choose'
import { openMadeCourse } from './openMadeCourse'
import { addressOf, closePerson, colourOf, nameOf, useShownPerson, type Person } from './person'
import { planetsOf, subjectOf } from './planets'
import { useMakerProfile } from './profile'
import '../profile/profile.css'
import './makerWindow.css'

export { askAbout } from './profile'

/** So many rows before the rest is asked for. */
const ROWS = 4
/** Somebody who makes Syntax has two lists, so each is shorter. */
const FEW = 3
const PICTURE = 96
const RINGS = 300
const ORBIT = orbitLayout({ ringsSize: RINGS, planetMax: 40, clearance: 4 })
const WAITING = <div className="sx-maker-wait">{Array.from({ length: ROWS }, (_, row) => <i key={row} className="sx-shape" />)}</div>

const lessonsOf = (count: number) => `${count} ${count === 1 ? 'Lesson' : 'Lessons'}`

/**
 * The one profile pop-up (MakerName opens it, from anywhere): a sheet to swipe down on a phone, a window on a computer.
 * Whoever it is stands in the middle from the first frame, because the name that was pressed already says who. It shows
 * only what is public: the name, the official check, and the courses they published (server/src/makers.ts).
 */
export function MakerWindow({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { person, open } = useShownPerson()
  const go = (path: string) => {
    // Where it leads comes first: closing takes the pop-up's own step out of the history.
    onNavigate(path)
    closePerson()
  }
  return (
    <Sheet open={open && person !== null} onClose={closePerson} title={person ? nameOf(person) : 'Profile'} width="square" bare arrow testId="maker" footer={person && <Ways person={person} go={go} />}>
      {person && (person.kind === 'builder'
        ? <BuilderProfile key={person.name} person={person} go={go} />
        : <MakerProfile key={person.id} person={person} shown={open} go={go} />)}
    </Sheet>
  )
}

type Go = (path: string) => void

/** A link that goes there without leaving the page, unless a key is held. */
const press = (act: () => void) => (event: MouseEvent) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  act()
}

function Ways({ person, go }: { person: Person; go: Go }) {
  if (person.kind === 'maker') return <MakerWays key={person.id} person={person} go={go} />
  return (
    <>
      <Key tone="quiet" size="small" width="words" href={addressOf(person)} target="_blank" rel="noreferrer" data-testid="maker-github">
        GitHub <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden="true" />
      </Key>
      <Key size="small" width="words" href="/whats-new" data-testid="maker-updates" onClick={press(() => go('/whats-new'))}>All Updates</Key>
    </>
  )
}

function MakerWays({ person, go }: { person: Extract<Person, { kind: 'maker' }>; go: Go }) {
  const { answer } = useMakerProfile(person.id)
  if (answer && !answer.ok && answer.missing) return <Key size="small" width="words" data-testid="maker-close" onClick={closePerson}>Close</Key>
  const address = addressOf(person)
  return <Key size="small" width="words" href={address} data-testid="maker-whole" onClick={press(() => go(address))}>Open Profile</Key>
}

/** As tall as the bar in makerWindow.css. */
const BAR = 72

/** Once the name has gone up, it stands in a bar of their colour, so the top is never bare. */
function NameBar({ person, place, title }: { person: Person; /** What the bar is filled with, over their colour. */ place?: ReactNode; title: RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const name = title.current
    if (!name || typeof IntersectionObserver === 'undefined') return
    const watch = new IntersectionObserver(seen => {
      const { intersectionRatio, boundingClientRect, rootBounds } = seen.at(-1)!
      setShown(intersectionRatio < 0.5 && boundingClientRect.top < (rootBounds?.top ?? 0))
    }, { root: name.closest('.sx-sheet-scroll'), rootMargin: `-${BAR}px 0px 0px`, threshold: 0.5 })
    watch.observe(name)
    return () => watch.disconnect()
  }, [title])
  return (
    <div className="sx-maker-bar" aria-hidden="true" data-shown={shown || undefined} data-testid="maker-bar">
      <div className={person.kind === 'maker' ? `sx-lib-hue-${colourOf(person)}` : undefined}>
        {place}
        <p>{nameOf(person)}{person.kind === 'maker' && person.official && <OfficialMark size={20} />}</p>
      </div>
    </div>
  )
}

/** Who it is, in the middle: the picture, the name, what they are here, and the numbers. */
function Who({ person, scene, place, says, numbers, children }: { person: Person; scene: ReactNode; place?: ReactNode; says: string; numbers: ReadonlyArray<readonly [count: number | null, one: string, many: string]>; children: ReactNode }) {
  const title = useRef<HTMLParagraphElement>(null)
  return (
    <div className="sx-maker" data-testid="maker-profile" data-kind={person.kind}>
      <NameBar person={person} place={place} title={title} />
      {scene}
      <div className="sx-maker-words">
        <p ref={title} className="sx-maker-title" aria-hidden="true">
          {nameOf(person)}
          {person.kind === 'maker' && person.official && <OfficialMark size={22} />}
        </p>
        <p className="sx-maker-says">{says}</p>
        {numbers.length > 0 && (
          <dl className="sx-maker-numbers" data-testid="maker-numbers">
            {numbers.map(([count, one, many]) => (
              <div key={many}>
                <dt>{count === 1 ? one : many}</dt>
                <dd>{count ?? <i className="sx-shape" />}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </div>
  )
}

function MakerProfile({ person, shown, go }: { person: Extract<Person, { kind: 'maker' }>; shown: boolean; go: Go }) {
  const phone = usePhone()
  const { answer, again } = useMakerProfile(person.id)
  const courses = answer?.ok ? answer.value.courses : null
  const planets = useMemo(() => planetsOf(courses ?? []), [courses])
  const [pointed, setPointed] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const lit = pointed ?? chosen
  const highlighted = useMemo(() => (lit ? new Set([lit]) : null), [lit])
  const planet = lit && planets.find(({ categoryId }) => categoryId === lit)
  const missing = answer && !answer.ok && answer.missing
  const lessons = courses?.reduce((sum, course) => sum + course.lessons, 0) ?? null
  const counted = courses?.length !== 0 && (!answer || answer.ok)

  return (
    <Who
      person={answer?.ok ? { kind: 'maker', ...answer.value.maker } : person}
      says={missing ? 'No Longer on Syntax' : planet ? `${planet.name} · ${lessonsOf(planet.lessons)}` : 'Makes Courses'}
      numbers={counted ? [[courses?.length ?? null, 'Course', 'Courses'], [lessons, 'Lesson', 'Lessons'], [courses ? planets.length : null, 'Subject', 'Subjects']] : []}
      scene={
        <div className={`sx-maker-scene sx-lib-hue-${colourOf(person)}`}>
          <div className="sx-maker-orbit" style={{ marginTop: -ORBIT.centerY }}>
            <ProfileOrbitStage
              ringsSize={RINGS} stageW={ORBIT.stageW} stageH={ORBIT.stageH} centerY={ORBIT.centerY}
              avatarSize={PICTURE} avatar={<Picture person={person} />}
              categories={planets} isPhone={phone} paused={!shown} slowed={lit !== null}
              highlightedCategoryIds={highlighted} pinnedCategoryId={chosen} activeTooltipCategoryId={null}
              onPlanetHover={setPointed} onPlanetFocus={setPointed}
              onPlanetToggle={id => setChosen(was => (was === id ? null : id))}
            />
          </div>
        </div>
      }
    >
      <Arrive
        state={answer ? (answer.ok || missing ? 'here' : 'failed') : 'coming'}
        label="Loading Courses"
        shape={WAITING}
        problem={{ title: navigator.onLine === false ? 'You Are Offline' : 'These Courses Did Not Load', description: navigator.onLine === false ? 'Their courses show here when you are back online.' : answer && !answer.ok ? answer.say : undefined }}
        onTryAgain={again}
      >
        {missing ? (
          <p className="sx-maker-none" data-testid="maker-missing">Nobody has this profile now. The account may have been deleted.</p>
        ) : courses?.length ? (
          <Courses courses={courses} subject={chosen} onSubject={setChosen} go={go} />
        ) : (
          <p className="sx-maker-none" data-testid="maker-empty">{person.name} has not published a course yet.</p>
        )}
      </Arrive>
    </Who>
  )
}

/** Syntax itself is the S; anybody else is their initial, in their own colour. */
const Picture = ({ person }: { person: Person }) => (
  <span className="sx-maker-picture">
    {person.kind === 'maker' && person.id === SYNTAX_MAKER.id ? <span className="sx-maker-s"><TheS /></span> : <InitialPicture name={person.name} colour={colourOf(person)} />}
  </span>
)

/** What they published, the newest first. A planet that was pressed leaves only its subject here. */
function Courses({ courses, title = 'Courses', most = ROWS, subject = null, onSubject, go }: { courses: readonly MadeCourse[]; title?: string; most?: number; subject?: string | null; onSubject?: (id: string | null) => void; go: Go }) {
  const [all, setAll] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const tall = useRef(0)
  // Fewer rows never pull the window together under the finger that chose them.
  useEffect(() => { if (!subject) tall.current = box.current?.offsetHeight ?? 0 })
  const found = subject ? courses.filter(course => subjectOf(course).id === subject) : courses
  const more = found.length - most
  const rows = all || more < 2 ? found : found.slice(0, most)
  const name = subject && subjectOf(found[0] ?? courses[0]!).name
  return (
    <div ref={box} className="sx-maker-list" style={subject ? { minHeight: tall.current } : undefined}>
      <div className="sx-maker-list-head">
        <h3>{name ? `Courses in ${name}` : title}</h3>
        {subject && <button type="button" className="sx-maker-more" data-testid="maker-all-subjects" onClick={() => onSubject?.(null)}>Show All</button>}
      </div>
      <ul>
        {rows.map(course => {
          const cover = coverOfMade(course)
          return (
            <li key={course.id}>
              <a
                className="sx-maker-row" href={`/course/${encodeURIComponent(course.id)}`} data-testid="maker-course"
                onClick={press(() => void openMadeCourse(course, go))}
              >
                <span className="sx-maker-row-picture"><LessonPicture lesson={{ id: course.doc?.id ?? course.id, hue: cover.hue, art: cover.art }} /></span>
                <span className="sx-maker-row-words">
                  <strong>{course.name}</strong>
                  <span>{[subjectOf(course).name, lessonsOf(course.lessons)].join(' · ')}</span>
                </span>
                <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </li>
          )
        })}
      </ul>
      {rows.length < found.length && <button type="button" className="sx-maker-more" data-testid="maker-more" onClick={() => setAll(true)}>Show {more} More</button>}
    </div>
  )
}

/** Someone who changes Syntax itself: what they made is its updates, and they stand in the place of their newest. */
function BuilderProfile({ person, go }: { person: Extract<Person, { kind: 'builder' }>; go: Go }) {
  const updates = useMemo(() => updatesBy(person.name), [person.name])
  // Syntax's own courses come inside the app, so nobody is asked.
  const { answer } = useMakerProfile(SYNTAX_MAKER.id)
  const changes = updates.reduce((sum, update) => sum + update.changes.length, 0)
  const fixes = updates.reduce((sum, update) => sum + (update.fixes?.length ?? 0), 0)
  const numbers = ([[updates.length, 'Update', 'Updates'], [changes, 'Change', 'Changes'], [fixes, 'Fix', 'Fixes']] as const).filter(([count]) => count > 0)
  return (
    <Who
      person={person}
      says="Makes Syntax"
      numbers={numbers}
      place={<Banner of={updates[0] ?? { id: person.name }} />}
      scene={
        <div className="sx-maker-scene">
          <Banner of={updates[0] ?? { id: person.name }} large titled />
          <Picture person={person} />
        </div>
      }
    >
      {updates.length > 0 ? (
        <div className="sx-maker-list">
          <div className="sx-maker-list-head"><h3>Newest Updates</h3></div>
          <ul>
            {updates.slice(0, FEW).map(update => (
              <li key={update.id}>
                <a className="sx-maker-row" href={`/whats-new?update=${update.version}`} data-testid="maker-update" onClick={press(() => go(`/whats-new?update=${update.version}`))}>
                  <span className="sx-maker-row-picture sx-maker-row-place"><Banner of={update} /></span>
                  <span className="sx-maker-row-words">
                    <strong>{update.name}</strong>
                    <span>{[shortLabelOf(update), dayName(update.date)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : <p className="sx-maker-none">Their updates are on GitHub.</p>}
      {answer?.ok && answer.value.courses.length > 0 && <Courses courses={answer.value.courses} title="Courses in Syntax" most={FEW} go={go} />}
    </Who>
  )
}
