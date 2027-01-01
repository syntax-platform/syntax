// The paper a learner works on by hand, in every lesson that has one. tldraw keeps the ink; the tools over it are ours. tldraw's own
// mark stays in sight: its licence asks for that, and nothing here may hide it (THIRD-PARTY-NOTICES.md).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import {
  DefaultColorStyle, DefaultDashStyle, DefaultSizeStyle, DrawShapeTool, DrawShapeUtil, EraserTool, HandTool, HighlightShapeTool, HighlightShapeUtil, LineShapeTool, LineShapeUtil,
  SelectTool, TldrawEditor, TldrawHandles, TldrawScribble, DefaultSelectionForeground, registerDefaultSideEffects, useEditor, useTldrawUser, useValue, type Editor, type TLCameraOptions, type TLComponents,
} from 'tldraw'
import 'tldraw/tldraw.css'
import { Check, ChevronDown, Eraser, FileText, Hand, Highlighter, Maximize2, Minimize2, Minus, MousePointer2, PenLine, Redo2, Trash2, Undo2 } from 'lucide-react'
import { paperKey } from '../../../core/storage/papers'
import { MenuGroupLabel, MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../../../ui/menu'
import { useTip } from '../../../ui/tip/useTip'
import './paper.css'

const SHAPES = [DrawShapeUtil, HighlightShapeUtil, LineShapeUtil]
/** tldraw starts its page again whenever one of these is a new list. */
const BINDINGS: [] = []
const TOOLS = [SelectTool, HandTool, DrawShapeTool, HighlightShapeTool, LineShapeTool, EraserTool]
const PENS = [
  { id: 'draw', label: 'Pen', key: 'p', Icon: PenLine },
  { id: 'highlight', label: 'Highlighter', key: 'h', Icon: Highlighter },
  { id: 'line', label: 'Line', key: 'l', Icon: Minus },
  { id: 'eraser', label: 'Eraser', key: 'e', Icon: Eraser },
  { id: 'select', label: 'Move', key: 'v', Icon: MousePointer2 },
] as const
type Pen = (typeof PENS)[number]['id']
/** What a phone has room for at its foot, each with its word. */
const AT_FOOT: readonly Pen[] = ['draw', 'line', 'eraser']
const INKS = [{ id: 'black', label: 'Black' }, { id: 'blue', label: 'Blue' }, { id: 'red', label: 'Red' }, { id: 'green', label: 'Green' }] as const
type Ink = (typeof INKS)[number]['id']
const NIBS = [{ id: 's', label: 'Fine' }, { id: 'm', label: 'Medium' }, { id: 'l', label: 'Bold' }] as const
type Nib = (typeof NIBS)[number]['id']
type Ruling = 'grid' | 'lines' | 'dots' | 'blank'
const RULINGS: readonly { id: Ruling; label: string }[] = [{ id: 'grid', label: 'Squares' }, { id: 'lines', label: 'Lines' }, { id: 'dots', label: 'Dots' }, { id: 'blank', label: 'Blank' }]

/** How wide the sheet is in its own units. The window always shows all of it, so no ink is ever cut off at a side. A hand writes as
 *  large on a phone as on a desk, so a phone's sheet has half as many; its screen says which it is, whichever way it is held. */
const WIDE = Math.min(window.screen.width, window.screen.height) < 600 ? 420 : 840
const cameraFor = (high: number): TLCameraOptions => ({
  isLocked: false, wheelBehavior: 'pan', panSpeed: 1, zoomSpeed: 1, zoomSteps: [1, 1.5, 2, 3],
  constraints: { bounds: { x: 0, y: 0, w: WIDE, h: high }, padding: { x: 0, y: 0 }, origin: { x: 0.5, y: 0 }, initialZoom: 'fit-x', baseZoom: 'fit-x', behavior: { x: 'contain', y: 'inside' } },
})

const themeNow = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
function onTheme(told: () => void) {
  const watch = new MutationObserver(told)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => watch.disconnect()
}

/** The ruling moves and grows with the ink on it. */
function Ground() {
  const editor = useEditor()
  const { x, y, z } = useValue('camera', () => editor.getCamera(), [editor])
  const step = 28 * z
  return <div className="sx-paper-ground" style={{ backgroundSize: `${step}px ${step}px`, backgroundPosition: `${x * z}px ${y * z}px` }} />
}
const PARTS: TLComponents = { Background: Ground, Scribble: TldrawScribble, Handles: TldrawHandles, SelectionForeground: DefaultSelectionForeground, Grid: null, LoadingScreen: null }

export interface PaperProps {
  /** Its course, lesson and page. With none, nothing is kept. */
  id: string | null
  /** On a phone its tools stand at its foot, each with its word. */
  foot?: boolean
  /** On a phone it is only looked at until it is opened over the whole screen. */
  shut?: boolean
  onOpen?: () => void
  onDone?: () => void
  /** It has the whole window, and what was asked stands in its bar. */
  filled?: boolean
  onFill?: () => void
  asked?: ReactNode
  onDrawn?: (drawn: boolean) => void
}

export default function Paper({ id, foot = false, shut = false, onOpen, onDone, filled = false, onFill, asked, onDrawn }: PaperProps) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [pen, setPen] = useState<Pen>('draw')
  const [ink, setInk] = useState<Ink>('black')
  const [nib, setNib] = useState<Nib>('s')
  const [ruling, setRuling] = useState<Ruling>('grid')
  const box = useRef<HTMLDivElement>(null)
  const theme = useSyncExternalStore(onTheme, themeNow)
  const user = useTldrawUser({ userPreferences: useMemo(() => ({ id: 'syntax', colorScheme: theme, isSnapMode: false, animationSpeed: 0 }) as const, [theme]), setUserPreferences: useCallback(() => {}, []) })
  const camera = useMemo(() => cameraFor(WIDE), [])

  const begin = useCallback((made: Editor) => {
    const off = registerDefaultSideEffects(made)
    made.setStyleForNextShapes(DefaultColorStyle, 'black')
    made.setStyleForNextShapes(DefaultSizeStyle, 's')
    made.setStyleForNextShapes(DefaultDashStyle, 'draw')
    // A tool stays in the hand until another is taken.
    made.updateInstanceState({ isToolLocked: true })
    made.setCurrentTool('draw')
    setEditor(made)
    return off
  }, [])

  // The sheet is as wide as its window whatever that is, and there is always an empty screen under the last line.
  useEffect(() => {
    const el = box.current
    if (!editor || !el) return
    let zoomed = 1, wide = 0, at = { x: 0, y: 0 }
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = el
      if (w < 40 || h < 40) return
      const base = w / WIDE, was = at
      const last = editor.getCurrentPageBounds()?.maxY ?? 0
      editor.setCameraOptions(cameraFor(Math.max(h / base, last + (h / base) * 0.7)))
      editor.updateViewportScreenBounds(el)
      if (w !== wide) {
        editor.setCamera({ ...was, z: base * zoomed }, { immediate: true })
      }
      wide = w
      at = { x: editor.getCamera().x, y: editor.getCamera().y }
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    // Where the learner is on the sheet and how close, and not what tldraw does by itself when its window grows.
    const near = editor.sideEffects.registerAfterChangeHandler('camera', (_, next) => { if (!wide || el.clientWidth !== wide) return; zoomed = Math.max(1, next.z / (wide / WIDE)); at = { x: next.x, y: next.y } })
    const off = editor.store.listen(fit, { source: 'user', scope: 'document' })
    return () => { watch.disconnect(); near(); off() }
  }, [editor])

  const take = (next: Pen) => {
    setPen(next)
    if (!editor) return
    editor.selectNone()
    // A highlighter is yellow, whatever the pencil writes in.
    editor.setStyleForNextShapes(DefaultColorStyle, next === 'highlight' ? 'yellow' : ink)
    editor.setCurrentTool(next)
  }
  /** A new colour or width goes to the pen, or to what is picked up. */
  const dip = (next: { ink?: Ink; nib?: Nib }) => {
    if (next.ink) setInk(next.ink)
    if (next.nib) setNib(next.nib)
    if (!editor) return
    if (next.ink) editor.setStyleForNextShapes(DefaultColorStyle, next.ink)
    if (next.nib) editor.setStyleForNextShapes(DefaultSizeStyle, next.nib)
    if (pen === 'select') {
      if (next.ink) editor.setStyleForSelectedShapes(DefaultColorStyle, next.ink)
      if (next.nib) editor.setStyleForSelectedShapes(DefaultSizeStyle, next.nib)
    } else if (pen !== 'line') { setPen('draw'); editor.setCurrentTool('draw') }
  }
  const undoes = useValue('undoes', () => editor?.getCanUndo() ?? false, [editor])
  const redoes = useValue('redoes', () => editor?.getCanRedo() ?? false, [editor])
  const drawn = useValue('drawn', () => (editor?.getCurrentPageShapeIds().size ?? 0) > 0, [editor])

  const stylus = useValue('stylus', () => editor?.getInstanceState().isPenMode ?? false, [editor])
  useEffect(() => { if (editor) onDrawn?.(drawn) }, [editor, drawn]) // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (event: KeyboardEvent) => {
    if (shut) return
    const key = event.key.toLowerCase()
    if ((event.metaKey || event.ctrlKey) && key === 'z') {
      event.preventDefault()
      event.stopPropagation()
      if (event.shiftKey) editor?.redo()
      else editor?.undo()
    } else if ((key === 'backspace' || key === 'delete') && pen === 'select' && editor?.getSelectedShapeIds().length) {
      event.preventDefault()
      event.stopPropagation()
      editor.deleteShapes(editor.getSelectedShapeIds())
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      const next = PENS.find(each => each.key === key)
      if (!next) return
      event.preventDefault()
      event.stopPropagation()
      take(next.id)
    }
  }
  const clear = () => {
    if (!editor) return
    editor.markHistoryStoppingPoint('clear')
    editor.deleteShapes([...editor.getCurrentPageShapeIds()])
  }

  const finger = () => editor?.updateInstanceState({ isPenMode: false })

  return (
    <div className="sx-paper" data-ruling={ruling} data-pen={pen} data-foot={foot || undefined} data-shut={shut || undefined} onKeyDown={onKeyDown}>
      {foot ? null : (
        <Bar start={filled && asked ? <span className="sx-paper-asked">{asked}</span> : <Kind ruling={ruling} onRuling={setRuling} drawn={drawn} onClear={clear} />}
          end={<>
            {stylus ? <Tool label="Draw With a Finger" id="finger" onPress={finger}><Hand /></Tool> : null}
            <Tool label="Undo" id="undo" off={!undoes} onPress={() => editor?.undo()}><Undo2 /></Tool>
            <Tool label="Redo" id="redo" off={!redoes} onPress={() => editor?.redo()}><Redo2 /></Tool>
            {onFill ? <Tool label={filled ? 'Show the Question' : 'Full Screen'} id="fill" onPress={onFill}>{filled ? <Minimize2 /> : <Maximize2 />}</Tool> : null}
          </>}>
          <div className="sx-paper-set" role="radiogroup" aria-label="Tool">
            {PENS.map(({ id: each, label, key, Icon }) => (
              <button key={each} type="button" role="radio" aria-checked={pen === each} className="sx-paper-tool" aria-label={label} aria-keyshortcuts={key} data-tool={each} data-testid={`paper-${each}`} onClick={() => take(each)}><Icon aria-hidden="true" /></button>
            ))}
          </div>
          <InkWell ink={ink} nib={nib} onDip={dip} />
        </Bar>
      )}
      <div ref={box} className="sx-paper-sheet" data-testid="paper-sheet">
        <TldrawEditor persistenceKey={id === null ? undefined : paperKey(id)} shapeUtils={SHAPES} bindingUtils={BINDINGS} tools={TOOLS} components={PARTS} initialState="select" cameraOptions={camera} user={user} autoFocus={false} onMount={begin} />
        {editor && !drawn && !foot ? <span className="sx-paper-here" aria-hidden="true">Work It Out Here</span> : null}
        {shut ? <button type="button" className="sx-paper-open" aria-label="Work It Out Here" data-testid="paper-open" onClick={onOpen}>{editor && !drawn ? <span className="sx-paper-here">Work It Out Here</span> : null}</button> : null}
      </div>
      {foot && !shut ? (
        <div className="sx-paper-foot" role="toolbar" aria-label="Drawing Tools">
          {PENS.filter(each => AT_FOOT.includes(each.id)).map(({ id: each, label, Icon }) => each === 'draw'
            ? <InkWell key={each} word ink={ink} nib={nib} inHand={pen === 'draw'} onTake={() => take('draw')} onDip={dip} />
            : <FootKey key={each} word={label} id={each} pressed={pen === each} onPress={() => take(each)}><Icon data-tool={each} /></FootKey>)}
          {stylus ? <FootKey word="Finger" id="finger" onPress={finger}><Hand /></FootKey> : null}
          <FootKey word="Undo" id="undo" off={!undoes} onPress={() => editor?.undo()}><Undo2 /></FootKey>
          <FootKey word="Clear" id="clear" off={!drawn} onPress={clear}><Trash2 /></FootKey>
          <FootKey word="Done" id="done" onPress={() => onDone?.()}><Check /></FootKey>
        </div>
      ) : null}
    </div>
  )
}

