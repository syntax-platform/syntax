// The line of a program that asks: its question, and the answer typed right after it, as in a terminal.
import { useRef, type FormEvent, type Ref } from 'react'
import { CornerDownLeft } from 'lucide-react'

export function Asks({ ref, question, onAnswer }: { ref?: Ref<HTMLInputElement>; question: string; onAnswer(line: string): void }) {
  const form = useRef<HTMLFormElement>(null)
  const answer = (event: FormEvent) => {
    event.preventDefault()
    const field = form.current!.querySelector('input')!
    const line = field.value
    field.value = ''
    onAnswer(line)
  }
  return (
    <form ref={form} className="sx-code-ask" onSubmit={answer}>
      <label><span>{question}</span><input ref={ref} aria-label={question.trim() || 'Your answer'} placeholder="Type here" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" maxLength={100} data-testid="code-ask" /></label>
      <button type="submit" className="sx-code-plain" aria-label="Enter"><CornerDownLeft aria-hidden="true" /></button>
    </form>
  )
}
