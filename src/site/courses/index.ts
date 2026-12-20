import { useCallback, useEffect, useMemo, useState } from 'react'
import { HOME_RECENCY_EVENT, LESSON_ACTIVITY_EVENT, type LessonFinishRecord } from './activityStore'
import {
  SITE_COURSES_EVENT,
  readAllCourseProgress,
  readInstalledExtensions,
  readInstalledOrder,
  readLeftLibrary,
} from './deviceStore'
import {
  FIXED_PREVIEW_TODAY,
  buildSampleActivityRecords,
  getSampleAvailableCourses,
  getSampleCourses,
  getSampleLibraryCourses,
} from './samples'
import type { SiteCourse, SiteCourseSourceSnapshot, SiteExtensionRecord } from './types'
import { DEMO_CHANGED_EVENT, isDemoActive } from '../account/accountState'
import { isDevEmptyCoursesActive } from '../core/dev/devStateFlags'
import { docFromLegacy, siteCourseFromDoc } from './fromDoc'
import { SYNTAX_MAKER } from './maker'
import { realCourses, syntaxCourse } from './realCourses'
import { libraryWaiting } from './libraryGate'
import { subscribeAccount } from '../account'

export * from './types'
export * from './maker'
export * from './activityStore'
export * from './deviceStore'
export * from './stats'
export * from './finishedLessons'
export { coverOfDoc, docFromLegacy, lessonsOfDoc, siteCourseFromDoc } from './fromDoc'
export {
  FIXED_PREVIEW_TODAY,
  buildSampleActivityRecords,
  buildSampleSiteCourses,
  getSampleAvailableCourses,
  getSampleCourses,
  getSampleLibraryCourses,
} from './samples'

let samplesFlagOverrideForTest: boolean | null = null

export function setSamplesEnabledForTest(value: boolean | null): void {
  samplesFlagOverrideForTest = value
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SITE_COURSES_EVENT))
  }
}

/**
 * Sample courses appear only in the demo account (account/accountState.ts),
 * which only the Dev site offers. Signed out and signed in, every page shows
 * this device's own saved courses and progress. A unit test may override.
 */
export function areSamplesEnabled(override?: boolean): boolean {
  if (override !== undefined) return override
  if (samplesFlagOverrideForTest !== null) return samplesFlagOverrideForTest
  if (isDevEmptyCoursesActive()) return false
  return isDemoActive()
}

function currentProgress(
  lessons: readonly { id: string }[],
  ids: readonly string[],
  finished: number | null | undefined,
  opened: number | null,
) {
  const current = new Set(lessons.map(lesson => lesson.id))
  const completedLessonIds = ids.filter(id => current.has(id))
  const complete = current.size > 0 && completedLessonIds.length === current.size
  return { completedLessonIds, finishedAt: complete ? finished ?? opened : null }
}

function extensionToSiteCourse(record: SiteExtensionRecord, progressMap: ReturnType<typeof readAllCourseProgress>): SiteCourse {
  // Syntax's own courses always read the current file, however they were added, so a fix reaches
  // people who added it earlier. Courses saved before documents were stored get one made from their names and lessons.
  const file = syntaxCourse(record.id)
  const doc = file ?? record.doc ?? docFromLegacy(record)
  const saved = progressMap[record.id]
  const lastOpenedAt = saved?.lastOpenedAt ?? null
  return siteCourseFromDoc(doc, {
    maker: file ? SYNTAX_MAKER : record.maker,
    ...(file ? {} : { author: record.author, quietLine: record.quietLine }),
    progress: {
      ...currentProgress(doc.lessons, saved?.completedLessonIds ?? [], saved?.finishedAt, lastOpenedAt),
      lastOpenedLessonId: saved?.lastOpenedLessonId ?? null,
      lastOpenedAt,
    },
    addedAt: record.installedAt,
    enabled: record.enabled,
    isSample: record.isSample || Boolean(file),
  })
}

function mergeSampleCourseWithDeviceState(sample: SiteCourse, progressMap: ReturnType<typeof readAllCourseProgress>): SiteCourse {
  const saved = progressMap[sample.id]
  if (!saved) return sample

  const completedLessonIds = Array.from(
    new Set([...sample.progress.completedLessonIds, ...saved.completedLessonIds]),
  )
  const lastOpenedAt = Math.max(sample.progress.lastOpenedAt ?? 0, saved.lastOpenedAt ?? 0) || null
  const lastOpenedLessonId = saved.lastOpenedLessonId ?? sample.progress.lastOpenedLessonId
  return {
    ...sample,
    progress: {
      ...currentProgress(sample.lessons, completedLessonIds, saved.finishedAt ?? sample.progress.finishedAt, lastOpenedAt),
      lastOpenedLessonId,
      lastOpenedAt,
    },
  }
}

/** Syntax's own courses, from the course files, as nobody has started them. */
export function officialCourses(): SiteCourse[] {
  return [...realCourses().values()].map(doc => siteCourseFromDoc(doc, { isSample: true, maker: SYNTAX_MAKER }))
}

/**
 * Single course source function called by every screen in the new site.
 * Outside the demo it returns only courses and extensions saved on this
 * device, with Syntax's own courses waiting in `available` to be added.
 */
