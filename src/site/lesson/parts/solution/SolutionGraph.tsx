import { useMemo, useRef } from 'react'
import { graphNow, type SolutionAnswer, type SolutionInput } from '@syntax-platform/course/parts'
import { LOOK_OF, type PageAnswer } from '../../../course/pageTypes'
import { GraphPicture } from '../plot/PlotPage'

const SHOWS = { asking: 'asking', again: 'wrong', right: 'over', shown: 'over' } as const

/** The graph beside a question: what is given, what the learner's own lines have found, and a wrong line once it is checked.
 *  `alone`, without its question in sight, its points say where they are. */
export function SolutionGraph({ input, lines, evaluation, alone = false }: { input: SolutionInput; lines: SolutionAnswer['lines']; evaluation: PageAnswer['evaluation']; alone?: boolean }) {
  const look = LOOK_OF[evaluation]
  const graph = useMemo(() => graphNow(input, lines, SHOWS[look], alone), [input, lines, look, alone])
  // Most keys change nothing on it, and then it is not drawn again.
  const text = JSON.stringify(graph), shown = useRef({ text, graph })
  if (shown.current.text !== text) shown.current = { text, graph }
  return graph ? <div className="sx-sol-graph" data-testid="solution-graph"><GraphPicture plot={shown.current.graph} said={null} look={look} /></div> : null
}
