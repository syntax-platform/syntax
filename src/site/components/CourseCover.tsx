import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Slot } from '../slots/Part'
import type { CourseArtKind, CourseCoverHue, CourseProgressState } from '../library/libraryModel'
import {
  COURSE_HUE_LINE_COLORS,
  ACTIVITY_FALLBACK_PALETTE,
  hexToCoverHue,
  resolveCourseChartColor,
  resolveSharedCourseCoverStyle,
  type ThemeColorPair,
} from './courseColors'
import { useShownTheme } from '../core/theme/colorMode'
import { courseColorVars } from '../home/HomeDecor'
import { sceneForLesson } from '../pixelCards/courseSceneMap'
import { PixelSceneCanvas } from '../pixelCards/PixelSceneCanvas'
import './courseCover.css'

export type { CourseArtKind, CourseCoverHue, ThemeColorPair }
export {
  COURSE_HUE_LINE_COLORS,
  ACTIVITY_FALLBACK_PALETTE,
  hexToCoverHue,
  resolveCourseChartColor,
  resolveSharedCourseCoverStyle,
}

export interface CourseCoverCourse {
  id: string
  name: string
  completedLessons: number
  totalLessons: number
  hasOpenedLesson: boolean
  hue: CourseCoverHue
  art: CourseArtKind
  disabled?: boolean
  needsConnection?: boolean
  loadFailed?: boolean
}

export interface CourseCoverProps {
  course: CourseCoverCourse
  isOffline?: boolean
  justAdded?: boolean
  size?: 'card' | 'lead'
  showBadgeSlot?: boolean
  showProgressLine?: boolean
  animateFromPercent?: number | null
}

function getCoverState(course: CourseCoverCourse): CourseProgressState {
  if (course.totalLessons > 0 && course.completedLessons >= course.totalLessons) {
    return 'finished'
  }
  if (course.completedLessons > 0 || course.hasOpenedLesson) {
    return 'in-progress'
  }
  return 'not-started'
}

export function CourseCover({
  course,
  isOffline = false,
  justAdded = false,
  size = 'card',
  showBadgeSlot = true,
  showProgressLine,
  animateFromPercent = null,
}: CourseCoverProps) {
  const state = getCoverState(course)
  const mutedArt = Boolean(course.disabled || (isOffline && course.needsConnection))
  const dark = useShownTheme() === 'dark'

  const shouldShowProgress =
    showProgressLine !== undefined
      ? showProgressLine
      : state === 'in-progress' || state === 'finished'

  const targetPercent =
    state === 'finished'
      ? 100
      : state === 'in-progress'
        ? course.totalLessons > 0
          ? Math.max(4, Math.min(99, Math.round((course.completedLessons / course.totalLessons) * 100)))
          : 12
        : 0

  const [displayPercent, setDisplayPercent] = useState<number>(() =>
    animateFromPercent !== null
      ? Math.max(0, Math.min(100, animateFromPercent))
      : targetPercent,
  )

  useEffect(() => {
    if (animateFromPercent === null) {
      setDisplayPercent(targetPercent)
      return
    }
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setDisplayPercent(targetPercent)
      return
    }
    setDisplayPercent(Math.max(0, Math.min(100, animateFromPercent)))
    const raf = requestAnimationFrame(() => {
      setDisplayPercent(targetPercent)
    })
    return () => cancelAnimationFrame(raf)
  }, [animateFromPercent, targetPercent])

  return (
    <div
      className={`sx-lib-cover sx-lib-hue-${course.hue}${size === 'lead' ? ' sx-lib-cover-lead' : ''}${justAdded ? ' is-just-added' : ''}`}
      data-course-state={state}
      data-has-progress={shouldShowProgress || undefined}
      data-testid={size === 'lead' ? 'lead-cover' : undefined}
      style={courseColorVars(course.hue)}
    >
      {/* The same pixel picture the Library's keys show, one still frame: a cover is small and often one of many. */}
      <PixelSceneCanvas
        scene={sceneForLesson(course.id, course.loadFailed ? 'letter' : course.art)}
        hue={course.hue}
        dark={dark}
        still
        className={mutedArt ? 'sx-lib-cover-art is-muted' : 'sx-lib-cover-art'}
      />

      {showBadgeSlot && (
        <div className="sx-lib-card-badge-anchor">
          <Slot
            id="library.card.badge@1"
            model={{ course }}
            className="sx-lib-card-badge-slot"
          />
        </div>
      )}

      {state === 'finished' && (
        <span className="sx-lib-done-badge" aria-hidden="true" data-testid="course-done-tick">
          <Check size={13} strokeWidth={3.2} />
        </span>
      )}

      {shouldShowProgress && (
        <div
          className="sx-lib-prog-plate"
          aria-hidden="true"
          data-testid="course-progress-plate"
        >
          <div className="sx-lib-prog-track">
            <span
              className="sx-lib-prog-fill"
              style={{ transform: `scaleX(${displayPercent / 100})` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
