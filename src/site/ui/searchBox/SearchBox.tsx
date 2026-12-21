import { useRef } from 'react'
import { Search, X } from 'lucide-react'
import { TextInput } from '../action'
import './searchBox.css'

export interface SearchBoxProps {
  value: string
  onChange: (next: string) => void
  /** What it looks through, as its placeholder and its name: "Search Lessons". */
  label: string
  testId: string
  className?: string
}

/** A page's own search: it looks as you type, Escape or the cross empties it, and the cross keeps you in it. */
export function SearchBox({ value, onChange, label, testId, className }: SearchBoxProps) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className={className ? `sx-searchbox ${className}` : 'sx-searchbox'}>
      <Search size={17} strokeWidth={2} aria-hidden="true" />
      <TextInput
        ref={input}
        type="search"
        value={value}
        placeholder={label}
        aria-label={label}
        data-testid={testId}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') onChange('')
        }}
      />
      {value && (
        <button
          type="button"
          className="sx-searchbox-clear"
          aria-label="Clear Search"
          data-testid={`${testId}-clear`}
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
