import { useEffect, useState } from 'react'
import { aiChoice } from './ai'
import type { AiName } from './contract'
import { usePrefersReducedMotion } from '../ui/useMedia'

// A small looping picture of that AI's chat, so the steps have somewhere to point.
export function ChatPicture({ ai, words }: { ai: AiName; words: string }) {
  const reduced = usePrefersReducedMotion()
  const [loop, setLoop] = useState(0)
  const choice = aiChoice(ai)
  const shown = words.trim() || 'What you asked for'

  useEffect(() => {
    if (reduced) return
    const timer = window.setInterval(() => setLoop(value => value + 1), 7200)
    return () => window.clearInterval(timer)
  }, [reduced])

  return (
    <div className="sx-create-chat" aria-hidden="true" data-testid="create-chat">
      <header>
        <img src={choice.mark} alt="" width={18} height={18} />
        <span>{choice.label}</span>
      </header>
      <div key={reduced ? 'still' : loop} className={reduced ? 'is-still' : undefined}>
        <p className="sx-create-chat-msg is-you">{shown}</p>
        <p className="sx-create-chat-msg">Planning the lessons.</p>
        <div className="sx-create-chat-msg">
          <span>Here is your course.</span>
          <span className="sx-create-chat-file">
            <span>Your Course</span>
            <span className="sx-create-chat-copy">Copy</span>
          </span>
        </div>
      </div>
    </div>
  )
}
