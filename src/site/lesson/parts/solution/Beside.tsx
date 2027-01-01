// A question and the work on it beside each other, with a gap between them that can be moved. Turning from the pen to the keyboard
// changes only the side that is worked on.
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react'
import type { PageContext } from '../../../course/pageTypes'
import { useMedia } from '../../../ui/useMedia'
import { Divider } from '../code/workspace/Divider'
import { LEAST, MOST, USUAL, useSplit } from '../code/workspace/split'

export const useSide = () => useMedia('(min-width: 860px) and (min-height: 540px)')

export interface BesideProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>
  question: ReactNode
  work: ReactNode
  /** The part that is checked: the lesson's bar stands at its foot. */
  under: 'question' | 'work'
  foot?: PageContext['onFoot']
  /** The work has the whole window. */
  filled?: boolean
}

export function Beside({ question, work, under, foot, filled, ...rest }: BesideProps) {
  const [split, setSplit] = useSplit()
  return (
    <div className="sx-work sx-sol" data-side={under} data-filled={filled || undefined} style={{ '--part': split.question / 100 } as CSSProperties} {...rest}>
      <section className="sx-work-window sx-sol-asks" aria-label="The Question">{question}</section>
      <Divider way="across" label="Between the Question and the Work" at={split.question} least={LEAST.question} most={MOST.question} usual={USUAL.question} onMove={(at, done) => setSplit('question', at, done)} />
      <section className="sx-work-window sx-sol-works" aria-label="Your Work">{work}</section>
      {foot ? <div className="sx-foot-bar-slot" ref={foot} /> : null}
    </div>
  )
}
