import { useState } from 'react'
import { Button } from '../ui/action'
import { readAiFeedback, saveAiFeedback, type AiFeedback } from './aiLessons'

/** Asked once of a finished course an AI made. */
export function WasItRight({ courseId }: { courseId: string }) {
  const [answer, setAnswer] = useState<AiFeedback | null>(() => readAiFeedback(courseId))
  const give = (next: AiFeedback) => {
    saveAiFeedback(courseId, next)
    setAnswer(next)
  }
  return (
    <div className="sx-was-it-right" role="status" data-testid="library-feedback">
      {answer ? 'Thanks for Telling Us' : (
        <>
          <span>Was This Course Right?</span>
          <Button size="compact" data-testid="library-feedback-yes" onClick={() => give('yes')}>Yes</Button>
          <Button size="compact" data-testid="library-feedback-no" onClick={() => give('no')}>No</Button>
        </>
      )}
    </div>
  )
}
