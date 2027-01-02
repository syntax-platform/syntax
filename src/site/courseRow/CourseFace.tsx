import type { IconName } from '@syntax-platform/course/icons'
import type { ReactNode } from 'react'
import type { CourseCoverHue } from '../library/libraryModel'
import { LessonPicture } from '../pixelCards/LessonTile'
import './courseRow.css'

/**
 * What a course looks like in every list, in your Library and in Create: its picture and its name, and a few words only
 * when there is something to say. The rest waits until the course stands open.
 */
export function CourseFace({ cover, name, line }: {
  cover: { id: string; name: string; hue: CourseCoverHue; art: IconName }
  name: string
  line?: ReactNode
}) {
  return (
    <>
      <span className="sx-crow-picture"><LessonPicture lesson={cover} /></span>
      <span className="sx-crow-words">
        <span className="sx-crow-title">{name}</span>
        {line && <span className="sx-crow-line">{line}</span>}
      </span>
    </>
  )
}
