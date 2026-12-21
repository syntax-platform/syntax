import { useMemo } from 'react'
import { useSiteCourses } from '../courses'
import { addCourseToLibrary, installOfficialCourseById } from '../courses/installCourse'
import { logInfo, logWarn } from '../core/log'
import { addBundle, missingFrom } from './bundles'
import { countOf } from './community'
import { useCommunityCourses, type CommunityHost } from './communityHost'
import { SETTINGS_COMMUNITY } from './communityPath'

/** Community inside Syntax, where the Library is: it says what is added, and adds and opens courses by itself. */
export function useLibraryHost({ onNavigate, onNotice }: {
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}): CommunityHost {
  const { courses, waiting } = useSiteCourses()
  const mine = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses])
  const inLibrary = useMemo(() => new Set(mine.keys()), [mine])
  const notice = (message: string) => onNotice?.(message)
  const couldNotAdd = (name: string, id: string) => {
    logWarn('library', 'library.community_add_failed', `Could not add ${name}.`, { id })
    notice(`${name} could not be added. This device may be full.`)
  }

  return {
    ...useCommunityCourses(),
    waiting,
    mine,
    inLibrary,
    paths: SETTINGS_COMMUNITY,
    go: onNavigate,
    notice,
    addCourse: {
      label: 'Add to Library',
      run(course) {
        const installed = installOfficialCourseById(course.id) || addCourseToLibrary(course).ok
        if (!installed) return couldNotAdd(course.name, course.id)
        logInfo('library', 'library.community_course_added', `Added "${course.name}" to the Library.`, { courseId: course.id })
        notice(`${course.name} added to your Library`)
      },
    },
    addBundle: {
      label: (missing, total) => (missing === total ? `Add ${countOf(total, 'Course')}` : `Add ${missing} More`),
      run(bundle) {
        const adding = missingFrom(bundle, inLibrary).length
        const refused = addBundle(bundle, inLibrary)
        if (refused > 0) couldNotAdd(countOf(refused, 'Course'), bundle.id)
        const added = adding - refused
        logInfo('library', 'library.community_bundle_added', `Added ${added} courses from "${bundle.name}".`, { bundleId: bundle.id })
        if (added > 0) notice(`${countOf(added, 'Course')} From ${bundle.name} Added`)
      },
    },
    start(course, stepId) {
      logInfo('course', 'course.opened', `Opened "${course.name}" from Community.`, { courseId: course.id, source: 'community' })
      onNavigate(`/course/${encodeURIComponent(course.id)}/lesson/${encodeURIComponent(stepId)}`)
    },
    seeBundle: bundle => onNavigate(`/library?bundle=${encodeURIComponent(bundle.id)}`),
  }
}
