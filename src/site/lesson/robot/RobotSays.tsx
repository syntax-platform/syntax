// The robot's bubble: one line of what it says, a word at a time, each as the voice comes to it. The bubble is as wide as what
// has been said so far, and the next line takes its place.
import { useLayoutEffect, useRef } from 'react'
import { Rich } from '../parts/core/Rich'
import type { Told } from './actor'

export const sameTold = (one: Told | undefined, other: Told | undefined) => one?.said === other?.said && one?.words.join(' ') === other?.words.join(' ')

export function RobotSays({ words, said }: Told) {
  const bubble = useRef<HTMLDivElement>(null)
  const line = words.join(' ')
  useLayoutEffect(() => {
    const box = bubble.current!, last = [...box.querySelectorAll('[data-said]')].at(-1)
    const { left, width } = box.getBoundingClientRect(), to = last?.getBoundingClientRect().right ?? left
    box.style.setProperty('--unsaid', `${Math.max(0, Math.round(left + width - to - parseFloat(getComputedStyle(box).paddingRight)))}px`)
  }, [line, said])
  return (
    <div ref={bubble} className="sx-robot-says" aria-hidden="true">
      <b key={line}>{words.map((word, n) => <span key={n} data-said={n < said ? '' : undefined}><Rich text={word} /></span>)}</b>
    </div>
  )
}
