// Long answers. One that takes too many lines ends in dots and has a button of its own, which opens it large in the
// shared Sheet. The button never picks: picking is the tile's, and the one key in the window's.
import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react'
import { Maximize2 } from 'lucide-react'
import { Key } from '../../../ui/key'
import { Sheet } from '../../../ui/sheet'
import { usePhone } from '../../../ui/useMedia'
import type { TileLook } from './AnswerTile'
import { codeLines, cuts, cutTo, unitsOf, type Laid } from './cutAnswers'
import { softened } from './longWords'
import { Rich } from './Rich'
import { Sign } from './Sign'

/** The lines an answer may have before it is cut. */
const LINES = { phone: 3, desk: 3 }
/** Lines of code are short, and two of them say little. */
const CODE_LINES = 5
/** And on a phone's fullest page, where `fit.ts` asks for it. */
const FEWEST = 2
const DOTS = 1.1

const TITLES: Partial<Record<TileLook, string>> = { right: 'Right Answer', shown: 'The Answer', again: 'Not This One', tried: 'Already Tried' }

/** The line each word ends on. A tall formula makes a line taller, so lines are told by where words start again. */
function lay(words: HTMLElement, units: string[]): Laid {
  const box = words.getBoundingClientRect()
  const dots = parseFloat(getComputedStyle(words).fontSize) * DOTS
  const line: number[] = []
  const roomy: boolean[] = []
  let at = 1
  let right = -Infinity
  let bottom = -Infinity
  for (const [i, unit] of words.querySelectorAll('[data-unit]').entries()) {
    const ends = units[i - 1]?.split('\n').length ?? 1
    if (ends > 1) { at += ends - 1; right = -Infinity }
    for (const part of unit.getClientRects()) {
      if (!part.width) continue
      if (part.left < right - 1 && part.bottom > bottom + 2) at += 1
      if (part.right > right || part.bottom > bottom + 2) right = part.right
      bottom = Math.max(bottom, part.bottom)
    }
    line.push(at)
    roomy.push(right + dots <= box.right)
  }
  return { units, line, roomy }
}

export interface LongAnswers {
  /** What is drawn in the tile, the whole answer or as much of it as fits. */
  words(index: number): ReactNode
  isCut(index: number): boolean
  open(index: number): void
  window: ReactNode
}

/** `group` holds the tiles, each with its words in `[data-answer="0"]` and so on. */
export function useLongAnswers(
  { answers: written, group, lookOf, onPick, lines = LINES, narrow }: {
    answers: readonly string[]
    group: RefObject<HTMLElement | null>
    lookOf: (index: number) => TileLook | undefined
    /** Picks an answer from its window. Left out where nothing can be picked. */
    onPick?: (index: number) => void
    lines?: typeof LINES
    /** Two stand side by side on a phone, so long words break sooner. */
    narrow?: boolean
  },
): LongAnswers {
  const phone = usePhone()
  const answers = written.map(answer => softened(codeLines(answer), phone && narrow ? 'narrow' : 'wide'))
  const most = answers.some(answer => /`\n/.test(answer)) ? CODE_LINES : phone ? lines.phone : lines.desk
  const key = `${most}\n${answers.join('\n')}`
  const [laid, setLaid] = useState<{ key: string; width: number; cut: (number | null)[]; short: (number | null)[] } | null>(null)
  const [opened, setOpened] = useState<number | null>(null)
  const [last, setLast] = useState(0)
  const cut = laid?.key === key ? laid.cut : null

  // Every answer is drawn whole, measured and cut before anything is painted.
  useLayoutEffect(() => {
    const root = group.current
    if (cut || !root) return
    const tiles = answers.map((answer, i) => ({ units: unitsOf(answer), words: root.querySelector<HTMLElement>(`[data-answer="${i}"]`) }))
    if (tiles.some(tile => !tile.words)) return
    const layAll = () => tiles.map(tile => lay(tile.words!, tile.units))
    const whole = layAll()
    // A cut answer gives up some width to its button, so its lines are read again as they will stand.
    root.dataset.measuring = ''
    const beside = layAll()
    delete root.dataset.measuring
    setLaid({ key, width: root.offsetWidth, cut: cuts(whole, beside, most), short: phone && most === LINES.phone ? cuts(whole, beside, FEWEST) : [] })
  })
  useLayoutEffect(() => {
    const root = group.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => setLaid(before => (before && before.width !== root.offsetWidth ? null : before)))
    watch.observe(root)
    let here = true
    if (document.fonts?.status === 'loading') void document.fonts.ready.then(() => { if (here) setLaid(null) })
    return () => { here = false; watch.disconnect() }
  }, [group])

  const shownLook = lookOf(last)
  const text = answers[last] ?? ''
  const settled = shownLook !== undefined && shownLook !== 'picked'
  return {
    isCut: index => cut?.[index] != null,
    open(index) { setLast(index); setOpened(index) },
    words(index) {
      const answer = answers[index]!
      const count = cut?.[index]
      const short = laid?.short[index]
      if (count != null) return short != null && short < count
        ? <><span className="sx-answer-short"><Rich text={cutTo(answer, short)} full /></span><span className="sx-answer-usual"><Rich text={cutTo(answer, count)} full /></span></>
        : <Rich text={cutTo(answer, count)} full />
      // Without a measure yet, each word is marked so its line can be read.
      if (!cut) return unitsOf(answer).map((unit, i) => <span key={i} data-unit=""><Rich text={unit} full /></span>)
      return <Rich text={answer} full />
    },
    window: answers.length ? (
      <Sheet
        open={opened !== null}
        onClose={() => setOpened(null)}
        title={(shownLook && TITLES[shownLook]) || 'Answer'}
        width="large"
        from={() => group.current?.querySelector(`[data-answer="${last}"]`)?.closest('.sx-page-choice') ?? null}
        testId="full-answer"
        footer={onPick && !settled ? (
          <Key data-testid="full-answer-choose" onClick={() => { onPick(last); setOpened(null) }}>Choose This Answer</Key>
        ) : undefined}
      >
        <div className="sx-answer-large" data-look={shownLook} data-read={text.length > 220 || undefined}>
          {shownLook === 'right' || shownLook === 'shown' ? <Sign of="tick" /> : shownLook === 'again' || shownLook === 'tried' ? <Sign of="cross" /> : null}
          <p><Rich text={text} full /></p>
        </div>
      </Sheet>
    ) : null,
  }
}

export function OpenAnswer({ onOpen, describedBy }: { onOpen: () => void; describedBy?: string }) {
  return (
    <button type="button" className="sx-answer-open" aria-label="Open Full Answer" aria-describedby={describedBy} data-testid="open-full-answer" onClick={onOpen}>
      <Maximize2 aria-hidden="true" />
    </button>
  )
}
