// SPDX-License-Identifier: AGPL-3.0-or-later
// One page where it stands on the canvas: drawn and playable by the chat card's CourseArtboard, ringed when
// chosen, its words changed in place. Far from the view it keeps only its frame.
import { memo, useEffect, useRef, useState } from 'react'
import type { OpCall, PageDoc } from '@syntax-platform/course'
import { CourseArtboard } from '../aiWindow/CourseArtboard'
import type { PageDraftOverride } from '../aiWindow/cardHelpers'
import type { PlacedPage } from './layout'

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => sameValue(item, b[i]))
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && sameValue(left[key], right[key]))
}

export const PageOnCanvas = memo(function PageOnCanvas({
  place,
  lessonName,
  page,
  drawn,
  selected,
  onSelect,
  onChange,
  onMeasure,
}: {
  place: PlacedPage
  lessonName: string
  page: PageDoc
  /** False far from the view: only the frame is kept. */
  drawn: boolean
  selected: boolean
  onSelect: (pageId: string) => void
  onChange: (call: OpCall) => void
  onMeasure: (pageId: string, height: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [solved, setSolved] = useState(false)

  useEffect(() => {
    setSolved(false)
  }, [page.input])

  useEffect(() => {
    const el = ref.current
    if (!el || !drawn) return
    const observer = new ResizeObserver(() => onMeasure(page.id, el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [drawn, page.id, onMeasure])

  const save = (next: PageDraftOverride) => {
    const calls: OpCall[] = []
    if (next.input && !sameValue(next.input, page.input)) {
      calls.push({ op: 'page.set', args: { lessonId: place.lessonId, pageId: page.id, input: next.input } })
    }
    const name = next.lessonName?.trim()
    if (name && name !== lessonName) calls.push({ op: 'lesson.rename', args: { lessonId: place.lessonId, name } })
    if (calls.length === 1) onChange(calls[0]!)
    else if (calls.length > 1) onChange({ op: 'batch', args: { calls } })
  }

  return (
    <div
      ref={ref}
      className="sx-ws-page"
      data-selected={selected || undefined}
      data-testid={`ws-page-${page.id}`}
      style={{ transform: `translate(${place.x}px, ${place.y}px)`, width: place.width, minHeight: drawn ? undefined : place.height }}
    >
      {drawn ? (
        <CourseArtboard
          item={{ lessonId: place.lessonId, lessonName, page }}
          pageNumber={place.number}
          isBuilding={false}
          isSelected={selected}
          isProblem={false}
          isSolved={solved}
          aiLabel="your AI"
          editMode={false}
          panMode={false}
          onSaveOverride={save}
          onSolved={() => setSolved(true)}
          onFocusBoard={() => onSelect(page.id)}
        />
      ) : (
        <div className="sx-ws-page-far" style={{ height: place.height }} aria-hidden="true" />
      )}
    </div>
  )
})
