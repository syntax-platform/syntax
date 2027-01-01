import type { ReactNode } from 'react'
import { Hand, Maximize2, Trash2 } from 'lucide-react'
import { useTip } from '../../ui/tip/useTip'
import type { SetTools, Tool, Tools } from '../tools'
import { STEPS, type Colour, type Label, type Mark, type Point } from './shapes'

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const icon = (inner: ReactNode) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" {...S}>{inner}</svg>
const dot = (x: number, y: number, r = 2.1) => <circle cx={x} cy={y} r={r} fill="currentColor" stroke="none" />

const TOOL_LIST: [Tool, string, string, ReactNode][] = [
  ['move', 'Move', 'V', icon(<path d="M6 3.5 18.5 11l-5.6 1.5-2.7 5.3z" />)],
  ['pen', 'Pen', 'D', icon(<path d="M4 20l1.2-4.6L16.3 4.3a2.3 2.3 0 0 1 3.3 3.3L8.6 18.8zM14.4 6.2l3.4 3.4" />)],
  ['point', 'Point', 'P', icon(<>{dot(9, 15, 3)}<path d="M14.5 10 17.3 3.6 20 10M15.5 8h3.5" strokeWidth={1.5} /></>)],
  ['line', 'Line', 'L', icon(<><path d="M5 19 19 5" />{dot(5, 19, 2.6)}{dot(19, 5, 2.6)}</>)],
  ['circle', 'Circle', 'C', icon(<><circle cx="12" cy="12" r="8.4" />{dot(12, 12, 1.9)}</>)],
  ['axes', 'Axes', 'A', icon(<path d="M12 21V3.5M9.4 6 12 3.4 14.6 6M3 12h17.5M18 9.4l2.6 2.6-2.6 2.6" />)],
  ['label', 'Label', 'T', icon(<path d="M5.5 7V5h13v2M12 5v14M9.5 19h5" />)],
  ['eraser', 'Eraser', 'E', icon(<path d="M8.6 19.5 3.9 14.8a1.6 1.6 0 0 1 0-2.3l7.6-7.6a1.6 1.6 0 0 1 2.3 0l5.3 5.3a1.6 1.6 0 0 1 0 2.3l-7 7zM8.2 8.2l7.6 7.6M8.6 19.5H20" />)],
]
export const TOOL_PICTURES = Object.fromEntries(TOOL_LIST.map(([id, , , picture]) => [id, picture])) as Record<Tool, ReactNode>
const COLOUR_WORDS: Record<Colour, string> = { ink: 'Black', blue: 'Blue', red: 'Red', green: 'Green' }

export interface DrawingToolsProps {
  tools: Tools
  setTools: SetTools
  colours: readonly Colour[]
  onColour: (colour: Colour) => void
  /** What is chosen with Move. */
  picked: readonly Mark[]
  zoomed: boolean
  onWhole: () => void
  onChangePicked: (change: (mark: Mark) => Mark) => void
  onRename: (mark: Point | Label) => void
  onRemove: () => void
  onDone: () => void
}

