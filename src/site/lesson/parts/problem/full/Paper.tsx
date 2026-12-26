// The paper of a full lesson. tldraw keeps the ink; the tools over it are ours. tldraw's own mark stays in sight: its
// licence asks for that, and nothing here may hide it (THIRD-PARTY-NOTICES.md).
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import {
  DefaultColorStyle, DefaultDashStyle, DefaultSizeStyle, DrawShapeTool, DrawShapeUtil, EraserTool, HandTool, HighlightShapeTool, HighlightShapeUtil, LineShapeTool, LineShapeUtil,
  SelectTool, TldrawEditor, TldrawHandles, TldrawScribble, DefaultSelectionForeground, registerDefaultSideEffects, useEditor, useTldrawUser, useValue, type Editor, type TLCameraOptions, type TLComponents,
} from 'tldraw'
import 'tldraw/tldraw.css'
import { Eraser, Highlighter, Minus, MoreHorizontal, MousePointer2, Pencil, Redo2, Undo2 } from 'lucide-react'
import { paperKey } from '../../../../core/storage/papers'
import { MenuGroupLabel, MenuItem, MenuPanel, MenuRadioItem, MenuSeparator } from '../../../../ui/menu'

const SHAPES = [DrawShapeUtil, HighlightShapeUtil, LineShapeUtil]
/** tldraw starts its page again whenever one of these is a new list. */
const BINDINGS: [] = []
const TOOLS = [SelectTool, HandTool, DrawShapeTool, HighlightShapeTool, LineShapeTool, EraserTool]
const PENS = [
  { id: 'draw', label: 'Pencil', key: 'p', Icon: Pencil },
  { id: 'highlight', label: 'Highlighter', key: 'h', Icon: Highlighter },
  { id: 'line', label: 'Straight Line', key: 'l', Icon: Minus },
  { id: 'eraser', label: 'Eraser', key: 'e', Icon: Eraser },
  { id: 'select', label: 'Move', key: 'v', Icon: MousePointer2 },
] as const
type Pen = (typeof PENS)[number]['id']
const INKS = [{ id: 'black', label: 'Black' }, { id: 'blue', label: 'Blue' }, { id: 'red', label: 'Red' }, { id: 'green', label: 'Green' }] as const
type Ink = (typeof INKS)[number]['id']
type Ruling = 'grid' | 'lines' | 'blank'
const RULINGS: readonly { id: Ruling; label: string }[] = [{ id: 'grid', label: 'Squares' }, { id: 'lines', label: 'Lines' }, { id: 'blank', label: 'Blank' }]

/** How wide the sheet is in its own units. The window always shows all of it, so no ink is ever cut off at a side. */
const WIDE = 840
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

