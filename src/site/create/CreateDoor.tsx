import { useState, type FormEvent } from 'react'
import { ArrowRight, Plus } from 'lucide-react'
import { openCreate } from './createSheetState'
import './create.css'

/**
 * A small box outside Create that carries the learner's words in. Empty, it still opens New, so it
 * never says no. It lives on Home, where a student already is, instead of a link they must find.
 */
export function CreateDoor({
  source,
  placeholder = 'What do you want to learn?',
  testId,
  className,
}: {
  source: string
  placeholder?: string
  testId?: string
  className?: string
}) {
  const [words, setWords] = useState('')

  function open(event: FormEvent) {
    event.preventDefault()
    const trimmed = words.trim()
    openCreate(source, trimmed)
  }

  return (
    <form
      className={className ? `sx-create-door ${className}` : 'sx-create-door'}
      data-testid={testId}
      aria-label="Make your own course"
      onSubmit={open}
    >
      <span className="sx-create-door-plus" aria-hidden="true">
        <Plus size={14} strokeWidth={2.6} />
      </span>
      <input
        className="sx-create-door-input"
        type="text"
        enterKeyHint="go"
        autoComplete="off"
        aria-label={placeholder}
        placeholder={placeholder}
        value={words}
        maxLength={300}
        onChange={event => setWords(event.target.value)}
      />
      <button type="submit" className="sx-create-door-go sx-pressable">
        <span>Make It</span>
        <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </form>
  )
}
