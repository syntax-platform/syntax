// The product study's question parts (lesson/parts), offered to courses as page kinds. Each part is
// declared once, in its own declaration file; this file only reads that declaration into the course
// core's shape, so the checker, the JSON Schema and the kind reference all come from the same place.
//
// A part judges its own answer. In the lesson shell there is still one main button: the part's own
// bar is hidden, and the shell's Check and Try Again drive the part through its handle.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MutableRefObject } from 'react'
import { z } from 'zod'
import type { KindDeclaration, PageDoc } from '@syntax-platform/course'
import { buildFromTilesPart } from '../lesson/parts/build-from-tiles'
import type { Kind } from '../lesson/parts/core/contract'
import type { ProblemReading } from '../lesson/parts/core/problem'
import { dark, light } from '../lesson/parts/core/tokens'
import type { Part } from '../lesson/parts/core/view'
import { keypadPart } from '../lesson/parts/keypad'
import { Player, type ProblemHandle } from '../lesson/parts/player/Player'
import { workedKeypad } from '../lesson/parts/worked/keypad'
import { workedTiles } from '../lesson/parts/worked/tiles'
import type { PageDriver, PageEvaluation } from './pageTypes'
import '../lesson/parts/core/base.css'
import '../lesson/parts/player/player.css'
import '../lesson/parts/build-from-tiles/tiles.css'
import '../lesson/parts/keypad/keypad.css'
import 'katex/dist/katex.min.css'

export type PageDriverRef = MutableRefObject<PageDriver | null>

// Parts are generic over their own input and state; the course page holds them as plain data.
type AnyPart = Part<any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

interface PartPageKind {
  /** The name a course page uses in its `kind` field. */
  kind: string
  part: AnyPart
  /** A complete, worked-out input: the reference example and the start of a new page. */
  example: unknown
}

const PART_PAGE_KINDS: readonly PartPageKind[] = [
  { kind: 'keypad', part: keypadPart as AnyPart, example: workedKeypad[0]!.input },
  { kind: 'build-from-tiles', part: buildFromTilesPart as AnyPart, example: workedTiles[0]!.input },
]

const NOT_WORKED =
  'This question has not been worked out. A keypad or tiles page carries its worked answer ("worked"), made by the checker that has the maths library. Run the question through that checker and paste its output here; never write "worked" by hand.'

/**
 * The input a course page carries: what the author wrote plus "worked", the answer the checker
 * worked out. The site has no maths library, so it checks the fields an author writes and that
 * "worked" is there; working it out again is the checker's job, not the page's.
 */
function playedInput(authorInput: z.ZodType): z.ZodType {
  const inner = (authorInput as unknown as { in?: { shape?: z.ZodRawShape } }).in
  const shape = inner?.shape
  const worked = z.record(z.string(), z.unknown(), { error: NOT_WORKED })
  if (!shape) return z.looseObject({ worked })
  return z.strictObject({ ...shape, worked })
}

function declarationOf({ kind, part, example }: PartPageKind): KindDeclaration {
  const source = part.kind as Kind<unknown, unknown>
  return {
    kind,
    purpose: source.purpose,
    input: playedInput(source.input as z.ZodType) as KindDeclaration['input'],
    example,
    advice: [...source.notes.use, ...source.notes.avoid],
  }
}

/** The part kinds, in the course core's shape, for the site's kind registry. */
export function partKindDeclarations(): KindDeclaration[] {
  return PART_PAGE_KINDS.map(declarationOf)
}

export function partFor(kind: string): AnyPart | null {
  return PART_PAGE_KINDS.find(entry => entry.kind === kind)?.part ?? null
}

export function partPageKinds(): string[] {
  return PART_PAGE_KINDS.map(entry => entry.kind)
}

/** How a part's standing reads as the shell's evaluation. A shown answer lets the learner move on. */
export function evaluationOf(reading: ProblemReading): PageEvaluation {
  if (reading.standing === 'right' || reading.standing === 'shown' || reading.standing === 'wrong-final') return 'correct'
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
  onReading(evaluation: PageEvaluation, canCheck: boolean): void
}

export function PartPage({ page, part, driver, onReading }: PartPageProps) {
  const mode = useThemeMode()
  const handle = useRef<ProblemHandle | null>(null)
  const report = useRef(onReading)
  report.current = onReading

  const tell = useCallback((reading: ProblemReading) => {
    report.current(evaluationOf(reading), reading.canCheck)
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
