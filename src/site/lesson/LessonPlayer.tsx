// The player from the product study, mounted on a lesson. Source and what is still owed: plan/design/lesson-player.md.
import { useEffect, useState } from 'react'
import { ChooseOneInput, chooseOnePart, examples } from './parts/choose-one'
import type { ProblemReading } from './parts/core/problem'
import { dark, light } from './parts/core/tokens'
import { Player } from './parts/player/Player'
import './parts/core/base.css'
import './parts/player/player.css'
import './parts/choose-one/choose-one.css'
import 'katex/dist/katex.min.css'

const questions = examples
  .filter(example => !example.id.startsWith('mistake'))
  .map(example => {
    const parsed = ChooseOneInput.safeParse(example.input)
    if (!parsed.success) {
      const message = parsed.error.issues.map(issue => issue.message).join(' ')
      throw new Error(`The study question "${example.id}" does not match choose-one. ${message}`)
    }
    return parsed.data
  })

/** The study's own questions, in their order, skipping the ones kept only to show an author's mistake. */
export function lessonQuestion(index: number) {
  const count = questions.length
  const at = ((index % count) + count) % count
  return questions[at]!
}

function themeOf(mode: 'light' | 'dark'): Record<string, string> {
  const tokens = mode === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value]))
}

export function LessonPlayer({
  problemId,
  questionIndex,
  onMoveOn,
}: {
  problemId: string
  questionIndex: number
  onMoveOn: (reading: ProblemReading) => void
}) {
  const [mode, setMode] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )

  useEffect(() => {
    const root = document.documentElement
    const read = () => setMode(root.dataset.theme === 'dark' ? 'dark' : 'light')
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  return (
    <div className="sx sx-lesson-player" style={themeOf(mode)} data-testid="lesson-player">
      <Player
        key={problemId}
        part={chooseOnePart}
        input={lessonQuestion(questionIndex)}
        id={problemId}
        onMoveOn={onMoveOn}
      />
    </div>
  )
}