export function getSiteCourses(options?: { samples?: boolean }): SiteCourseSourceSnapshot {
  const samplesEnabled = areSamplesEnabled(options?.samples)
  const extensions = readInstalledExtensions()
  // Until the account says what is in its Library, nothing from this device's copy shows.
  if (!samplesEnabled && libraryWaiting()) return { courses: [], available: [], allKnown: [], extensions: [], samplesEnabled, waiting: true }
  const progressMap = readAllCourseProgress()

  const leftLibrary = readLeftLibrary()
  const installedCourses: SiteCourse[] = extensions
    .filter(record => record.kind === 'course')
    .map(record => extensionToSiteCourse(record, progressMap))

  // A sample added again is stored on the device, which would hide the sample's
  // own progress. Keep that progress and any newer progress on top of it.
  const sampleById = samplesEnabled
    ? new Map(getSampleCourses().map(sample => [sample.id, sample]))
    : null

  const coursesById = new Map<string, SiteCourse>()
  for (const course of installedCourses) {
    if (leftLibrary.has(course.id)) continue
    const sample = course.isSample ? sampleById?.get(course.id) : undefined
    coursesById.set(
      course.id,
      sample
        ? mergeSampleCourseWithDeviceState(sample, progressMap)
        : course,
    )
  }

  if (samplesEnabled) {
    for (const sample of getSampleLibraryCourses()) {
      if (leftLibrary.has(sample.id) || coursesById.has(sample.id)) continue
      coursesById.set(
        sample.id,
        mergeSampleCourseWithDeviceState(sample, progressMap),
      )
    }
  }

  const rawCourses = Array.from(coursesById.values())
  const customOrder = readInstalledOrder()
  const orderRank = new Map(customOrder.map((id, idx) => [id, idx]))
  const courses =
    customOrder.length === 0
      ? rawCourses
      : [...rawCourses].sort((a, b) => {
          const ra = orderRank.get(a.id)
          const rb = orderRank.get(b.id)
          if (ra !== undefined && rb !== undefined) return ra - rb
          if (ra !== undefined) return -1
          if (rb !== undefined) return 1
          return 0
        })

  const available: SiteCourse[] = []
  if (samplesEnabled) {
    const pushAvailable = (sample: SiteCourse) => {
      if (coursesById.has(sample.id)) return
      available.push(mergeSampleCourseWithDeviceState(sample, progressMap))
    }
    for (const sample of getSampleAvailableCourses()) pushAvailable(sample)
    for (const sample of getSampleLibraryCourses()) {
      if (leftLibrary.has(sample.id)) pushAvailable(sample)
    }
  }

  // Outside the demo, Syntax's own courses are there for everyone to find and add.
  if (!samplesEnabled) {
    for (const official of officialCourses()) {
      if (coursesById.has(official.id)) continue
      available.push(mergeSampleCourseWithDeviceState(official, progressMap))
    }
  }

  const allKnownMap = new Map<string, SiteCourse>()
  for (const c of courses) allKnownMap.set(c.id, c)
  for (const c of available) {
    if (!allKnownMap.has(c.id)) allKnownMap.set(c.id, c)
  }
  if (samplesEnabled) {
    for (const s of getSampleCourses()) {
      if (!allKnownMap.has(s.id)) allKnownMap.set(s.id, s)
    }
  }

  return {
    courses,
    available,
    allKnown: Array.from(allKnownMap.values()),
    extensions,
    samplesEnabled,
    waiting: false,
  }
}

export function getNextLessonForCourse(course: SiteCourse): {
  lessonId: string
  lessonTitle: string
  lessonNumber: number
} {
  const completed = new Set(course.progress.completedLessonIds)
  for (let i = 0; i < course.lessons.length; i += 1) {
    const lesson = course.lessons[i]!
    if (!completed.has(lesson.id)) {
      return {
        lessonId: lesson.id,
        lessonTitle: lesson.name,
        lessonNumber: i + 1,
      }
    }
  }
  const first = course.lessons[0]
  return {
    lessonId: first?.id ?? 'lesson-1',
    lessonTitle: first?.name ?? course.name,
    lessonNumber: 1,
  }
}

export function getDefaultSampleActivityRecords(
  options?: { samples?: boolean; todayKey?: string },
): LessonFinishRecord[] {
  if (!areSamplesEnabled(options?.samples)) return []
  return buildSampleActivityRecords(options?.todayKey ?? FIXED_PREVIEW_TODAY)
}

export function useSiteCourses(options?: {
  samples?: boolean
}): SiteCourseSourceSnapshot & { refresh: () => void } {
  const [revision, setRevision] = useState(0)

  const refresh = useCallback(() => {
    setRevision(r => r + 1)
  }, [])

  useEffect(() => {
    const events = [SITE_COURSES_EVENT, LESSON_ACTIVITY_EVENT, HOME_RECENCY_EVENT, DEMO_CHANGED_EVENT, 'storage', 'online', 'offline']
    for (const evt of events) {
      window.addEventListener(evt, refresh)
    }
    // Signing in or out, or sign-in failing to load, changes whether the Library waits.
    const offAccount = subscribeAccount(refresh)
    return () => {
      offAccount()
      for (const evt of events) {
        window.removeEventListener(evt, refresh)
      }
    }
  }, [refresh])

  const snapshot = useMemo(() => {
    void revision
    return getSiteCourses({ samples: options?.samples })
  }, [options?.samples, revision])

  return { ...snapshot, refresh }
}
