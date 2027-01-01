// The paper: the plan, then lines of maths, words and drawings in any order.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, MoreVertical, PenLine, Trash2, Type } from 'lucide-react'
import { logInfo } from '../core/log'
import { MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../ui/menu'
import { useMedia } from '../ui/useMedia'
import { Drawing } from './drawing/Drawing'
import { MathsLine, type LineHandle } from '../lesson/parts/maths/MathsLine'
import { MathsPad } from '../lesson/parts/maths/MathsPad'
import { isBlank, moveBy, newBlock, putAfter, type Block, type BlockKind, type Ground } from './model'
import { Plan } from './Plan'
import type { SetTools, Tools } from './tools'
import type { PaperWork } from './usePaper'
import { Words, type WordsHandle } from './Words'

const KIND_WORDS: Record<BlockKind, string> = { maths: 'Maths', words: 'Words', drawing: 'Drawing' }
const GROUND_WORDS: [Ground, string][] = [['grid', 'Grid'], ['lines', 'Lines'], ['plain', 'Plain']]
/** What a line of working uses most, and everything else a keyboard lacks. */
const SIGNS = [['fraction', 'squared', 'root', '×']]
const MORE = [['power', 'low', '÷', '±', '≠', '≤', '≥'], ['sin', 'cos', 'tan', 'π', 'θ', '°'], ['△', '∠', '⊥', '∥', '∴']]
const MathsSign = () => <span className="sx-asg-sign" aria-hidden="true">√x</span>

export function PaperView({ work: { paper, change }, tools, setTools, phone }: {
  work: PaperWork
  tools: Tools
  setTools: SetTools
  /** The question and the paper are seen one at a time, and an open drawing has the paper to itself. */
  phone: boolean
}) {
  const { blocks } = paper
  const hand = useMedia('(pointer: coarse)')
  const [active, setActive] = useState<string | null>(null)
  const [low, setLow] = useState(false)
  /** The cursor is in a fraction, a power or a root. */
  const [inside, setInside] = useState(false)
  const [menu, setMenu] = useState<string | null>(null)
  const [wanted, setWanted] = useState<string | null>(null)
  const [dock, setDock] = useState<HTMLDivElement | null>(null)
  /** Beside a keyboard the tools of a drawing stand at the drawing. */
  const [beside, setBeside] = useState<HTMLDivElement | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const lines = useRef(new Map<string, LineHandle | WordsHandle>())
  const now = blocks.find(block => block.id === active) ?? null

  useEffect(() => {
    if (wanted === null) return
    lines.current.get(wanted)?.focus()
    document.getElementById(`block-${wanted}`)?.scrollIntoView({ block: 'nearest' })
    setWanted(null)
  }, [wanted])
  // The keys come up under a line that is being typed in, which must not hide it.
  const showActive = useCallback(() => { if (active) document.getElementById(`block-${active}`)?.scrollIntoView({ block: 'nearest' }) }, [active])
  useEffect(showActive, [showActive])

  const setBlock = useCallback(<B extends Block>(id: string, next: (block: B) => B, tag?: string) =>
    change(paper => ({ ...paper, blocks: paper.blocks.map(block => (block.id === id ? next(block as B) : block)) }), tag), [change])
  const add = (kind: BlockKind, after: string | null) => {
    // An empty line at the foot is not left behind over what is put in instead of it.
    const last = blocks.at(-1)
    const instead = after === null && last && last.kind !== 'drawing' && isBlank(last) ? last : null
    if (instead?.kind === kind) return setWanted(instead.id)
    const block = newBlock(kind, phone)
    change(paper => ({ ...paper, blocks: instead ? paper.blocks.map(one => (one.id === instead.id ? block : one)) : putAfter(paper.blocks, after, block) }))
    setActive(block.id)
    setLow(false)
    setWanted(block.id)
    logInfo('assignments', 'assignments.block_added', `Added ${KIND_WORDS[kind].toLowerCase()} to the paper.`, { kind })
  }
  const remove = (id: string) => {
    change(paper => {
      const left = paper.blocks.filter(block => block.id !== id)
      return { ...paper, blocks: left.length ? left : [newBlock('maths')] }
    })
    setActive(null)
  }
  /** Delete in an empty line takes it away and goes on in the one before. */
  const giveUp = (id: string) => {
    const at = blocks.findIndex(block => block.id === id)
    if (blocks.length === 1) return
    remove(id)
    const to = blocks[at - 1] ?? blocks[at + 1]
    if (to && to.kind !== 'drawing') {
      setActive(to.id)
      setWanted(to.id)
    }
  }
  const step = (id: string, way: 1 | -1) => {
    const to = blocks[blocks.findIndex(block => block.id === id) + way]
    if (to && to.kind !== 'drawing') setWanted(to.id)
  }
  const rest = () => {
    setActive(null)
    setLow(false)
    if (document.activeElement instanceof HTMLElement && scroller.current?.contains(document.activeElement)) document.activeElement.blur()
  }
  const hold = (id: string) => (it: LineHandle | WordsHandle | null) => { if (it) lines.current.set(id, it); else lines.current.delete(id) }
  const byHand = hand || phone
  const pressOf = (id: string) => (key: string) => (lines.current.get(id) as LineHandle | undefined)?.press(key)
  const full = phone && now?.kind === 'drawing'

  const inner = (block: Block, i: number) => {
    const name = `${KIND_WORDS[block.kind]} ${blocks.slice(0, i + 1).filter(one => one.kind === block.kind).length}`
    const here = active === block.id
    const begin = () => { if (!here) { setActive(block.id); setLow(false) } }
    switch (block.kind) {
      case 'maths': return <>
        <MathsLine entry={block.entry} active={here} low={here && low} setLow={setLow} handle={hold(block.id)}
          placeholder={i === 0 ? (hand ? 'Press here to type maths' : 'Type your working, like y = 3/4 x + 2') : 'Maths'}
          onFocus={begin} onInside={setInside}
          onChange={entry => setBlock(block.id, was => ({ ...was, entry }) as Block, `maths-${block.id}`)}
          onEnter={() => add('maths', block.id)} onEmpty={() => giveUp(block.id)} onLeave={way => step(block.id, way)} />
        {here && !byHand ? <div className="sx-asg-keys"><MathsPad hand={false} signs={SIGNS} more={MORE} low={low} onPress={pressOf(block.id)} onHide={rest} /></div> : null}
      </>
      case 'words': return (
        <Words value={block.text} label={name} placeholder="Write a sentence, like a reason or a final answer" testId="words-line" handle={hold(block.id)}
          onFocus={begin}
          onChange={text => setBlock(block.id, was => ({ ...was, text }) as Block, `words-${block.id}`)}
          onKeyDown={event => {
            if (event.key !== 'Backspace' || block.text) return
            event.preventDefault()
            giveUp(block.id)
          }} />
      )
      case 'drawing': return (
        <>
          <Drawing block={block} open={here} full={phone} tools={tools} setTools={setTools} dock={byHand ? dock : beside} scroller={scroller} label={name}
            onOpen={() => setActive(block.id)} onClose={rest} onChange={(next, tag) => setBlock(block.id, next, tag)} />
          {here && !byHand ? <div ref={setBeside} className="sx-asg-tools" /> : null}
        </>
      )
    }
  }

  return (
    <div className="sx-asg-paper" data-full={full || undefined}>
      <div className="sx-asg-room">
      <div ref={scroller} className="sx-asg-scroll" data-testid="paper"
        onPointerDown={event => {
          // The bare paper: whatever was being typed or drawn is put down.
          // The tools are drawn elsewhere, but their presses come by here too.
          if (event.target instanceof Element && scroller.current?.contains(event.target) && !event.target.closest('.sx-asg-block, .sx-asg-plan, .sx-asg-add, [role="menu"]')) rest()
        }}>
        <div className="sx-asg-sheet">
          <Plan paper={paper} change={change} onFocus={() => setActive(null)} />
          {blocks.map((block, i) => (
            <BlockRow key={block.id} block={block} open={active === block.id} menu={menu === block.id} onMenu={open => setMenu(open ? block.id : null)} name={KIND_WORDS[block.kind]}
              items={close => (
                <>
                  {block.kind === 'drawing' && (
                    <>
                      {GROUND_WORDS.map(([ground, word]) => (
                        <MenuRadioItem key={ground} checked={block.ground === ground} onSelect={close(() => setBlock(block.id, was => ({ ...was, ground }) as Block))}>{word}</MenuRadioItem>
                      ))}
                      <MenuSeparator />
                    </>
                  )}
                  <MenuItem icon={<ArrowUp size={18} />} disabled={i === 0} onSelect={close(() => change(paper => ({ ...paper, blocks: moveBy(paper.blocks, block.id, -1) })))}>Move Up</MenuItem>
                  <MenuItem icon={<ArrowDown size={18} />} disabled={i === blocks.length - 1} onSelect={close(() => change(paper => ({ ...paper, blocks: moveBy(paper.blocks, block.id, 1) })))}>Move Down</MenuItem>
                  <MenuSeparator />
                  <MenuItem icon={<Trash2 size={18} />} danger testId="block-delete" onSelect={close(() => remove(block.id))}>Delete</MenuItem>
                </>
              )}>
              {inner(block, i)}
            </BlockRow>
          ))}
          <div className="sx-asg-add" role="group" aria-label="Add to the paper">
            <button type="button" data-testid="add-maths" onClick={() => add('maths', null)}><MathsSign />Maths</button>
            <button type="button" data-testid="add-words" onClick={() => add('words', null)}><Type size={18} strokeWidth={2} aria-hidden="true" />Words</button>
            <button type="button" data-testid="add-drawing" onClick={() => add('drawing', null)}><PenLine size={18} strokeWidth={2} aria-hidden="true" />Drawing</button>
          </div>
        </div>
      </div>
      </div>
      <div ref={setDock} className="sx-asg-dock" data-up={(byHand && (now?.kind === 'maths' || now?.kind === 'drawing')) || undefined}>
        {now?.kind === 'maths' && byHand && <MathsPad hand low={low} next={inside ? 'on' : 'line'} onPress={pressOf(now.id)} onTurn={showActive} onHide={rest} />}
      </div>
    </div>
  )
}

function BlockRow({ block, open, menu, onMenu, name, items, children }: {
  block: Block
  open: boolean
  menu: boolean
  onMenu: (open: boolean) => void
  name: string
  items: (close: (act: () => void) => () => void) => ReactNode
  children: ReactNode
}) {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <div id={`block-${block.id}`} className="sx-asg-block" data-kind={block.kind} data-open={open || undefined} data-menu={menu || undefined}>
      <div className="sx-asg-inner">{children}</div>
      <div className="sx-asg-more">
        <button ref={button} type="button" aria-label={`${name}: more`} aria-haspopup="menu" aria-expanded={menu} data-testid="block-more" onClick={() => onMenu(!menu)}><MoreVertical size={18} aria-hidden="true" /></button>
        <MenuPanel open={menu} onClose={() => onMenu(false)} ariaLabel={name} anchorRef={button}>
          {items(act => () => { onMenu(false); act() })}
        </MenuPanel>
      </div>
    </div>
  )
}
