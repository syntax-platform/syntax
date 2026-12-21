// Converted from vendor/osu/osu/osu.Game/Screens/Play/PlayerLoader.cs (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE).
// When the New Library lab is on, launching a lesson plays osu!'s brief centered metadata/cover entry transition
// (ContentIn -> hold -> ContentOut with OutQuint) and goes straight into the lesson, bypassing CoursePage.
// Honors prefers-reduced-motion (navigates immediately) and allows Escape to cancel during the brief intro.

import { useEffect, useState } from 'react'
import { useShownTheme } from '../../core/theme/colorMode'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import type { SiteCourse } from '../../courses'
import './medal-overlay.css'

/** PlayerLoader.CONTENT_OUT_DURATION in ms. */
const CONTENT_OUT_DURATION = 220
/** Brief beat before pushing into the lesson (shortened from osu!'s 500ms load wait so lessons feel snappy). */
const HOLD_DURATION = 340

export interface PlayerLoaderProps {
  course: SiteCourse
  lessonId: string
  lessonName: string
  onReady: () => void
  onCancel: () => void
}

export function PlayerLoader({ course, lessonId, lessonName, onReady, onCancel }: PlayerLoaderProps) {
  const dark = useShownTheme() === 'dark'
  const reduced = usePrefersReducedMotion()
  const [phase, setPhase] = useState<'in' | 'out'>('in')

  useEffect(() => {
    if (reduced) {
      onReady()
      return
    }
    const outTimer = window.setTimeout(() => setPhase('out'), HOLD_DURATION)
    const doneTimer = window.setTimeout(() => onReady(), HOLD_DURATION + CONTENT_OUT_DURATION)
    return () => {
      window.clearTimeout(outTimer)
      window.clearTimeout(doneTimer)
    }
  }, [lessonId, onReady, reduced])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onCancel])

  if (reduced) return null

  return (
    <div
      className="osu-player-loader"
      data-phase={phase}
      role="status"
      aria-live="polite"
      aria-label={`Starting ${lessonName}`}
      data-testid="player-loader"
    >
      <div className="osu-player-loader-backdrop" aria-hidden="true" />
      <div className="osu-player-loader-card">
        <div className="osu-player-loader-cover" style={courseColorVars(course.cover.hue)} aria-hidden="true">
          <PixelSceneCanvas scene={sceneForLesson(course.id, course.cover.art)} hue={course.cover.hue} dark={dark} still />
        </div>
        <div className="osu-player-loader-copy">
          <span className="osu-player-loader-course">{course.name}</span>
          <h2 className="osu-player-loader-lesson">{lessonName}</h2>
          <div className="osu-player-loader-bar" aria-hidden="true">
            <span className="osu-player-loader-bar-fill" />
          </div>
        </div>
      </div>
    </div>
  )
}
