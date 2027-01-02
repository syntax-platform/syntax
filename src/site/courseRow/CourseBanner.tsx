import type { IconName } from '@syntax-platform/course/icons'
import { useEffect, type ReactNode } from 'react'
import { whenIdle } from '../core/whenIdle'
import { readPatternAhead } from '../course/coursePattern'
import { CourseGround, courseColorVars } from '../home/HomeDecor'
import type { CourseCoverHue } from '../library/libraryModel'
import { LessonObject } from '../pixelCards/LessonTile'
import './courseBanner.css'

/** The one course to go on with, large over its list: in the Library the one you were in, in Create the one changed last. */
export function CourseBanner({ cover, line, testId, openTestId, onOpen, children }: {
  cover: { id: string; name: string; hue: CourseCoverHue; art: IconName }
  line: ReactNode
  testId: string
  openTestId: string
  onOpen: () => void
  /** Its one key. */
  children: ReactNode
}) {
  useEffect(() => whenIdle(() => readPatternAhead(cover.id), 'first'), [cover.id])
  return (
    <section className="sx-lead-course sx-course-colors" style={courseColorVars(cover.hue)} data-course-id={cover.id} data-testid={testId} aria-label={cover.name}>
      <CourseGround courseId={cover.id} />
      <button type="button" className="sx-lead-course-open" aria-label={`Show ${cover.name}`} data-testid={openTestId} onClick={onOpen} />
      <LessonObject lesson={cover} className="sx-lead-course-object" />
      <h2>{cover.name}</h2>
      <p>{line}</p>
      {children}
    </section>
  )
}
