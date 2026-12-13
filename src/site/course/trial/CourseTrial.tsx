// Trial only, never merged: three ways to lay out a course page (2026-12-13).
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { coursePageHue } from '../../components/courseColors'
import type { SiteCourse } from '../../courses'
import { readCourse } from '../courseReading'
import { useTrial } from './model'
import { NextSheet } from './NextSheet'
import { OneAtATime } from './OneAtATime'
import { PosterAndList } from './PosterAndList'
import { Tiles } from './Tiles'
import { ArrowLeft } from 'lucide-react'
import { IconButton } from '../../ui/action'
import { playOpening } from './opening'
import { SETTINGS } from './settings'
import './trial.css'

const STRUCTURE = SETTINGS.get('structure') ?? 'one'

export function CourseTrial({ course, onNavigate, onGoBack }: { course: SiteCourse; onNavigate: (path: string) => void; onGoBack?: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const [phone] = useState(() => matchMedia('(max-width: 639px)').matches)
  const reading = useMemo(() => readCourse(course, { owned: true }), [course])
  const hue = coursePageHue(course.cover.hue)
  const trial = useTrial(course, reading, id => onNavigate(`/course/${course.id}/lesson/${id}`), () => onNavigate('/library'))
  const structure = STRUCTURE
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    if (root.current) playOpening(root.current)
  }, [course.id])
  const Structure = structure === 'list' ? PosterAndList : structure === 'tiles' ? Tiles : OneAtATime
  return (
    <div ref={root} className={`cj is-${structure}`} style={{ '--course-l': hue.light, '--course-d': hue.dark } as CSSProperties}>
      {phone ? <h1 className="sx-sr-only">{course.name}</h1> : (
        // On a desk the bar keeps Home and Library only; the course names itself here, as on a phone.
        <div className="cj-head" data-open="rest">
          <IconButton aria-label="Back to Library" onClick={() => (onGoBack ? onGoBack() : onNavigate('/library'))}>
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          </IconButton>
          <h1>{course.name}</h1>
        </div>
      )}
      <Structure trial={trial} phone={phone} />
      {phone && <NextSheet trial={trial} hue={hue} />}
    </div>
  )
}
