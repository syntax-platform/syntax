// The line of a program that asks: its question, and the answer typed right after it, as in a terminal.
import { useEffect, useRef, useState, type FormEvent, type Ref } from 'react'
import { CornerDownLeft } from 'lucide-react'
import { bringIn } from './bringIn'

export function Asks({ ref, question, onAnswer }: { ref?: Ref<HTMLInputElement>; question: string; onAnswer(line: string): void }) {
  const form = useRef<HTMLFormElement>(null)
  const [typing, setTyping] = useState(false)
  // A phone's keyboard takes half the page a moment after the field is pressed, and the field would be under it.
  useEffect(() => {
    const page = typing ? form.current?.closest('.sx-lesson-stage') : null
    if (!page || typeof ResizeObserver === 'undefined') return
    const sized = new ResizeObserver(() => bringIn(form.current))
    sized.observe(page)
    return () => sized.disconnect()
  }, [typing])
  const answer = (event: FormEvent) => {
    event.preventDefault()
    const field = form.current!.querySelector('input')!
    const line = field.value
    field.value = ''
    onAnswer(line)
  }
  return (
    <form ref={form} className="sx-code-ask" onSubmit={answer} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}>
      <label><span>{question}</span><input ref={ref} aria-label={question.trim() || 'Your answer'} placeholder="Type here" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" maxLength={100} data-testid="code-ask" /></label>
      <button type="submit" className="sx-code-plain" aria-label="Enter"><CornerDownLeft aria-hidden="true" /></button>
    </form>
  )
}
