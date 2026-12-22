// What follows a change of page: the course that was opened is noted, the move is logged and the window gets its title.
import { useEffect, useRef } from 'react'
import { getChannelLabel, type SyntaxChannel } from '../core/channel'
import { logInfo, setLogRoute } from '../core/log'
import { lessonToFinishFirst } from '../course/courseReading'
import { recordCourseProgressOpened, type SiteCourse } from '../courses'
import type { LibraryCourse } from '../library/libraryModel'
import type { parseSiteRoute } from './routeState'

type ParsedSiteRoute = ReturnType<typeof parseSiteRoute>

export interface UseRouteEffectsOptions {
  route: ParsedSiteRoute
  channel: SyntaxChannel
  installedCourses: readonly LibraryCourse[]
  matchedRouteCourse: SiteCourse | null
}

export function useRouteEffects({
  route,
  channel,
  installedCourses,
  matchedRouteCourse,
}: UseRouteEffectsOptions): void {
  const installedCoursesRef = useRef(installedCourses)
  installedCoursesRef.current = installedCourses
  const lastRecordedRouteRef = useRef<string | null>(null)

  useEffect(() => {
    setLogRoute(route.cleanPath)
    if (lastRecordedRouteRef.current === route.cleanPath) return
    lastRecordedRouteRef.current = route.cleanPath
    if ((route.area === 'course' || route.area === 'lesson') && route.courseId) {
      const matchedCourse = installedCoursesRef.current.find(c => c.id === route.courseId)
      if (matchedCourse && !matchedCourse.disabled) {
        if (route.area === 'lesson' && route.lessonId) {
          // A locked lesson's address only says it is locked: opening it must not count as being in it.
          const here = matchedRouteCourse?.lessons.some(lesson => lesson.id === route.lessonId)
          if (matchedRouteCourse && here && !lessonToFinishFirst(matchedRouteCourse, route.lessonId)) recordCourseProgressOpened(route.courseId, route.lessonId)
        } else if (route.area === 'course') {
          recordCourseProgressOpened(route.courseId)
        }
      }
    }
  }, [route, matchedRouteCourse])

  const prevCleanPathRef = useRef(route.cleanPath)
  useEffect(() => {
    const prev = prevCleanPathRef.current
    if (prev !== route.cleanPath) {
      logInfo('navigation', 'navigation.route_changed', `Navigated to ${route.cleanPath}.`, {
        from: prev,
        to: route.cleanPath,
        area: route.area,
        screenTitle: route.screenTitle,
      })
      prevCleanPathRef.current = route.cleanPath
    }
  }, [route.cleanPath, route.area, route.screenTitle])

  // Sync document title with current screen and channel.
  useEffect(() => {
    const channelBadge = getChannelLabel(channel)
    const baseTitle =
      route.cleanPath === '/' || route.cleanPath === '/welcome'
        ? 'Syntax'
        : `${route.screenTitle} · Syntax`
    document.title = channelBadge ? `${baseTitle} (${channelBadge})` : baseTitle
  }, [route, channel])
}
