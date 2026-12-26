// The formulas in a window of their own, which is moved and sized while the work goes on under it. WinBox moves it.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import WinBox from 'winbox/src/js/winbox.js'
import 'winbox/dist/css/winbox.min.css'
import { useEscape } from '../../../../core/escape'
import './full.css'

/** The lesson's own bar stays clear. */
const TOP = 74
const EDGE = 12
/** The paper's mark is in this corner, and its licence wants it in sight, so the window never gets down there. */
const FOOT = 60
/** Where it was left, until Syntax is closed. */
let left: { x: number; y: number; width: number; height: number } | null = null

export default function Reference({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const [box, setBox] = useState<WinBox | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  // Once it stands: Escape goes to what opened last, and it is told apart by being a dialog already.
  useEscape(!!box, onClose)
  useEffect(() => {
    const room = { w: window.innerWidth - 2 * EDGE, h: window.innerHeight - TOP - FOOT }
    const width = Math.min(left?.width ?? 400, room.w), height = Math.min(left?.height ?? 520, room.h)
    const made = new WinBox({
      title, class: ['sx-reference', 'no-min', 'no-max', 'no-full'], header: 48, border: 0, index: 40,
      width, height, minwidth: 300, minheight: 220, top: TOP, right: EDGE, bottom: FOOT, left: EDGE,
      x: Math.min(left?.x ?? Infinity, window.innerWidth - width - 28), y: Math.min(left?.y ?? Infinity, window.innerHeight - height - FOOT),
      onclose: () => { close.current(); return true },
    })
    const el = made.window
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', title)
    el.dataset.testid = 'lesson-reference'
    // A smaller screen never leaves it out of reach.
    const keep = () => made.move(Math.max(EDGE, Math.min(made.x, window.innerWidth - made.width - EDGE)), Math.max(TOP, Math.min(made.y, window.innerHeight - made.height - FOOT)))
    window.addEventListener('resize', keep)
    setBox(made)
    return () => {
      window.removeEventListener('resize', keep)
      left = { x: made.x, y: made.y, width: made.width, height: made.height }
      made.onclose = undefined
      made.close(true)
    }
  }, [title])
  if (!box) return null
  return <>
    {createPortal(<button type="button" className="sx-reference-shut" aria-label="Close" onClick={onClose}><X size={20} strokeWidth={2.2} aria-hidden="true" /></button>, box.window)}
    {createPortal(children, box.body)}
  </>
}
