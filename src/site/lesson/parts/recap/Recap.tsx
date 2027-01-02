// The question a page of words explains, answered. It stays in sight, so that the words have something to point at. The
// words are what is read here, so it says no more than what was asked and what is right.
import type { ReactNode } from 'react'
import { gapPieces, graphsOf, type ChooseManyInput, type ChooseOneInput, type FillGapsInput, type MatchPairsInput, type PageDoc, type PutInOrderInput } from '@syntax-platform/course'
import { plain } from '@syntax-platform/course/parts/core/text'
import { siteLessonTypes } from '../../../course/lessonTypes'
import { codeInOrder } from '../code/runnable'
import { askedOf } from '../core/asked'
import { Tick } from '../core/Marks'
import { Rich } from '../core/Rich'
import './recap.css'

/** More letters than this push the words that explain it off a phone, and then the page is only its words. */
const MOST = 240

type Said = { id: string; label: string }
const list = (all: readonly Said[]) => all.map(one => <li key={one.id}><Rich text={one.label} /></li>)
const labels = (all: readonly Said[]) => all.map(one => one.label).join('')

/** The right answer, as its words and in the shape it was given in. Null where the picture shows it, or a program. */
function answerOf({ kind, input }: PageDoc): [words: string, drawn: ReactNode] | null {
  if (kind === 'choose-one') {
    const { choices, answer } = input as ChooseOneInput
    const right = choices.find(choice => choice.id === answer)
    return right && !right.graph ? [right.label, <p><Rich text={right.label} /></p>] : null
  }
  if (kind === 'choose-many') {
    const { choices, answers } = input as ChooseManyInput
    const right = choices.filter(choice => answers.includes(choice.id))
    return [labels(right), <ul>{list(right)}</ul>]
  }
  if (kind === 'put-in-order') {
    const { items } = input as PutInOrderInput
    return codeInOrder(items.map(item => item.label)) ? null : [labels(items), <ol>{list(items)}</ol>]
  }
  if (kind === 'match-pairs') {
    const { pairs } = input as MatchPairsInput
    return [pairs.map(pair => pair.left + pair.right).join(''), <ul data-pairs="">{pairs.map(pair => <li key={pair.id}><span><Rich text={pair.left} /></span><span><Rich text={pair.right} /></span></li>)}</ul>]
  }
  if (kind === 'fill-gaps') {
    const { text, answers, language } = input as FillGapsInput
    return language ? null : [text + answers.join(''), <p data-line="">{gapPieces(text).map((piece, i) => <span key={i}><Rich text={piece} />{answers[i] === undefined ? null : <b><Rich text={answers[i]} /></b>}</span>)}</p>]
  }
  const says = kind === 'keypad' && siteLessonTypes.get(kind)?.question?.rightWords(input)
  return says ? [says, <p><Rich text={says} /></p>] : null
}

/** The right one of its graphs stands over the words, so the question is ticked itself. */
const hasGraphs = ({ kind, input }: PageDoc) => kind === 'choose-one' && graphsOf(input as ChooseOneInput) !== null

export function Recap({ page }: { page: PageDoc }) {
  const answer = answerOf(page)
  const asked = <p className="sx-recap-asked"><Rich text={askedOf(String((page.input as { prompt?: string }).prompt ?? '')).ask} /></p>
  const tick = <i aria-hidden="true"><Tick /></i>
  if (hasGraphs(page)) return <div className="sx-recap" data-testid="recap"><div className="sx-recap-answer">{tick}{asked}</div></div>
  if (!answer || plain(answer[0]).length > MOST) return null
  return (
    <div className="sx-recap" data-testid="recap">
      {asked}
      <div className="sx-recap-answer">{tick}{answer[1]}</div>
    </div>
  )
}
