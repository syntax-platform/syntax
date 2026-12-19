import { useMemo, useState } from 'react'
import { useSiteCourses, type SiteCourse } from '../courses'
import { installOfficialCourseById } from '../courses/installCourse'
import { logInfo, logWarn } from '../core/log'
import { addBundle, missingFrom, type Bundle } from './bundles'
import { readCommunityLessons } from './community'

export interface CommunityProps {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samples?: boolean
}

/** What Community holds, what of it is in the Library, and the ways to add and open it, for every one of its screens. */
export function useCommunity({ onNavigate, onNotice, samples }: CommunityProps) {
  const { courses } = useSiteCourses({ samples })
  // The lessons come with Syntax today, so they never load slowly; reading them can still fail.
  const [attempt, setAttempt] = useState(0)
  const { lessons, failed } = useMemo(() => {
    try {
      return { lessons: readCommunityLessons(), failed: false }
    } catch (error) {
      logWarn('community', 'community.read_failed', 'Community could not be read.', { error: String(error), attempt })
      return { lessons: [], failed: true }
    }
  }, [attempt])
  /** The lessons in the Library, with the learner's place in each. */
  const mine = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(mine.keys()), [mine])

  const couldNotAdd = (name: string, id: string) => {
    logWarn('library', 'library.community_add_failed', `Could not add ${name}.`, { id })
    onNotice?.(`${name} could not be added. This device may be full.`)
  }

  return {
    lessons,
    failed,
    tryAgain: () => setAttempt(n => n + 1),
    mine,
    inLibrary,
    addLesson(course: SiteCourse) {
      if (!installOfficialCourseById(course.id)) return couldNotAdd(course.name, course.id)
      logInfo('library', 'library.community_lesson_added', `Added "${course.name}" to the Library.`, { courseId: course.id })
      onNotice?.(`${course.name} added to your Library`)
    },
    addWhole(bundle: Bundle) {
      const adding = missingFrom(bundle, inLibrary).length
      const refused = addBundle(bundle, inLibrary)
      if (refused > 0) couldNotAdd(refused === 1 ? '1 lesson' : `${refused} lessons`, bundle.id)
      const added = adding - refused
      logInfo('library', 'library.community_bundle_added', `Added ${added} lessons from "${bundle.name}".`, { bundleId: bundle.id })
      if (added > 0) onNotice?.(`${added} ${added === 1 ? 'lesson' : 'lessons'} from ${bundle.name} added`)
    },
    start(course: SiteCourse, stepId: string) {
      logInfo('course', 'course.opened', `Opened "${course.name}" from Community.`, { courseId: course.id, source: 'community' })
      onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(stepId)}`)
    },
  }
}
