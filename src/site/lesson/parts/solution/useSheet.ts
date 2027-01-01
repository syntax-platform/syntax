// The sheet a question is worked out on by hand: what is drawn on it, kept on this device after every line.
import { useCallback, useEffect, useRef, useState } from 'react'
import { newId, type DrawingBlock } from '../../../assignments/model'
import { logWarn } from '../../../core/log'
import { readSheet, writeSheet } from '../../../core/storage/papers'

const MOST_UNDOS = 200
/** Squares across and down. A phone's are fewer, each as large as a finger needs. */
const SIZE = { desk: [24, 16], phone: [14, 8] } as const

const fresh = (phone: boolean): DrawingBlock => {
  const [wide, high] = SIZE[phone ? 'phone' : 'desk']
  return { id: newId(), kind: 'drawing', wide, high, ground: 'grid', marks: [] }
}
const isSheet = (found: unknown): found is DrawingBlock => !!found && typeof found === 'object' && Array.isArray((found as DrawingBlock).marks) && (found as DrawingBlock).wide > 0

export function useSheet(id: string | null, phone: boolean) {
  const [sheet, setSheet] = useState<DrawingBlock | null>(null)
  const [past, setPast] = useState<readonly DrawingBlock[]>([])
  const [failed, setFailed] = useState(false)
  const latest = useRef(sheet)
  latest.current = sheet
  const begin = useRef(phone)

  useEffect(() => {
    let gone = false
    const show = (found: unknown) => { if (!gone) setSheet(was => was ?? (isSheet(found) ? found : fresh(begin.current))) }
    if (id === null || typeof indexedDB === 'undefined') show(null)
    else readSheet(id).then(show, error => {
      logWarn('lesson', 'lesson.sheet_not_read', 'The working on a question could not be read from this device.', { reason: String(error) })
      show(null)
    })
    return () => { gone = true }
  }, [id])

  const put = useCallback((next: DrawingBlock) => {
    latest.current = next
    setSheet(next)
    if (id === null || typeof indexedDB === 'undefined') return
    writeSheet(id, next).then(() => setFailed(false), error => {
      logWarn('lesson', 'lesson.sheet_not_saved', 'The working on a question could not be saved on this device.', { reason: String(error) })
      setFailed(true)
    })
  }, [id])
  const change = useCallback((make: (sheet: DrawingBlock) => DrawingBlock) => {
    const was = latest.current, next = was && make(was)
    if (!was || !next || next === was) return
    setPast(past => [...past, was].slice(-MOST_UNDOS))
    put(next)
  }, [put])
  const undo = () => {
    const before = past.at(-1)
    if (!before) return
    setPast(past.slice(0, -1))
    put(before)
  }
  return { sheet, change, undo, canUndo: past.length > 0, failed }
}
