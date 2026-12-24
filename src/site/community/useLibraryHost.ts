import { useMemo } from 'react'
import { useSiteCourses, type SiteCourse } from '../courses'
import { addCourseToLibrary, installOfficialCourseById } from '../courses/installCourse'
import { logInfo, logWarn } from '../core/log'
import { addBundle, missingFrom } from './bundles'
import { countOf } from './community'
import { useCommunityCourses, type CommunityHost } from './communityHost'

const NONE: ReadonlyMap<string, SiteCourse> = new Map()

/**
 * With an account it says what is added, and adds and opens courses by itself. Signed out it never does: adding leads to
 * the address that adds (GetPage), which asks for an account first and then goes on.
 */
export function useLibraryHost({ signedIn, onNavigate, onNotice }: {
  signedIn: boolean
  onNavigate: (path: string) => void
  onNotice?: (message: string) => void
}): CommunityHost {
  const { courses, state } = useSiteCourses()
  const mine = useMemo(() => (signedIn ? new Map(courses.map(course => [course.id, course])) : NONE), [courses, signedIn])
  const inLibrary = useMemo(() => new Set(mine.keys()), [mine])
  const read = useCommunityCourses()
  const waiting = state === 'coming'
  // One value for as long as nothing in it changes, or every card on Community would be drawn again at each move.
  return useMemo<CommunityHost>(() => {
    const notice = (message: string) => onNotice?.(message)
    const couldNotAdd = (name: string, id: string) => {
      logWarn('library', 'library.community_add_failed', `Could not add ${name}.`, { id })
      notice(`${name} could not be added. This device may be full.`)
    }
    if (!signedIn) {
      const get = (kind: 'course' | 'bundle', id: string) => onNavigate(`/get/${kind}/${encodeURIComponent(id)}`)
      return {
        ...read,
        mine,
        inLibrary,
        go: onNavigate,
        notice,
        addCourse: { label: 'Add to Library', run: course => get('course', course.id) },
        addBundle: { label: (_missing, total) => `Add ${countOf(total, 'Course')}`, run: bundle => get('bundle', bundle.id) },
      }
    }

    return {
      ...read,
      waiting,
      mine,
      inLibrary,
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
  }, [read, waiting, mine, inLibrary, signedIn, onNavigate, onNotice])
}
