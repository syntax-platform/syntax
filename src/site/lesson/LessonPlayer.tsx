// The player from the product study, mounted on a lesson. Source and what is still owed: plan/design/lesson-player.md.
import { useEffect, useState } from 'react'
import { buildFromTilesPart } from './parts/build-from-tiles'
import { ChooseOneInput, chooseOnePart, examples } from './parts/choose-one'
import type { ProblemReading } from './parts/core/problem'
import { dark, light } from './parts/core/tokens'
import { keypadPart } from './parts/keypad'
import { Player } from './parts/player/Player'
import { workedKeypad } from './parts/worked/keypad'
import { workedTiles } from './parts/worked/tiles'
import './parts/core/base.css'
import './parts/player/player.css'
import './parts/choose-one/choose-one.css'
import './parts/build-from-tiles/tiles.css'
import './parts/keypad/keypad.css'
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

function at<T>(rows: readonly T[], index: number): T {
  const count = rows.length
  return rows[((index % count) + count) % count]!
}

/** Lessons take turns: a choice, then tiles, then the keypad. Each uses the study's own questions. */
function pieceAt(index: number) {
  const turn = ((index % 3) + 3) % 3
  const n = Math.floor(Math.max(0, index) / 3)
  if (turn === 1) return { kind: 'tiles' as const, input: at(workedTiles, n).input }
  if (turn === 2) return { kind: 'keypad' as const, input: at(workedKeypad, n).input }
  return { kind: 'choose-one' as const, input: at(questions, n) }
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

  const piece = pieceAt(questionIndex)
  return (
    <div className="sx sx-lesson-player" style={themeOf(mode)} data-testid="lesson-player" data-kind={piece.kind}>
      {piece.kind === 'tiles' ? (
        <Player key={problemId} part={buildFromTilesPart} input={piece.input} id={problemId} onMoveOn={onMoveOn} />
      ) : piece.kind === 'keypad' ? (
        <Player key={problemId} part={keypadPart} input={piece.input} id={problemId} onMoveOn={onMoveOn} />
      ) : (
        <Player key={problemId} part={chooseOnePart} input={piece.input} id={problemId} onMoveOn={onMoveOn} />
      )}
    </div>
  )
}