function Bar({ start, end, children }: { start: ReactNode; end: ReactNode; children: ReactNode }) {
  const { onTip, tip } = useTip({ below: true })
  return (
    <header className="sx-paper-tools" role="toolbar" aria-label="Drawing Tools" {...onTip}>
      <div className="sx-paper-start">{start}</div>
      <div className="sx-paper-strip">{children}</div>
      <div className="sx-paper-set sx-paper-end">{end}</div>
      {tip}
    </header>
  )
}
function Tool({ label, id, off = false, onPress, children }: { label: string; id: string; off?: boolean; onPress: () => void; children: ReactNode }) {
  return <button type="button" className="sx-paper-tool" aria-label={label} disabled={off} data-testid={`paper-${id}`} onClick={onPress}>{children}</button>
}
function FootKey({ word, id, pressed, off = false, onPress, children }: { word: string; id: string; pressed?: boolean; off?: boolean; onPress: () => void; children: ReactNode }) {
  return <button type="button" className="sx-paper-key" aria-pressed={pressed} aria-disabled={off || undefined} data-testid={`paper-${id}`} onClick={() => { if (!off) onPress() }}>{children}<span>{word}</span></button>
}

/** The colour and the width of the pen. On a phone it is the pen itself, pressed once more. */
function InkWell({ ink, nib, word = false, inHand = false, onTake, onDip }: { ink: Ink; nib: Nib; word?: boolean; inHand?: boolean; onTake?: () => void; onDip: (next: { ink?: Ink; nib?: Nib }) => void }) {
  const [open, setOpen] = useState(false)
  const key = useRef<HTMLButtonElement>(null)
  const more = { ref: key, type: 'button' as const, 'aria-haspopup': 'menu' as const, 'aria-expanded': open }
  return (
    <span className="sx-paper-well">
      {word ? (
        <button {...more} className="sx-paper-key" aria-pressed={inHand} data-testid="paper-draw" onClick={() => (inHand ? setOpen(!open) : onTake?.())}>
          <PenLine />{ink === 'black' ? null : <i className="sx-paper-dot" data-of={ink} />}<span>Pen</span>
        </button>
      ) : (
        <button {...more} className="sx-paper-tool" aria-label="Color and Width" data-testid="paper-well" onClick={() => setOpen(!open)}><i className="sx-paper-dot" data-of={ink} data-nib={nib} /></button>
      )}
      <MenuPanel open={open} onClose={() => setOpen(false)} anchorRef={key} ariaLabel="Color and Width" className="sx-paper-dips">
        <div>{INKS.map(({ id, label }) => <button key={id} type="button" role="menuitemradio" aria-checked={ink === id} aria-label={label} className="sx-paper-dip" data-testid={`paper-ink-${id}`} onClick={() => onDip({ ink: id })}><i className="sx-paper-dot" data-of={id} /></button>)}</div>
        <div>{NIBS.map(({ id, label }) => <button key={id} type="button" role="menuitemradio" aria-checked={nib === id} aria-label={label} className="sx-paper-dip" data-testid={`paper-nib-${id}`} onClick={() => onDip({ nib: id })}><i className="sx-paper-nib" data-of={ink} data-nib={id} /></button>)}</div>
      </MenuPanel>
    </span>
  )
}

