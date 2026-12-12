// How this site draws the question parts (keypad, build-from-tiles) as course pages. Their kinds,
// checking and worked answers live in the course core (@syntax-platform/course/parts and /work);
// this file only pairs each page kind with its drawing.
//
// A part judges its own answer. In the lesson shell there is still one main button: the part's own
// bar is hidden, and the shell's Check and Try Again drive the part through its handle.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import type { PageDoc } from '@syntax-platform/course'
import { buildFromTilesPart } from '../lesson/parts/build-from-tiles'
import type { ProblemReading } from '../lesson/parts/core/problem'
import { dark, light } from '../lesson/parts/core/tokens'
import type { Part } from '../lesson/parts/core/view'
import { keypadPart } from '../lesson/parts/keypad'
import { Player, type ProblemHandle } from '../lesson/parts/player/Player'
import type { PageDriver, PageEvaluation } from './pageTypes'
import '../lesson/parts/core/base.css'
import '../lesson/parts/player/player.css'
import '../lesson/parts/build-from-tiles/tiles.css'
import '../lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'

export type PageDriverRef = MutableRefObject<PageDriver | null>

// Parts are generic over their own input and state; the course page holds them as plain data.
type AnyPart = Part<any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/** Each page kind the core declares as a part, and the drawing that plays it here. */
const PART_VIEWS: Readonly<Record<string, AnyPart>> = {
  keypad: keypadPart as AnyPart,
  'build-from-tiles': buildFromTilesPart as AnyPart,
}

export function partFor(kind: string): AnyPart | null {
  return PART_VIEWS[kind] ?? null
}

export function partPageKinds(): string[] {
  return Object.keys(PART_VIEWS)
}

/** How a part's standing reads as the shell's evaluation. A shown answer is not a right answer. */
export function evaluationOf(reading: ProblemReading): PageEvaluation {
  if (reading.standing === 'right') return 'correct'
  if (reading.standing === 'shown' || reading.standing === 'wrong-final') return 'revealed'
  if (reading.standing === 'wrong-retry') return 'incorrect-retry'
  return 'unsubmitted'
}

function useThemeMode(): 'light' | 'dark' {
  const [mode, setMode] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  )
  useEffect(() => {
    const root = document.documentElement
    const read = () => setMode(root.dataset.theme === 'dark' ? 'dark' : 'light')
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  return mode
}

function themeOf(mode: 'light' | 'dark'): CSSProperties {
  const tokens = mode === 'dark' ? dark : light
  return Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--${name}`, value])) as CSSProperties
}

export interface PartPageProps {
  page: PageDoc
  part: AnyPart
  driver: PageDriverRef | undefined
  onReading(evaluation: PageEvaluation, canCheck: boolean, note: string | null): void
}

export function PartPage({ page, part, driver, onReading }: PartPageProps) {
  const mode = useThemeMode()
  const handle = useRef<ProblemHandle | null>(null)
  const report = useRef(onReading)
  report.current = onReading

  const tell = useCallback((reading: ProblemReading) => {
    report.current(evaluationOf(reading), reading.canCheck, reading.feedback)
  }, [])

  const handleRef = useCallback(
    (next: ProblemHandle | null) => {
      handle.current = next
      if (next) tell(next.read())
    },
    [tell],
  )

  useEffect(() => {
    if (!driver) return
    driver.current = {
      check: () => {
        handle.current?.act({ action: 'check' })
      },
      retry: () => {
        handle.current?.act({ action: 'another-try' })
      },
      showAnswer: () => {
        handle.current?.act({ action: 'show-answer' })
      },
      read: () => {
        const now = handle.current?.read()
        if (!now) return null
        return { standing: now.standing, canCheck: now.canCheck, note: now.feedback }
      },
    }
    return () => {
      driver.current = null
    }
  }, [driver])

  return (
    <div className="sx sx-page-part" style={themeOf(mode)} data-testid={`page-${page.kind}`}>
      <Player key={page.id} part={part} input={page.input as never} id={page.id} bar={false} onChange={tell} handleRef={handleRef} />
    </div>
  )
}
