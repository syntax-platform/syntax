import { useEffect, useRef, useState } from 'react'
import { Sema, SEMA_ON } from '../semaSwitch'
import { Button } from '../ui/action'
import type { CourseRemakePageProps } from './CourseRemakePage'
import './courseLoading.css'

const SHOW_AFTER_MS = 200
const FADE_MS = 200

export function CourseLoading({
  pending, courseId, lessonId, origin, openedLessonFromCourse, onGoBack, onNavigate, showSema: semaWanted,
}: CourseRemakePageProps & { pending: boolean }) {
  // Sema shows here only when its switch is on and the person has not turned it off (semaSwitch.tsx).
  const showSema = SEMA_ON && semaWanted !== false
  const [shown, setShown] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const back = useRef<HTMLButtonElement>(null)
  const reducedMotion = useRef(window.matchMedia?.('(prefers-reduced-motion: reduce)'))

  useEffect(() => {
    if (!pending) {
      if (!shown) return
      const delay = skipped || showSema === false || reducedMotion.current?.matches ? 0 : FADE_MS
      const timeout = window.setTimeout(() => {
        setShown(false)
        setSkipped(false)
      }, delay)
      return () => window.clearTimeout(timeout)
    }
    if (shown || skipped) return
    const timeout = window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timeout)
  }, [pending, showSema, shown, skipped])

  if (!pending && (!shown || skipped || showSema === false || reducedMotion.current?.matches)) return null

  const label = lessonId ? 'Loading lesson' : 'Loading course'
  const hasSema = shown && !skipped && showSema !== false
  return (
    <div className="sx-course-loading" data-fading={!pending || undefined}>
      <div className="sx-course-loading-slot">
        {hasSema && (
          <Sema
            size={96}
            state="idle"
            expression="curious"
            interactive={false}
            followCursor={false}
            animationPaused={!pending}
            decorative
          />
        )}
      </div>
      {pending && (
        <div className="sx-course-loading-copy">
          <div role="status">{label}</div>
          <div className="sx-course-loading-actions">
            <Button
              ref={back}
              variant="quiet"
              onClick={() => {
                if (lessonId && openedLessonFromCourse) onNavigate(`/course/${encodeURIComponent(courseId)}`)
                else if (onGoBack) onGoBack()
                else onNavigate(origin?.path ?? '/library')
              }}
            >
              Back
            </Button>
            {hasSema && !reducedMotion.current?.matches && (
              <Button
                variant="quiet"
                onClick={() => {
                  back.current?.focus()
                  setSkipped(true)
                }}
              >
                Skip animation
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
