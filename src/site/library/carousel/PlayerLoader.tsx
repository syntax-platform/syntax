// Converted from (MIT, Copyright (c) ppy Pty Ltd; see ./LICENCE):
//   vendor/osu/osu/osu.Game/Screens/Play/PlayerLoader.cs (OnEntering, contentIn scale 0.8 -> 1.0 650ms OutQuint,
//   ContentOut scale 1.0 -> 0.86 + FadeOut 280ms OutQuint, Escape/Back cancel, quick-start flow)
//   vendor/osu/osu/osu.Game/Screens/Play/BeatmapMetadataDisplay.cs (centred title, rounded cover banner with
//   loading spinner, lesson title + StarRatingDisplay)
//   vendor/osu/osu/osu.Game/Graphics/UserInterface/LoadingSpinner.cs (spinning notched ring)
// Minimal, iconic launch screen: centered course cover card with animated ring, course title, lesson title +
// LESSON N pill, and a quiet Back button. Honors prefers-reduced-motion.

import { ArrowLeft, Check } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { SiteCourse } from '../../courses'
import { useShownTheme } from '../../core/theme/colorMode'
import { courseColorVars } from '../../home/HomeDecor'
import { PixelSceneCanvas } from '../../pixelCards/PixelSceneCanvas'
import { sceneForLesson } from '../../pixelCards/courseSceneMap'
import { usePrefersReducedMotion } from '../../ui/useMedia'
import { StarRatingDisplay } from './StarRatingDisplay'
import './medal-overlay.css'

/** PlayerLoader.CONTENT_OUT_DURATION in ms. */
const CONTENT_OUT_DURATION = 260
/** Brief spinner phase before marking the lesson ready. */
const LOAD_READY_MS = 380
/** Total hold before ContentOut begins. */
const HOLD_DURATION = 760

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
  const [loading, setLoading] = useState(true)
  const stageRef = useRef<HTMLDivElement>(null)
  const finishingRef = useRef(false)

  const beginExit = useCallback(
    (target: 'ready' | 'cancel') => {
      if (finishingRef.current) return
      finishingRef.current = true
      if (reduced) {
        if (target === 'ready') onReady()
        else onCancel()
        return
      }
      setPhase('out')
      window.setTimeout(() => {
        if (target === 'ready') onReady()
        else onCancel()
      }, CONTENT_OUT_DURATION)
    },
    [onCancel, onReady, reduced],
  )

  useEffect(() => {
    if (reduced) {
      onReady()
      return
    }
    const readyTimer = window.setTimeout(() => setLoading(false), LOAD_READY_MS)
    const outTimer = window.setTimeout(() => beginExit('ready'), HOLD_DURATION)
    return () => {
      window.clearTimeout(readyTimer)
      window.clearTimeout(outTimer)
    }
  }, [lessonId, beginExit, onReady, reduced])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        beginExit('cancel')
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        beginExit('ready')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [beginExit])

  // Subtle osu! pointer parallax on desktop (zero React state writes).
  useEffect(() => {
    if (reduced || typeof window === 'undefined') return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const onPointerMove = (event: PointerEvent) => {
      const stage = stageRef.current
      if (!stage) return
      const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5
      const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5
      stage.style.setProperty('--pl-px', `${(-nx * 12).toFixed(2)}px`)
      stage.style.setProperty('--pl-py', `${(-ny * 8).toFixed(2)}px`)
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    return () => window.removeEventListener('pointermove', onPointerMove)
  }, [reduced])

  if (reduced) return null

  const lessonIndex = Math.max(0, course.lessons.findIndex(item => item.id === lessonId))
  const totalLessons = Math.max(1, course.lessons.length)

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

      <div ref={stageRef} className="osu-player-loader-stage">
        <div className="osu-player-loader-meta">
          <div
            className="osu-pl-cover"
            style={courseColorVars(course.cover.hue)}
            onClick={() => beginExit('ready')}
          >
            <PixelSceneCanvas scene={sceneForLesson(course.id, course.cover.art)} hue={course.cover.hue} dark={dark} still />
            <div className="osu-pl-cover-scrim" data-ready={!loading || undefined} aria-hidden="true">
              <span className="osu-pl-spinner" data-ready={!loading || undefined}>
                {loading ? (
                  <svg viewBox="0 0 48 48" className="osu-pl-spinner-svg" aria-hidden="true">
                    <circle className="osu-pl-spinner-track" cx="24" cy="24" r="18" />
                    <circle className="osu-pl-spinner-arc" cx="24" cy="24" r="18" />
                  </svg>
                ) : (
                  <span className="osu-pl-ready-check">
                    <Check size={22} strokeWidth={3} aria-hidden="true" />
                  </span>
                )}
              </span>
            </div>
          </div>

          <h2 className="osu-pl-title">{course.name}</h2>

          <div className="osu-pl-version">
            <p className="osu-pl-lesson">{lessonName}</p>
            <div className="osu-pl-star">
              <StarRatingDisplay index={lessonIndex} count={totalLessons} size="regular" />
            </div>
          </div>

          <button
            type="button"
            className="osu-pl-back"
            onClick={() => beginExit('cancel')}
            data-testid="player-loader-cancel"
          >
            <ArrowLeft size={15} strokeWidth={2.4} aria-hidden="true" />
            Back
          </button>
        </div>
      </div>
    </div>
  )
}
