import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import type { CourseCoverHue } from '../library/libraryModel'
import { useColorMode } from '../core/theme/colorMode'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import './courseTile.css'

export interface CourseTileProps {
  id: string
  name: string
  hue: CourseCoverHue
  /** Lessons finished, and lessons in all. */
  done: number
  total: number
  onOpen: () => void
  /** Something small at the right, such as an extension's badge. */
  extra?: ReactNode
  testId?: string
}

/**
 * A course as one 3D button: its picture, its name and how far along you are. The Library and the
 * school tab put these on shelves (a heading and a grid), so a course looks the same wherever it sits.
 */
export function CourseTile({ id, name, hue, done, total, onOpen, extra, testId = 'course-tile' }: CourseTileProps) {
  const { resolved } = useColorMode()
  const finished = total > 0 && done >= total
  return (
    <button
      type="button"
      className={`sx-key-choice sx-course-tile${finished ? ' is-finished' : ''}`}
      data-testid={testId}
      data-course-id={id}
      onClick={onOpen}
    >
      <span className="sx-course-tile-thumb" aria-hidden="true">
        <PixelSceneCanvas
          scene={sceneIdForCourse(id)}
          hue={hue as SyntaxHue}
          dark={resolved === 'dark'}
          staticOnly={true}
          className="sx-course-tile-canvas"
        />
      </span>
      <span className="sx-course-tile-copy">
        <span className="sx-course-tile-name">{name}</span>
        <span className="sx-course-tile-meta">
          {finished ? 'Finished' : done > 0 ? `${done} of ${total} Lessons` : `${total} Lessons`}
        </span>
      </span>
      {extra}
      {finished && (
        <span className="sx-course-tile-done" aria-label="Finished">
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        </span>
      )}
    </button>
  )
}
