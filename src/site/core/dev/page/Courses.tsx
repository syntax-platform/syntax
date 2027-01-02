import { useEffect, useState } from 'react'
import { Play, Plus } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { CourseCover } from '../../../components/CourseCover'
import { officialCourses, siteCourseFromDoc, useSiteCourses, type SiteCourse } from '../../../courses'
import { CopyKey } from '../../../logs/LogView'
import { notify } from '../../../notice/notify'
import { ConfirmDialog } from '../../../ui/dialog'
import { Key } from '../../../ui/key'
import { pressLink } from '../../../ui/page'
import { PaneLine, Panes } from '../../../ui/panes'
import { StateBlock } from '../../../ui/state'
import { logWarn } from '../../log'
import { callAction } from '../../server'
import { useSetupChanges } from '../choicesHere'
import { devSetup } from '../devSetup'
import { freshPage } from './devDoor'
import { useDev } from './devParts'
import { Made } from './Made'

const NEW = 'put-one-in'
/** A course on the server has one for its id. */
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/
const lessons = (n: number) => `${n} ${n === 1 ? 'Lesson' : 'Lessons'}`

/** The courses that were put in this Dev, from the dev server: a state may have emptied the Library since. */
function usePutIn(): { courses: SiteCourse[]; failed: string[] } {
  const changes = useSetupChanges()
  const [putIn, setPutIn] = useState<{ courses: SiteCourse[]; failed: string[] }>({ courses: [], failed: [] })
  useEffect(() => {
    let gone = false
    const ids = Object.keys(devSetup()?.courses ?? {})
    void Promise.all(ids.map(async id => {
      try {
        const answer = await fetch(`/__syntax-dev/courses/${encodeURIComponent(id)}`)
        if (!answer.ok) throw new Error(`Dev answered ${answer.status}`)
        return siteCourseFromDoc(await answer.json() as CourseDoc)
      } catch (error) {
        logWarn('dev', 'dev.course_not_read', `The course "${id}" is in this Dev but could not be read.`, { id, reason: String(error) })
        return id
      }
    })).then(all => {
      if (!gone) setPutIn({ courses: all.filter(one => typeof one !== 'string'), failed: all.filter(one => typeof one === 'string') })
    })
    return () => { gone = true }
  }, [changes])
  return putIn
}

/** Every course this Dev can open, by where it comes from. */
export function useDevCourses() {
  const { courses: library } = useSiteCourses()
  const { courses: putIn, failed } = usePutIn()
  const isPutIn = (id: string) => putIn.some(course => course.id === id)
  const others = library.filter(({ id }) => !isPutIn(id) && !failed.includes(id))
  return {
    failed,
    groups: [
      { name: 'Put In', courses: putIn },
      { name: 'In the Library', courses: others },
      { name: "Syntax's Own, Not Added", courses: officialCourses().filter(({ id }) => !isPutIn(id) && !others.some(course => course.id === id)) },
    ].filter(group => group.courses.length > 0),
  }
}

interface FromAI { id: string; name: string; lessons: number; lastAi: string | null }
/** The courses an AI made through this Dev's own MCP. Its server has them, and what was done to make each. */
function useMadeHere(): FromAI[] {
  const [made, setMade] = useState<FromAI[]>([])
  useEffect(() => {
    let gone = false
    void callAction('list_courses', {}).then(listed => {
      if (gone) return
      if (listed.ok) setMade(listed.value.courses.filter(({ lastAi }) => lastAi !== null))
      else if (listed.why === 'failed') logWarn('dev', 'dev.made_here_not_read', 'The courses an AI made in this Dev could not be listed.', { reason: listed.say })
    })
    return () => { gone = true }
  }, [])
  return made
}

function Cover({ course }: { course: SiteCourse }) {
  return (
    <span className="dv-cover" aria-hidden="true">
      <CourseCover showProgressLine={false} course={{ id: course.id, name: course.name, completedLessons: 0, totalLessons: course.lessons.length, hasOpenedLesson: false, hue: course.cover.hue, art: course.cover.art }} />
    </span>
  )
}

export default function Courses({ id, made }: { id: string | null; made: boolean }) {
  const { wide, go } = useDev()
  const { groups, failed } = useDevCourses()
  const madeHere = useMadeHere()
  const all = groups.flatMap(group => group.courses)
  const shown = id ?? (wide ? all[0]?.id ?? NEW : null)
  const course = all.find(item => item.id === shown)
  const isOnServer = !course && shown !== null && UUID.test(shown)
  const open = (to: string) => go(`/dev/courses/${encodeURIComponent(to)}`, { replace: wide })
  return (
    <Panes
      name="Courses"
      open={shown}
      list={
        <>
          <PaneLine current={wide && shown === NEW} onOpen={() => open(NEW)} testId="dev-course-new" icon={<span className="dv-plus"><Plus size={20} strokeWidth={2.2} aria-hidden="true" /></span>} title="Put One In" />
          {failed.length > 0 && <p className="dv-list-note" data-bad="">Could not read {failed.join(', ')}. Logs says why.</p>}
          {groups.map(({ name, courses }) => (
            <section key={name} aria-label={name}>
              <h2 className="dv-list-name">{name}</h2>
              {courses.map(item => (
                <PaneLine key={item.id} current={wide && shown === item.id} onOpen={() => open(item.id)} testId={`dev-course-${item.id}`} icon={<Cover course={item} />} title={item.name} meta={lessons(item.lessons.length)} />
              ))}
            </section>
          ))}
          {madeHere.length > 0 && (
            <section aria-label="Made by an AI Here">
              <h2 className="dv-list-name">Made by an AI Here</h2>
              {madeHere.map(item => (
                <PaneLine key={item.id} current={wide && shown === item.id} onOpen={() => open(item.id)} testId={`dev-made-${item.id}`} title={item.name} meta={`${lessons(item.lessons)}, ${item.lastAi}`} />
              ))}
            </section>
          )}
        </>
      }
    >
      {shown === NEW ? <PutOneIn /> : course && made ? <Made id={course.id} doc={course.doc} /> : isOnServer ? <Made id={shown!} doc={null} /> : course ? <One course={course} putIn={Object.hasOwn(devSetup()?.courses ?? {}, course.id)} /> : shown && (
        <StateBlock art="search" title="This Course Is Not Here" description="It was taken out, or never put in." primaryAction={{ label: 'All Courses', onClick: () => go('/dev/courses', { replace: true }) }} />
      )}
    </Panes>
  )
}

