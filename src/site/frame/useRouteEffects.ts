// What follows a change of page: the course that was opened is noted, the move is logged and the window gets its title.
import { useEffect, useRef } from 'react'
import { getChannelLabel, type SyntaxChannel } from '../core/channel'
import { logInfo, setLogRoute } from '../core/log'
import { recordCourseProgressOpened, type SiteCourse } from '../courses'
import type { parseSiteRoute } from './routeState'

type ParsedSiteRoute = ReturnType<typeof parseSiteRoute>

export interface UseRouteEffectsOptions {
  route: ParsedSiteRoute
  channel: SyntaxChannel
  courses: readonly SiteCourse[]
}

export function useRouteEffects({
  route,
  channel,
  courses,
}: UseRouteEffectsOptions): void {
  const coursesRef = useRef(courses)
  coursesRef.current = courses
  const lastRecordedRouteRef = useRef<string | null>(null)

  useEffect(() => {
    setLogRoute(route.cleanPath)
    if (lastRecordedRouteRef.current === route.cleanPath) return
    lastRecordedRouteRef.current = route.cleanPath
    if (route.area === 'course' && route.courseId) {
      const matchedCourse = coursesRef.current.find(course => course.id === route.courseId)
      if (matchedCourse && matchedCourse.enabled) {
        recordCourseProgressOpened(route.courseId)
      }
    }
  }, [route, courses])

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
