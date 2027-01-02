import { useMemo, useRef } from 'react'
import { graphNow, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import { LOOK_OF, type PageAnswer } from '../../../course/pageTypes'
import { useMedia } from '../../../ui/useMedia'
import { GraphPicture } from '../plot/PlotPage'

const SHOWS = { asking: 'asking', again: 'wrong', right: 'over', shown: 'over' } as const

/** The graph beside a question: what is given, what the learner's own lines have found, and a wrong line once it is checked.
 *  Every point says where it is, so in a hand the axes need no numbers. */
export function SolutionGraph({ input, lines, evaluation }: { input: SolutionInput; lines: SolutionAnswer['lines']; evaluation: PageAnswer['evaluation'] }) {
  const look = LOOK_OF[evaluation]
  const graph = useMemo(() => graphNow(input, lines, SHOWS[look]), [input, lines, look])
  const phone = useMedia('(max-width: 699px)')
  // Most keys change nothing on it, and then it is not drawn again.
  const text = JSON.stringify(graph), shown = useRef({ text, graph })
  if (shown.current.text !== text) shown.current = { text, graph }
  return graph ? <div className="sx-sol-graph" data-testid="solution-graph"><GraphPicture plot={shown.current.graph} said={null} look={look} numbered={!phone} /></div> : null
}