function One({ course, putIn }: { course: SiteCourse; putIn: boolean }) {
  const { go } = useDev()
  const [asking, setAsking] = useState(false)
  const home = `/course/${encodeURIComponent(course.id)}`
  const takeOut = async () => {
    setAsking(false)
    try {
      const answer = await fetch(`/__syntax-dev/courses/${encodeURIComponent(course.id)}`, { method: 'DELETE' })
      if (!answer.ok) throw new Error(`Dev answered ${answer.status}`)
      go('/dev/courses', { replace: true })
      notify(`${course.name} is out of this Dev`, { tone: 'success', source: 'dev' })
    } catch (error) {
      logWarn('dev', 'dev.course_not_taken_out', `The course "${course.id}" could not be taken out of Dev.`, { reason: String(error) })
      notify('Dev could not take it out. Look at the window it was started in.', { tone: 'error', source: 'dev' })
    }
  }
  return (
    <article className="dv-course" data-testid="dev-course-open">
      <header>
        <Cover course={course} />
        <div>
          <h2>{course.name}</h2>
          <p className="dv-quiet">{[course.subject, course.level, lessons(course.lessons.length)].filter(Boolean).join(' · ')}</p>
        </div>
      </header>
      <div className="dv-doings">
        <Key size="small" width="words" href={home} data-testid="dev-course-go" onClick={event => pressLink(event, () => freshPage.open(home))}>Open Course</Key>
        <CopyKey words={() => window.location.origin + home} label="Copy Link" testId="dev-course-copy" />
        <Key size="small" width="words" tone="quiet" data-testid="dev-course-made" onClick={() => go(`/dev/courses/${encodeURIComponent(course.id)}/made`)}>How It Was Made</Key>
        {putIn && <Key size="small" width="words" tone="quiet" data-testid="dev-course-remove" onClick={() => setAsking(true)}>Take Out</Key>}
      </div>
      <ol className="dv-lessons">
        {course.lessons.map((lesson, i) => {
          const at = `${home}/lesson/${encodeURIComponent(lesson.id)}`
          const pages = lesson.pages?.length ?? 0
          return (
            <li key={lesson.id}>
              <a href={at} data-testid={`dev-lesson-${lesson.id}`} onClick={event => pressLink(event, () => freshPage.open(at))}>
                <span>{i + 1}</span>
                <b>{lesson.name}</b>
                <small>{pages} {pages === 1 ? 'page' : 'pages'}</small>
                <Play size={15} fill="currentColor" strokeWidth={0} aria-hidden="true" />
              </a>
            </li>
          )
        })}
      </ol>
      {course.lessons.length === 0 && <p className="dv-quiet">No lessons yet.</p>}
      <ConfirmDialog open={asking} title={`Take Out ${course.name}?`} body="It leaves this Dev and its Library. The file it came from stays." confirmLabel="Take Out" cancelLabel="Keep It" onConfirm={() => void takeOut()} onCancel={() => setAsking(false)} testId="dev-course-removing" />
    </article>
  )
}

const FOR_AN_AI = `Make a Syntax course and put it in this Dev.

1. Read .claude/skills/lesson-types/SKILL.md. "node packages/course/dist/cli.js types" lists the ways to answer, and "types <type>" shows one with an example.
2. Write the course in one file that ends in .syntax, outside the repository.
3. Run: npm run dev:course <file>. It checks the course, says what to fix and where, and prints a link to every lesson.
4. Fix, run it again, and open each lesson to look at it.

The course is about: `

const COMMANDS = [
  ['Put it in, or again after a change', 'npm run dev:course my.syntax'],
  ['See what is in, with links', 'npm run dev:course'],
  ['Take one out', 'npm run dev:course remove my-course'],
] as const

function PutOneIn() {
  return (
    <article className="dv-course" data-testid="dev-course-how">
      <h2>Put One In</h2>
      <p>Give this to your AI and say what the course is about. When it is done, the course is in the list here.</p>
      <CopyKey words={() => FOR_AN_AI} label="Copy for Your AI" tone="ink" testId="dev-course-ask" />
      <h3>By Hand</h3>
      {COMMANDS.map(([what, command]) => (
        <div key={command} className="dv-command">
          <span>{what}</span>
          <code>{command}</code>
          <CopyKey words={() => command} label="Copy" testId="dev-course-command" />
        </div>
      ))}
    </article>
  )
}
