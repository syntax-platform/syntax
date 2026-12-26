import { startTransition, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { whenIdle } from '../core/whenIdle'
import { MAKES_AHEAD, Ready } from '../ui/ready'
import type { YourLesson } from './yours'

/** A course that opens in place. Shut, it stands ready as it was last asked for; open, it is what it is given. */
export function Standing({ lesson, on, ahead, className, children }: { lesson: YourLesson; on: boolean; ahead: (lesson: YourLesson) => ReactNode; className?: string; children?: ReactNode }) {
  const shut = useMemo(() => (on ? null : ahead(lesson)), [on, ahead, lesson])
  return <Ready on={on} className={className}>{children || shut}</Ready>
}

/** How many of the list stand ready beside it: about as many rows as a window shows. */
const NEAR = 8

/** The open course beside the list. The first ones in it, and every one opened before, stand ready behind it. */
export function Beside({ listed, openId, ahead, opened }: { listed: readonly YourLesson[]; openId: string | null; ahead: (lesson: YourLesson) => ReactNode; opened: (lesson: YourLesson) => ReactNode }) {
  const [near, setNear] = useState(0)
  const before = useRef(new Set<string>())
  if (openId) before.current.add(openId)
  const more = MAKES_AHEAD && near < Math.min(listed.length, NEAR)
  useEffect(() => (more ? whenIdle(() => startTransition(() => setNear(count => count + 1))) : undefined), [more, near])
  return listed.map((lesson, index) => {
    const { id } = lesson.course
    const on = id === openId
    if (!on && !(MAKES_AHEAD && (index < near || before.current.has(id)))) return null
    return <Standing key={id} lesson={lesson} on={on} ahead={ahead}>{on && opened(lesson)}</Standing>
  })
}