/** What the paper is ruled with, and a way to begin again. */
function Kind({ ruling, onRuling, drawn, onClear }: { ruling: Ruling; onRuling: (next: Ruling) => void; drawn: boolean; onClear: () => void }) {
  const [open, setOpen] = useState(false)
  const key = useRef<HTMLButtonElement>(null)
  const shut = () => setOpen(false)
  return (
    <span className="sx-paper-well">
      <button ref={key} type="button" className="sx-paper-kind" aria-haspopup="menu" aria-expanded={open} data-testid="paper-kind" onClick={() => setOpen(!open)}><FileText aria-hidden="true" /><span>Paper</span><ChevronDown aria-hidden="true" /></button>
      <MenuPanel open={open} onClose={shut} anchorRef={key} align="start" ariaLabel="Paper">
        <MenuGroupLabel sameAsTitle>Paper</MenuGroupLabel>
        {RULINGS.map(({ id, label }) => <MenuRadioItem key={id} checked={ruling === id} onSelect={() => { onRuling(id); shut() }}>{label}</MenuRadioItem>)}
        <MenuSeparator />
        <MenuItem danger disabled={!drawn} testId="paper-clear" onSelect={() => { onClear(); shut() }}>Clear the Paper</MenuItem>
      </MenuPanel>
    </span>
  )
}
