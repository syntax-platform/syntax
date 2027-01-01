// What a page of `npm run dev` does before it draws anything (main.tsx waits for it, in Dev only): it takes on what was
// chosen for this checkout, brings in the courses that were put in it, and makes the lesson its address names ready to
// play. So an AI that wrote a course or changed a setting opens one address and sees it, in any browser.
import { LessonEngine, type CourseDoc } from '@syntax-platform/course'
import { getSiteCourses, recordCourseProgressOpened, saveCourse, writeLessonDraftInState } from '../../courses'
import { installOfficialCourseById } from '../../courses/installCourse'
import { syntaxCourse } from '../../courses/realCourses'
import { removeCourse } from '../../courses/saved'
import { siteLessonTypes } from '../../course/lessonTypes'
import { skipIntroOnNextLoad } from '../../welcome/welcomeIntro'
import { hasPart } from '../channel'
import { logInfo, logWarn } from '../log'
import { readJson, writeText } from '../storage/device'
import { forgetStill } from '../refresh'
import { onSetupTold, takeChoices, tellChanged } from './choicesHere'
import { inDevHome } from './devHome'
import { TAKEN_COURSES_KEY } from './devHomeKeys'
import { devSetup } from './devSetup'
import { devPlace } from './page/devPlace'

/** The page starts a second time, and the S that is on screen stays there through it (index.html). */
function startAgain(): void {
  forgetStill()
  try {
    sessionStorage.setItem('syntax.boot.again.v1', '1')
  } catch {
    // Then the S comes in again.
  }
  window.location.reload()
}

async function bringCourse(id: string): Promise<boolean> {
  try {
    const answer = await fetch(`/__syntax-dev/courses/${encodeURIComponent(id)}`)
    if (!answer.ok) throw new Error(`Dev answered ${answer.status}`)
    const doc = await answer.json() as CourseDoc
    const saved = saveCourse({ id, name: doc.name, doc, source: 'checkout', origin: 'madeWithAi' })
    if (!saved.ok) throw new Error(saved.error)
    return true
  } catch (error) {
    logWarn('dev', 'dev.course_not_brought', `The course "${id}" was put in Dev but could not be opened here.`, { id, reason: String(error) })
    return false
  }
}

/** Each course put in this Dev joins the Library once, and again when it changes. One taken out of Dev leaves it. */
async function takeCourses(given: Readonly<Record<string, string>>): Promise<void> {
  const taken = (readJson(TAKEN_COURSES_KEY) ?? {}) as Record<string, string>
  const now: Record<string, string> = {}
  for (const [id, mark] of Object.entries(given)) if (taken[id] === mark || (await bringCourse(id))) now[id] = mark
  for (const id of Object.keys(taken)) if (!Object.hasOwn(given, id)) removeCourse(id)
  if (JSON.stringify(now) !== JSON.stringify(taken)) writeText(TAKEN_COURSES_KEY, JSON.stringify(now))
}

/** `/course/<course>/lesson/<lesson>` opens and plays, whatever is in the Library, and `?page=3` starts it on that page. */
async function readyLesson(given: Readonly<Record<string, string>>): Promise<void> {
  const [, courseId, lessonId] = window.location.pathname.match(/^\/course\/([^/]+)(?:\/lesson\/([^/]+))?\/?$/)?.map(decodeURIComponent) ?? []
  if (!courseId) return
  skipIntroOnNextLoad()
  // A state starts an account with nothing in it, so a course put in Dev may have to come in again.
  const here = () => getSiteCourses().courses.find(course => course.id === courseId)
  if (!here() && Object.hasOwn(given, courseId)) await bringCourse(courseId)
  if (!lessonId || hasPart('lessonLinksAsk')) return
  if (!here() && syntaxCourse(courseId)) installOfficialCourseById(courseId)
  const pages = here()?.lessons.find(lesson => lesson.id === lessonId)?.pages
  if (!pages) return
  recordCourseProgressOpened(courseId, lessonId)
  const page = Number(new URLSearchParams(window.location.search).get('page'))
  if (!Number.isInteger(page) || page < 1 || page > pages.length) return
  // The pages before it are put off, so they come round after the last one.
  const save = new LessonEngine(pages, siteLessonTypes).save()
  for (const { id } of pages.slice(0, page - 1)) {
    const visit = save.visits[id]
    if (visit?.phase === 'read') visit.phase = 'passed'
    else if (visit) visit.repeat = 1
  }
  writeLessonDraftInState(courseId, lessonId, save)
}

export async function setUpPage(): Promise<void> {
  const setup = devSetup()
  // A packed copy of Dev has no checkout behind it. Its links open a lesson all the same.
  if (!setup) return inDevHome() ? readyLesson({}) : undefined
  onSetupTold(async told => {
    if (!devPlace(window.location.pathname)) return window.location.reload()
    window.syntaxDevSetup = told
    if (inDevHome()) {
      takeChoices(told.chosen)
      await takeCourses(told.courses)
    }
    tellChanged()
  })
  if (!inDevHome()) return
  if (takeChoices(setup.chosen)) {
    logInfo('dev', 'dev.choices_taken', 'This page starts again with what was chosen for this checkout.', { ...setup.chosen })
    startAgain()
    return new Promise(() => {})
  }
  await takeCourses(setup.courses)
  await readyLesson(setup.courses)
}
