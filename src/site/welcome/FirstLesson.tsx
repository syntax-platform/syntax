import { useEffect, useRef } from 'react'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { quietFocus } from '../ui/quietFocus'
import { StartHere } from './StartHere'
import { WelcomeLayout } from './WelcomeLayout'
import { markWelcomeDone } from './welcomeDone'
import './firstLesson.css'

/** What a new account sees: a few lessons, each one press from being done. */
export function FirstLesson({ onNavigate }: { onNavigate: (path: string, options?: { replace?: boolean }) => void }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => quietFocus(title.current), [])

  const leave = (courseId: string | null) => {
    markWelcomeDone()
    logInfo('welcome', 'welcome.left', 'Finished the welcome.', { courseId })
    // Home takes the welcome's place, so Back from the lesson leads there and not to being welcomed again.
    onNavigate('/', { replace: true })
  }

  return (
    <WelcomeLayout signedIn>
      <div className="sx-first" data-testid="first-lesson">
        <h1 ref={title} className="sx-wel-title" tabIndex={-1}>Pick Your First Lesson</h1>
        <StartHere onNavigate={onNavigate} onOpen={course => leave(course.id)} />
        <Key tone="quiet" width="full" data-testid="first-lesson-skip" onClick={() => leave(null)}>
          Look Around First
        </Key>
      </div>
    </WelcomeLayout>
  )
}
