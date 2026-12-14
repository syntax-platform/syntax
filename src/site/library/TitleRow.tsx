// The title row is the switch (piece-1-library.md 4, look-1.md 2.1): Classes, Library, then each school, the face
// you are on in ink, the count once after it, and Add a Class fixed at the right end. It is a title, not a second
// tab bar: nothing slides under the words, and the words slide sideways only when they do not fit.
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Plus } from 'lucide-react'
import { SchoolMark } from './Pocket'
import type { Face } from './place'
import { sameFace } from './place'

export interface TitleWord {
  face: Face
  label: string
  mark?: string
}

export interface TitleRowProps {
  words: readonly TitleWord[]
  /** The index of the first school word, for the divider before it. */
  firstSchool: number
  current: Face
  count: string | null
  quietAdd: boolean
  onChoose: (face: Face) => void
  onAddClass: () => void
}

const cut = (name: string) => (name.length > 24 ? `${name.slice(0, 24).trimEnd()}...` : name)

export function TitleRow({ words, firstSchool, current, count, quietAdd, onChoose, onAddClass }: TitleRowProps) {
  const listRef = useRef<HTMLDivElement>(null)
  const currentIndex = words.findIndex(word => sameFace(word.face, current))

  // The current word is scrolled into view when it changes, inside the row only.
  useEffect(() => {
    const list = listRef.current
    const el = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !el) return
    const left = el.offsetLeft
    const right = left + el.offsetWidth
    if (left < list.scrollLeft) list.scrollTo({ left: left - 8 })
    else if (right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: right - list.clientWidth + 40 })
  }, [currentIndex])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const last = words.length - 1
    const from = Math.max(0, currentIndex)
    const next =
      event.key === 'Home' ? 0 : event.key === 'End' ? last : event.key === 'ArrowRight' ? Math.min(last, from + 1) : Math.max(0, from - 1)
    const word = words[next]
    if (!word) return
    onChoose(word.face)
    requestAnimationFrame(() => listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus())
  }

  return (
    <div className="sx-shelf-title-row" data-testid="library-title-row">
      <div ref={listRef} className="sx-shelf-title-words" role="tablist" aria-label="Classes and libraries" onKeyDown={onKeyDown}>
        {words.map((word, index) => {
          const selected = index === currentIndex
          return (
            <span key={`${word.face.kind}:${'school' in word.face ? word.face.school : ''}`} className="sx-shelf-title-slot">
              {index === firstSchool && <span className="sx-shelf-title-divider" aria-hidden="true" />}
              <button
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected || (currentIndex < 0 && index === 0) ? 0 : -1}
                className="sx-shelf-title-word"
                title={word.label.length > 24 ? word.label : undefined}
                aria-label={word.label}
                onClick={() => onChoose(word.face)}
                data-testid={`library-title-${word.face.kind === 'school' ? `school-${word.face.school}` : word.face.kind}`}
              >
                {word.mark && <SchoolMark mark={word.mark} size={22} />}
                <span>{cut(word.label)}</span>
              </button>
              {selected && count && (
                <span className="sx-shelf-title-count" data-testid="library-count">
                  {count}
                </span>
              )}
            </span>
          )
        })}
      </div>
      <button
        type="button"
        className="sx-shelf-add-class sx-pressable"
        data-quiet={quietAdd || undefined}
        onClick={onAddClass}
        aria-label="Add a Class"
        data-testid="library-add-class"
      >
        <Plus size={16} strokeWidth={2} aria-hidden="true" />
        <span className="sx-shelf-add-class-words">Add a Class</span>
      </button>
    </div>
  )
}
