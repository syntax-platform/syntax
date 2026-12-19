import { useMemo } from 'react'
import { countOf } from '../site/community/community'
import { useCommunityLessons, type CommunityHost } from '../site/community/communityHost'
import { communityPaths } from '../site/community/communityPath'
import { APP_TAB, APP_URL, getPath, openSite } from '../site/core/addresses'
import { logInfo } from '../site/core/log'
import { notify } from '../site/notice/notify'

/** On the website Community's addresses start at the top: `#/lessons`, `#/lesson/<id>`. */
export const WEBSITE_COMMUNITY = communityPaths('')

const NONE = new Map()

/**
 * Community on its own website. It cannot see anyone's Library, so it never says what is added. Its main key hands
 * the lesson to Syntax, in Syntax's own tab, and Syntax adds it there with its arrival screen (GetPage).
 */
export function useWebsiteHost(go: (path: string) => void): CommunityHost {
  const read = useCommunityLessons()
  const handOver = (kind: 'lesson' | 'bundle', id: string, name: string) => {
    logInfo('community', 'community.handed_to_syntax', `Sent "${name}" to Syntax to add.`, { kind, id })
    openSite(`${APP_URL}#${getPath(kind, id)}`, APP_TAB)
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
    addLesson: { label: 'Add to Syntax', run: course => handOver('lesson', course.id, course.name) },
    addBundle: { label: (_missing, total) => `Add ${countOf(total, 'Lesson')} to Syntax`, run: bundle => handOver('bundle', bundle.id, bundle.name) },
  }
}
