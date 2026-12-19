import { useMemo } from 'react'
import { useSiteCourses } from '../courses'
import { installOfficialCourseById } from '../courses/installCourse'
import { logInfo, logWarn } from '../core/log'
import { addBundle, missingFrom } from './bundles'
import { countOf } from './community'
import { useCommunityLessons, type CommunityHost } from './communityHost'
import { SETTINGS_COMMUNITY } from './communityPath'

/** Community inside Syntax, where the Library is: it says what is added, and adds and opens lessons by itself. */
export function useLibraryHost({ onNavigate, onNotice, samples }: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
  samples?: boolean
}): CommunityHost {
  const { courses } = useSiteCourses({ samples })
  const mine = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(mine.keys()), [mine])
  const notice = (message: string) => onNotice?.(message)
  const couldNotAdd = (name: string, id: string) => {
    logWarn('library', 'library.community_add_failed', `Could not add ${name}.`, { id })
    notice(`${name} could not be added. This device may be full.`)
  }

  return {
    ...useCommunityLessons(),
    mine,
    inLibrary,
    paths: SETTINGS_COMMUNITY,
    go: onNavigate,
    notice,
    addLesson: {
      label: 'Add to Library',
      run(course) {
        if (!installOfficialCourseById(course.id)) return couldNotAdd(course.name, course.id)
        logInfo('library', 'library.community_lesson_added', `Added "${course.name}" to the Library.`, { courseId: course.id })
        notice(`${course.name} added to your Library`)
      },
    },
    addBundle: {
      label: (missing, total) => (missing === total ? `Add ${countOf(total, 'Lesson')}` : `Add ${missing} More`),
      run(bundle) {
        const adding = missingFrom(bundle, inLibrary).length
        const refused = addBundle(bundle, inLibrary)
        if (refused > 0) couldNotAdd(countOf(refused, 'Lesson'), bundle.id)
        const added = adding - refused
        logInfo('library', 'library.community_bundle_added', `Added ${added} lessons from "${bundle.name}".`, { bundleId: bundle.id })
        if (added > 0) notice(`${added} ${added === 1 ? 'lesson' : 'lessons'} from ${bundle.name} added`)
      },
    },
    start(course, stepId) {
      logInfo('course', 'course.opened', `Opened "${course.name}" from Community.`, { courseId: course.id, source: 'community' })
      onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(stepId)}`)
    },
    seeBundle: bundle => onNavigate(`/library?bundle=${encodeURIComponent(bundle.id)}`),
  }
}
