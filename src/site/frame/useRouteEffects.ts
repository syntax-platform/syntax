// Route-level side effects extracted from SiteApp: back-origin memory, opened progress & recent
// search recording, search-box clearing on navigation, Create return memory, and document title.
// Plan: plan/blueprints/siteapp-and-legacy-prune.md.
import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import { getChannelLabel, type SyntaxChannel } from '../core/channel'
import { logInfo, setLogRoute } from '../core/log'
import { lessonToFinishFirst } from '../course/courseReading'
import { recordCourseProgressOpened, type SiteCourse } from '../courses'
import type { LibraryCourse } from '../library/libraryModel'
import { recordRecentSearch } from '../search/searchData'
import type { SearchLessonItem } from '../search/searchModel'
import { rememberReturn } from './returnPath'
import {
  DEFAULT_COURSE_ORIGIN,
  DEFAULT_SETTINGS_ORIGIN,
  nextCourseOrigin,
  nextSettingsOrigin,
  parseSiteRoute,
  settingsOriginWithoutTab,
  type CourseOrigin,
  type SettingsOrigin,
} from './routeState'

type ParsedSiteRoute = ReturnType<typeof parseSiteRoute>

export interface UseRouteEffectsOptions {
  route: ParsedSiteRoute
  searchString: string
  channel: SyntaxChannel
  installedCourses: readonly LibraryCourse[]
  searchLessons: readonly SearchLessonItem[]
  matchedRouteCourse: SiteCourse | null
  onClearSearch: () => void
}

export interface UseRouteEffectsResult {
  settingsOrigin: SettingsOrigin
  courseOrigin: CourseOrigin
  openedLessonFromCourse: boolean
  handleSettingsEntryWithoutTab: () => void
}

export function useRouteEffects({
  route,
  searchString,
  channel,
  installedCourses,
  searchLessons,
  matchedRouteCourse,
  onClearSearch,
}: UseRouteEffectsOptions): UseRouteEffectsResult {
  const [settingsOrigin, setSettingsOrigin] = useState<SettingsOrigin>(DEFAULT_SETTINGS_ORIGIN)
  const [courseOrigin, setCourseOrigin] = useState<CourseOrigin>(DEFAULT_COURSE_ORIGIN)
  const [openedLessonFromCourse, setOpenedLessonFromCourse] = useState(false)

  const installedCoursesRef = useRef(installedCourses)
  installedCoursesRef.current = installedCourses
  const lessonsRef = useRef(searchLessons)
  lessonsRef.current = searchLessons
  const lastRecordedRouteRef = useRef<string | null>(null)

  useEffect(() => {
    setLogRoute(route.cleanPath)
    startTransition(() => {
      setSettingsOrigin(prev => nextSettingsOrigin(prev, route))
      setCourseOrigin(prev => nextCourseOrigin(prev, route, searchString))
    })
    if (lastRecordedRouteRef.current === route.cleanPath) return
    const prevRecorded = lastRecordedRouteRef.current
    lastRecordedRouteRef.current = route.cleanPath
    if (route.area === 'lesson') {
      setOpenedLessonFromCourse(
        Boolean(prevRecorded && prevRecorded.startsWith('/course/') && !prevRecorded.includes('/lesson/')),
      )
    } else {
      setOpenedLessonFromCourse(false)
    }
    if ((route.area === 'course' || route.area === 'lesson') && route.courseId) {
      const matchedCourse = installedCoursesRef.current.find(c => c.id === route.courseId)
      if (matchedCourse && !matchedCourse.disabled) {
        if (route.area === 'lesson' && route.lessonId) {
          const matchedLesson = lessonsRef.current.find(
            l => l.courseId === route.courseId && l.id === route.lessonId,
          )
          // A locked lesson's address only says it is locked: opening it must not count as being in it.
          const locked = matchedRouteCourse && lessonToFinishFirst(matchedRouteCourse, route.lessonId)
          if (matchedLesson && !locked) {
            recordCourseProgressOpened(route.courseId, route.lessonId)
            recordRecentSearch({
              id: `lesson:${matchedLesson.courseId}:${matchedLesson.id}`,
              kind: 'lesson',
              title: matchedLesson.title,
              meta: `Lesson in ${matchedLesson.courseName}`,
              path: matchedLesson.path,
              hue: matchedCourse.hue ?? 'blue',
              art: matchedCourse.art ?? 'slope',
            })
          }
        } else if (route.area === 'course') {
          recordCourseProgressOpened(route.courseId)
          recordRecentSearch({
            id: route.courseId,
            kind: 'course',
            title: matchedCourse.name,
            meta: 'Course',
            path: `/course/${encodeURIComponent(route.courseId)}`,
            hue: matchedCourse.hue ?? 'blue',
            art: matchedCourse.art ?? 'slope',
          })
        }
      }
    }
  }, [route, searchString, matchedRouteCourse])

  // Clear search text when leaving routes (preserve Library search only when opening a course and returning).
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
      const keepLibrarySearch =
        (prev === '/library' && route.cleanPath.startsWith('/course/')) ||
        (prev.startsWith('/course/') && route.cleanPath.startsWith('/course/')) ||
        (prev.startsWith('/course/') && route.cleanPath === '/library')
      if (!keepLibrarySearch) {
        onClearSearch()
      }
      prevCleanPathRef.current = route.cleanPath
    }
  }, [route.cleanPath, route.area, route.screenTitle, onClearSearch])

  useEffect(() => {
    rememberReturn('create', route.cleanPath, route.screenTitle)
  }, [route.cleanPath, route.screenTitle])

  // Sync document title with current screen and channel.
  useEffect(() => {
    const channelBadge = getChannelLabel(channel)
    const baseTitle =
      route.cleanPath === '/' || route.cleanPath === '/welcome'
        ? 'Syntax'
        : `${route.screenTitle} · Syntax`
    document.title = channelBadge ? `${baseTitle} (${channelBadge})` : baseTitle
  }, [route, channel])

  const handleSettingsEntryWithoutTab = useCallback(() => {
    setSettingsOrigin(settingsOriginWithoutTab)
  }, [])

  return {
    settingsOrigin,
    courseOrigin,
    openedLessonFromCourse,
    handleSettingsEntryWithoutTab,
  }
}
