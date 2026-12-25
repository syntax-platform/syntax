// Choose the points on a graph that fit. The graph is the one of the plot; its points are pressed and nothing moves.
import { useMemo } from 'react'
import { graphOf, isOnePoint, placeId, placeInWords, type ChoosePointsInput } from '@syntax-platform/course'
import type { PageAnswer, PageContext } from '../../../course/pageTypes'
import { Question } from '../core/Question'
import type { PointPick } from './Picks'
import { isBeside, Plot } from './PlotPage'

/** Each point is judged by itself, so half right is seen as half right. */
function lookOf(right: boolean, chosen: boolean, evaluation: PageAnswer['evaluation']): PointPick['look'] {
  if (evaluation === 'revealed') return right ? 'shown' : undefined
  if (!chosen) return undefined
  return evaluation === 'unsubmitted' ? 'chosen' : right ? 'right' : 'wrong'
}

export function ChoosePointsPage({ input, context }: { input: ChoosePointsInput; context: PageContext }) {
  const graph = useMemo(() => graphOf(input), [input])
  const { evaluation, value } = context.answer
  const picked = (value as string[] | undefined) ?? []
  const picks = input.points.map((point): PointPick => {
    const id = placeId(point)
    const chosen = picked.includes(id)
    return {
      says: placeInWords(point),
      look: lookOf(!!point.right, chosen, evaluation),
      onPick() {
        context.cue?.('select')
        const others = isOnePoint(input) ? [] : picked.filter(other => other !== id)
        context.setAnswer({ value: chosen ? others : [...others, id], evaluation: 'unsubmitted' })
      },
    }
  })
  return (
    <div className="sx-plot-page" data-beside={isBeside(graph) ? '' : undefined} data-testid="page-choose-points">
      <Question text={input.prompt} />
      <Plot input={graph} context={{ answer: { evaluation }, setAnswer: () => {} }} large picks={picks} />
    </div>
  )
}
