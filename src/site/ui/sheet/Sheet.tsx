import { createContext, startTransition, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { whenIdle } from '../../core/whenIdle'
import { useAsleep } from '../ready'
import { usePhone } from '../useMedia'
import { bringToFront, closeCard, forgetCard, holds, openCard, stackOf, usePile } from './pile'
import { holdPage, openerNow, pileHost } from './pileHost'
import { attach } from './pileMotion'
import { EndArrow } from './EndArrow'
import './sheet.css'

export interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  /** A few words beside the title, quieter than it. */
  note?: string
  description?: string
  testId?: string
  /**
   * On a desk, while it is open alone: 'square' for one about as tall as it is wide, whose rest scrolls (a maker, and low on a phone too), 'reading' for a sheet of words, 'wide' for a whole screen's worth, 'large' for one long answer, 'gallery' for wide
   * collections like Accolades, and 'side' for one that slides out from the top right. In a pile all are one size.
   */
  width?: 'normal' | 'square' | 'reading' | 'wide' | 'large' | 'gallery' | 'side'
  /** For a sheet whose choices show on the page behind it: it stands aside and the page stays bright. */
  aside?: boolean
  /**
   * A full window with content of its own, that someone goes back and forth between: it joins the stack. Anything else stands
   * over what is open and closes back to it. Which do is chosen in core/dev/popups.ts, and a test holds it.
   */
  stacks?: boolean
  /** What on the page it is the larger form of. On a computer it grows out of that and goes back into it. */
  from?: () => Element | null
  /** One that is opened often: made while nothing else is to be done and never taken apart, so a press only has to move it. */
  kept?: boolean
  /** A question to answer before anything else (ConfirmDialog). */
  question?: boolean
  /** The id of the words that say more than its title does. */
  describedById?: string
  /** What has focus as it opens. Otherwise the sheet itself, so no button looks chosen. */
  initialFocusRef?: RefObject<HTMLElement | null>
  /** Its keys, the main one last. They stay in view at the foot while what is over them scrolls. */
  footer?: ReactNode
  /** An arrow at the left of its foot, to the end of what scrolls and back. */
  arrow?: boolean
  /** What is in it begins at its very top, with a picture and a name of its own (What's New, a maker). Its title is only read out. */
  bare?: boolean
  children: ReactNode
}

/** The window this one is written inside of. */
const Inside = createContext<string | null>(null)

/**
 * The one pop-up of Syntax: a window on a computer, a swipe-down sheet on a phone. Those that `stacks` stand one step behind
 * one another when one is opened from the other. A place that opens one never has to know.
 */
export function Sheet(props: SheetProps) {
  const id = useId()
  const held = holds(usePile(), id)
  const [here, setHere] = useState(props.open)
  if (props.open && !here) setHere(true)
  const { kept } = props
  useEffect(() => (kept && import.meta.env.MODE !== 'test' ? whenIdle(() => startTransition(() => setHere(true))) : undefined), [kept])
  return here ? <Window {...props} id={id} held={held} gone={() => !kept && setHere(false)} /> : null
}

function Window({ id, held, gone, ...props }: SheetProps & { id: string; held: boolean; gone: () => void }) {
  const { open, onClose, width = 'normal', aside, stacks = false, question = false, bare, kept, from, testId, describedById, initialFocusRef, arrow } = props
  // What it last showed stays on it while it leaves.
  const last = useRef(props)
  if (open || held) last.current = props
  const { title, note, description, footer, children } = last.current

  const parent = useContext(Inside)
  const phone = usePhone()
  const pile = usePile()
  const behind = pile.some(card => card.id === id) && pile.at(-1)!.id !== id
  // On a phone, and under what does not stack, only the front one can be pressed.
  const swaps = behind && !phone && pile.at(-1)!.stacks
  const el = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const [left, setLeft] = useState(!open)
  const away = left && !open
  useAsleep(el, away && Boolean(kept))
  const opener = useRef<Element | null>(null)

  const now = useRef({ onClose, gone, from })
  now.current = { onClose, gone, from }
  useLayoutEffect(() => { if (open) holdPage(true) }, [open])
  useLayoutEffect(() => attach(id, el.current!, () => setLeft(true), () => now.current.from?.() ?? null), [id])
  useLayoutEffect(() => () => forgetCard(id), [id])
  useLayoutEffect(() => {
    if (!open) return
    setLeft(false)
    const from = openerNow()
    if (!el.current!.contains(from)) opener.current = from
    openCard({ id, stacks, question, parent, opener: opener.current, close: () => now.current.onClose() })
    ;(initialFocusRef?.current ?? el.current!.querySelector<HTMLElement>('[data-autofocus]') ?? el.current!).focus({ preventScroll: true })
    return () => closeCard(id)
    // Only opening and closing move it in the pile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, id])
  useEffect(() => {
    if (left && !open && !held) now.current.gone()
  }, [left, open, held])

  return createPortal(
    <div
      ref={el}
      className="sx-sheet"
      role={behind || away ? undefined : 'dialog'}
      aria-modal={!(behind || away) || undefined}
      aria-labelledby={behind ? undefined : titleId}
      aria-describedby={behind ? undefined : describedById ?? (description ? `${titleId}-more` : undefined)}
      tabIndex={-1}
      hidden={away && !kept}
      data-rests={(away && kept) || undefined}
      data-sheet-id={id}
      data-width={question ? undefined : width}
      data-stacks={stacks || undefined}
      data-side={width === 'side' || undefined}
      data-aside={aside || undefined}
      data-grows={from ? '' : undefined}
      data-behind={(behind && stacks && stackOf(pile).at(-1)?.id !== id) || undefined}
      data-bare={bare || undefined}
      data-sheet-mode={phone ? 'phone' : 'desk'}
      data-testid={testId}
    >
      <div className="sx-sheet-box">
        <div className="sx-sheet-inside" inert={behind}>
          <div className="sx-sheet-handle" data-testid="sheet-handle" />
          <div className="sx-sheet-part">
            <div className="sx-sheet-head">
              <h2 id={titleId} className="sx-sheet-title">{title}{note ? <> <span>{note}</span></> : null}</h2>
              <button type="button" className="sx-icon-btn sx-sheet-close" aria-label="Close" onClick={onClose}>
                <X size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            {description && <p id={`${titleId}-more`} className="sx-sr-only">{description}</p>}
            <div ref={scroller} className="sx-sheet-scroll">
              <div className="sx-sheet-body">
                <Inside value={id}>{children}</Inside>
              </div>
              {arrow && <div ref={end} />}
            </div>
            {footer && <div className="sx-sheet-foot">{arrow && <EndArrow scroller={scroller} end={end} />}{footer}</div>}
          </div>
        </div>
        {open && stacks && (
          <button
            type="button" className="sx-sheet-edge" disabled={!swaps} aria-hidden={!swaps || undefined}
            aria-label={`Bring ${title} to the Front`} onClick={() => bringToFront(id)}
          >
            {title}
          </button>
        )}
      </div>
    </div>,
    pileHost(),
  )
}
