import type { PageDoc, Doing, TakeHoldInput } from '@syntax-platform/course'
import { beginDoing } from '@syntax-platform/course'
import { LOOK_OF, type PageContext } from '../../../course/pageTypes'
import { Question } from '../core/Question'
import { DrawingView } from './DrawingView'

/** A page whose answer is the state the learner brings the drawing to. */
export function TakeHoldPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as TakeHoldInput
  const { answer, setAnswer, cue } = context
  const look = LOOK_OF[answer.evaluation]
  return (
    <div className="sx-draw-page sx-lesson-group">
      <Question text={input.prompt} />
      <div className="sx-lesson-view sx-part">
        <DrawingView picture={input.picture} doing={(answer.value as Doing | undefined) ?? beginDoing(input.picture)} look={look} locked={look === 'right' || look === 'shown'}
          cue={() => cue?.('select')} onDo={value => setAnswer({ value, evaluation: 'unsubmitted' })} />
      </div>
    </div>
  )
}