export function DrawingTools({ tools, setTools, colours, onColour, picked, zoomed, onWhole, onChangePicked, onRename, onRemove, onDone }: DrawingToolsProps) {
  const { tool } = tools
  const lines = picked.filter(mark => mark.t === 'line'), dashes = picked.filter(mark => mark.t === 'line' || mark.t === 'circle')
  const axes = picked.find(mark => mark.t === 'axes')
  const only = picked.length === 1 ? picked[0]! : null
  const whole = tool === 'move' ? lines.length > 0 && lines.every(mark => mark.whole) : tools.whole
  const dashed = tool === 'move' ? dashes.length > 0 && dashes.every(mark => mark.dashed) : tools.dashed
  const colour = tool === 'move' && picked.length ? (picked.every(mark => mark.colour === picked[0]!.colour) ? picked[0]!.colour : null) : tools.colour
  const step = axes?.step ?? tools.step
  const { onTip, tip } = useTip()
  const option = (label: string, on: boolean, press: () => void, inner: ReactNode, words = false) => (
    <button type="button" key={label} className="sx-tray-key" data-words={words || undefined} aria-pressed={on} aria-label={label} onClick={press}>{inner}</button>
  )
  return (
    // A press here leaves the drawing as it is, with the keyboard still on it.
    <div className="sx-tray sx-tray-drawing" role="toolbar" aria-label="Drawing tools" onMouseDown={event => event.preventDefault()} {...onTip}>
      {tip}
      <div className="sx-tray-row">
        {TOOL_LIST.map(([id, name, key, picture]) => (
          <button type="button" key={id} className="sx-tray-key" data-testid={`tool-${id}`} aria-pressed={tool === id} aria-label={name} data-types={key} onClick={() => setTools({ tool: id })}>{picture}<span className="sx-tray-name" aria-hidden="true">{name}</span></button>
        ))}
      </div>
      <div className="sx-tray-row" data-options="">
        {(tool !== 'move' || picked.length > 0) && tool !== 'eraser' && tool !== 'axes' && !axes && (
          <span className="sx-tray-set" role="group" aria-label="Colour">
            {colours.map(id => (
              <button type="button" key={id} className="sx-tray-colour" data-colour={id} aria-pressed={colour === id} aria-label={COLOUR_WORDS[id]} onClick={() => onColour(id)}><span /></button>
            ))}
          </span>
        )}
        {tool === 'pen' && option('Thick', tools.wide, () => setTools({ wide: !tools.wide }), icon(<path d="M4 15c3-7 5-7 7-2s4 4 9-3" strokeWidth={4.2} />))}
        {tools.penSeen && option(tools.fingerDraws ? 'A finger draws' : 'A finger moves the paper', !tools.fingerDraws, () => setTools({ fingerDraws: !tools.fingerDraws }), <Hand size={21} strokeWidth={1.9} aria-hidden="true" />)}
        {(tool === 'line' || lines.length > 0) && option('Goes on past its ends', whole, () => {
          if (tool === 'line') setTools({ whole: !whole })
          else onChangePicked(mark => (mark.t === 'line' ? { ...mark, whole: !whole } : mark))
        }, icon(<><path d="M2.5 21.5 21.5 2.5" />{dot(8, 16, 2.4)}{dot(16, 8, 2.4)}</>))}
        {(tool === 'line' || tool === 'circle' || dashes.length > 0) && option('Dashed', dashed, () => {
          if (tool !== 'move') setTools({ dashed: !dashed })
          else onChangePicked(mark => (mark.t === 'line' || mark.t === 'circle' ? { ...mark, dashed: !dashed } : mark))
        }, icon(<path d="M3 12h18" strokeDasharray="4 3.6" strokeWidth={2.2} />))}
        {(tool === 'axes' || axes) && (
          <span className="sx-tray-set" role="group" aria-label="One square is">
            <span className="sx-tray-words" aria-hidden="true">1 square is</span>
            {STEPS.map(n => option(`One square is ${n}`, step === n, () => {
              setTools({ step: n })
              if (axes) onChangePicked(mark => (mark.t === 'axes' ? { ...mark, step: n } : mark))
            }, n, true))}
          </span>
        )}
        {only && (only.t === 'point' || only.t === 'label') && option(only.t === 'point' ? 'Rename' : 'Change the Words', false, () => onRename(only), 'Rename', true)}
        {picked.length > 0 && option('Delete', false, onRemove, <Trash2 size={20} strokeWidth={1.9} aria-hidden="true" />)}
        {tool === 'move' && !picked.length && <span className="sx-tray-words">Press something to move it</span>}
        {tool === 'eraser' && <span className="sx-tray-words">Rub over what should go</span>}
        {zoomed && option('Show All of It', false, onWhole, <Maximize2 size={19} strokeWidth={1.9} aria-hidden="true" />)}
        <button type="button" className="sx-tray-done" data-testid="drawing-done" onClick={onDone}>Done</button>
      </div>
    </div>
  )
}
