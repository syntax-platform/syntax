import { useMemo, type ReactNode } from 'react'
import type { SolutionInput } from '@syntax-platform/course/parts'
import { Rich } from '../core/Rich'
import { MathsSet } from '../maths/MathsLine'
import { mathsWords } from '../maths/maths'
import { givenShown, storyOf } from './facts'

/** The question and what is given, on a ground of their own. */
export function Asked({ input, over, graph, onPress }: { input: SolutionInput; over: boolean; graph: ReactNode; onPress?: () => void }) {
  const given = givenShown(input, over)
  const story = useMemo(() => storyOf(input.prompt, !!input.graph), [input])
  return (
    <>
      <div className="sx-sol-question" data-story={story ? '' : undefined} onClick={onPress}>
        {story?.drawn ? <p className="sx-page-said"><Rich text={story.drawn} /></p> : null}
        {story?.facts.length ? (
          <div className="sx-sol-story" data-testid="solution-story">
            {story.facts.map((fact, i) => 'say' in fact ? <p key={i}><Rich text={fact.say} /></p>
              : <p key={i} className="sx-sol-letter"><Rich text={`$${fact.letter}$`} /><span className="sx-sol-is">=</span><span>{fact.means}</span></p>)}
          </div>
        ) : null}
        <h2><Rich text={story ? story.ask : input.prompt} full /></h2>
        {story?.after ? <p className="sx-sol-after"><Rich text={story.after} /></p> : null}
      </div>
      {given.length ? <ul className="sx-sol-given" data-testid="solution-given" onClick={onPress}>{given.map((row, i) => <li key={i} data-lined="asked" aria-label={mathsWords(row)}><MathsSet row={row} /></li>)}</ul> : null}
      {graph}
    </>
  )
}