export default function Paper({ id }: { id: string }) {
  const [editor, setEditor] = useState<Editor | null>(null)
  const [pen, setPen] = useState<Pen>('draw')
  const [ink, setInk] = useState<Ink>('black')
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
    let zoomed = 1, wide = 0
    const fit = () => {
      const { clientWidth: w, clientHeight: h } = el
      if (w < 40 || h < 40) return
      const now = editor.getCamera(), base = w / WIDE
      if (wide) zoomed = Math.max(1, now.z / (wide / WIDE))
      const last = editor.getCurrentPageBounds()?.maxY ?? 0
      editor.setCameraOptions(cameraFor(Math.max(h / base, last + (h / base) * 0.7)))
      if (w !== wide) {
        editor.updateViewportScreenBounds(el)
        editor.setCamera({ x: wide ? now.x : 0, y: wide ? now.y : 0, z: base * zoomed }, { immediate: true })
      }
      wide = w
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    const off = editor.store.listen(fit, { source: 'user', scope: 'document' })
    return () => { watch.disconnect(); off() }
  }, [editor])

  const take = (next: Pen) => {
    setPen(next)
    if (!editor) return
    editor.selectNone()
    // A highlighter is yellow, whatever the pencil writes in.
    editor.setStyleForNextShapes(DefaultColorStyle, next === 'highlight' ? 'yellow' : ink)
    editor.setCurrentTool(next)
  }
  const dip = (next: Ink) => {
    setInk(next)
    editor?.setStyleForNextShapes(DefaultColorStyle, next)
    if (pen === 'select') editor?.setStyleForSelectedShapes(DefaultColorStyle, next)
    else if (pen !== 'line') { setPen('draw'); editor?.setCurrentTool('draw') }
  }
  const undoes = useValue('undoes', () => editor?.getCanUndo() ?? false, [editor])
  const redoes = useValue('redoes', () => editor?.getCanRedo() ?? false, [editor])
  const drawn = useValue('drawn', () => (editor?.getCurrentPageShapeIds().size ?? 0) > 0, [editor])

  const onKeyDown = (event: KeyboardEvent) => {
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

  return (
    <div className="sx-paper" data-ruling={ruling} data-pen={pen} onKeyDown={onKeyDown}>
      <header className="sx-paper-tools" role="toolbar" aria-label="Drawing Tools">
        <div className="sx-paper-set" role="radiogroup" aria-label="Tool">
          {PENS.map(({ id: each, label, key, Icon }) => (
            <button key={each} type="button" role="radio" aria-checked={pen === each} className="sx-paper-tool" aria-label={label} title={`${label} (${key.toUpperCase()})`} data-tool={each} data-testid={`paper-${each}`} onClick={() => take(each)}>
              <Icon strokeWidth={2.1} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="sx-paper-set" role="radiogroup" aria-label="Color">
          {INKS.map(({ id: each, label }) => (
            <button key={each} type="button" role="radio" aria-checked={ink === each} className="sx-paper-ink" aria-label={label} title={label} data-of={each} data-testid={`paper-ink-${each}`} onClick={() => dip(each)}><i /></button>
          ))}
        </div>
        <div className="sx-paper-set sx-paper-end">
          <button type="button" className="sx-paper-tool" aria-label="Undo" title="Undo" disabled={!undoes} data-testid="paper-undo" onClick={() => editor?.undo()}><Undo2 strokeWidth={2.1} aria-hidden="true" /></button>
          <button type="button" className="sx-paper-tool" aria-label="Redo" title="Redo" disabled={!redoes} data-testid="paper-redo" onClick={() => editor?.redo()}><Redo2 strokeWidth={2.1} aria-hidden="true" /></button>
          <More ruling={ruling} onRuling={setRuling} drawn={drawn} onClear={clear} />
        </div>
      </header>
      <div ref={box} className="sx-paper-sheet" data-testid="paper-sheet">
        <TldrawEditor persistenceKey={paperKey(id)} shapeUtils={SHAPES} bindingUtils={BINDINGS} tools={TOOLS} components={PARTS} initialState="select" cameraOptions={camera} user={user} autoFocus={false} onMount={begin} />
      </div>
    </div>
  )
}

function More({ ruling, onRuling, drawn, onClear }: { ruling: Ruling; onRuling: (next: Ruling) => void; drawn: boolean; onClear: () => void }) {
  const [open, setOpen] = useState(false)
  const key = useRef<HTMLButtonElement>(null)
  const shut = () => setOpen(false)
  return (
    <span className="sx-paper-more">
      <button ref={key} type="button" className="sx-paper-tool" aria-label="More" title="More" aria-haspopup="menu" aria-expanded={open} data-testid="paper-more" onClick={() => setOpen(!open)}><MoreHorizontal strokeWidth={2.1} aria-hidden="true" /></button>
      <MenuPanel open={open} onClose={shut} anchorRef={key} ariaLabel="Paper">
        <MenuGroupLabel sameAsTitle>Paper</MenuGroupLabel>
        {RULINGS.map(({ id, label }) => <MenuRadioItem key={id} checked={ruling === id} onSelect={() => { onRuling(id); shut() }}>{label}</MenuRadioItem>)}
        <MenuSeparator />
        <MenuItem danger disabled={!drawn} onSelect={() => { onClear(); shut() }}>Clear the Paper</MenuItem>
      </MenuPanel>
    </span>
  )
}
