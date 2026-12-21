import { useMemo } from 'react'
import { countOf } from '../site/community/community'
import { useCommunityCourses, type CommunityHost } from '../site/community/communityHost'
import { communityPaths } from '../site/community/communityPath'
import { APP_TAB, APP_URL, getPath, openSite } from '../site/core/addresses'
import { logInfo } from '../site/core/log'
import { notify } from '../site/notice/notify'

/** On the website Community's addresses start at the top: `#/courses`, `#/course/<id>`. */
export const WEBSITE_COMMUNITY = communityPaths('')

const NONE = new Map()

/**
 * Community on its own website. It cannot see anyone's Library, so it never says what is added. Its main key hands
 * the course to Syntax, in Syntax's own tab, and Syntax adds it there with its arrival screen (GetPage).
 */
export function useWebsiteHost(go: (path: string) => void): CommunityHost {
  const read = useCommunityCourses()
  const handOver = (kind: 'course' | 'bundle', id: string, name: string) => {
    logInfo('community', 'community.handed_to_syntax', `Sent "${name}" to Syntax to add.`, { kind, id })
    openSite(new URL(getPath(kind, id).slice(1), APP_URL).href, APP_TAB)
    notify(`Opening Syntax to add ${name}`, { source: 'community-site', tone: 'success' })
  }
  const fixed = useMemo(
    () => ({
      mine: NONE,
      inLibrary: new Set<string>(),
      paths: WEBSITE_COMMUNITY,
      notice: (message: string) => notify(message, { source: 'community-site' }),
    }),
    [],
  )
  return {
    ...read,
    ...fixed,
    go,
    addCourse: { label: 'Add to Syntax', run: course => handOver('course', course.id, course.name) },
    addBundle: { label: (_missing, total) => `Add ${countOf(total, 'Course')} to Syntax`, run: bundle => handOver('bundle', bundle.id, bundle.name) },
  }
}
