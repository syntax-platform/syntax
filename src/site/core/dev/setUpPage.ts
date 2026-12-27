// What a page of `npm run dev` does before it draws anything (main.tsx waits for it, in Dev only): it takes on what was
// chosen for this checkout, brings in the courses that were put in it, and makes the lesson its address names ready to
// play. So an AI that wrote a course or changed a setting opens one address and sees it, in any browser.
import { LessonEngine, type CourseDoc } from '@syntax-platform/course'
import { getSiteCourses, recordCourseProgressOpened, saveCourse, writeLessonDraftInState } from '../../courses'
import { installOfficialCourseById } from '../../courses/installCourse'
import { syntaxCourse } from '../../courses/realCourses'
import { removeCourse } from '../../courses/saved'
import { siteLessonTypes } from '../../course/lessonTypes'
import { loadSitePrefs, saveSitePrefs, writeSoundPreference, type SitePrefs } from '../../settings/settingsModel'
import { markWelcomeDone } from '../../welcome/welcomeDone'
import { skipIntroOnNextLoad, writeIntroOnOpen } from '../../welcome/welcomeIntro'
import { hasPart } from '../channel'
import { isLab, isPart, startOf, type ChoiceId, type Chosen, type SettingId } from '../choices'
import { setLabEnabled } from '../labs'
import { logInfo, logWarn } from '../log'
import { readJson, writeText } from '../storage/device'
import { storedKeysOf } from '../storage/saved'
import { markCloudSyncDirty } from '../sync/syncState'
import { writeColorModePreference, type ColorModePreference } from '../theme/colorMode'
import { inDevHome } from './devHome'
import { TAKEN_CHOICES_KEY, TAKEN_COURSES_KEY } from './devHomeKeys'
import { devSetup } from './devSetup'

const inPrefs = (id: keyof SitePrefs) => (to: unknown) => saveSitePrefs({ ...loadSitePrefs(), [id]: to })

/** Each setting, saved the way its own screen saves it. */
const SAVE: Record<SettingId, (to: unknown) => boolean> = {
  theme: to => writeColorModePreference(to as ColorModePreference),
  sounds: to => writeSoundPreference(to === true),
  introOnOpen: to => writeIntroOnOpen(to === true),
  questionSide: inPrefs('questionSide'),
  drawMode: inPrefs('drawMode'),
  showPlan: inPrefs('showPlan'),
  showHints: inPrefs('showHints'),
  logoClickTarget: inPrefs('logoClickTarget'),
}

const savedSettings = () => JSON.stringify(storedKeysOf('settings').map(key => [key, localStorage.getItem(key)]))

/**
 * Takes on each choice that changed since this browser last did, so what a person then changes on the page stays theirs.
 * Says whether anything here is different now.
 */
function takeChoices(chosen: Chosen): boolean {
  const taken = (readJson(TAKEN_CHOICES_KEY) ?? {}) as Chosen
  const changed = ([...new Set([...Object.keys(taken), ...Object.keys(chosen)])] as ChoiceId[]).filter(id => taken[id] !== chosen[id])
  if (!changed.length || !writeText(TAKEN_CHOICES_KEY, JSON.stringify(chosen))) return false
  const before = savedSettings()
  for (const id of changed) {
    const to = chosen[id] ?? startOf(id)
    if (isLab(id)) setLabEnabled(id, to === true)
    else if (!isPart(id)) SAVE[id]?.(to)
  }
  if (savedSettings() === before) return false
  markCloudSyncDirty()
  return true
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
  markWelcomeDone()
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
  if (!setup || !inDevHome()) return
  if (takeChoices(setup.chosen)) {
    logInfo('dev', 'dev.choices_taken', 'This page starts again with what was chosen for this checkout.', { ...setup.chosen })
    window.location.reload()
    return new Promise(() => {})
  }
  await takeCourses(setup.courses)
  await readyLesson(setup.courses)
}
