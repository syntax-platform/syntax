import type { SolutionInput } from '@syntax-platform/course/parts'
import { workedSolution } from '@syntax-platform/course/parts'
import { Question } from '../core/Question'
import { MathsSet } from '../maths/MathsLine'
import { mathsWords } from '../maths/maths'

/** The question and what is given, at the top of the sheet. */
export function Asked({ input, onPress }: { input: SolutionInput; onPress?: () => void }) {
  const { given } = workedSolution(input)
  return (
    <>
      <div className="sx-sol-question" onClick={onPress}><Question text={input.prompt} /></div>
      {given.length ? <ul className="sx-sol-given" data-testid="solution-given" onClick={onPress}>{given.map((row, i) => <li key={i} data-lined="asked" aria-label={mathsWords(row)}><MathsSet row={row} /></li>)}</ul> : null}
    </>
  )
}
