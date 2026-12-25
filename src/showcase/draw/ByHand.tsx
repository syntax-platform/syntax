import type { CSSProperties } from 'react'
import { z } from 'zod'
import type { KindDeclaration, PageDoc } from '@syntax-platform/course'
import { LOOK_OF, type PageContext } from '../../site/course/pageTypes'
import { Question } from '../../site/lesson/parts/core/Question'
import { useDrawn, useSheet, type Numbers } from '../../site/lesson/parts/drawing/hand'
import '../../site/lesson/parts/drawing/drawing.css'
import { SCENES } from './scenes'

export const byHandKind: KindDeclaration<{ scene: string }, Numbers> = {
  kind: 'by-hand', name: 'By Hand', purpose: 'A page drawn by hand.', task: 'Move it',
  input: z.strictObject({ scene: z.string() }), example: { scene: 'angles' }, advice: [],
  question: {
    answer: z.record(z.string(), z.number()),
    begin: q => SCENES[q.scene]!.start,
    canCheck: () => true,
    judge: (q, a) => (SCENES[q.scene]!.right(a) ? { outcome: 'right' } : { outcome: 'wrong', note: SCENES[q.scene]!.wrong(a) }),
    retry: (_, a) => a,
    reveal: q => SCENES[q.scene]!.answer,
    rightWords: () => '',
    why: q => SCENES[q.scene]!.why,
  },
}

export function ByHandPage({ page, context }: { page: PageDoc; context: PageContext }) {
  const scene = SCENES[(page.input as { scene: string }).scene]!
  const { answer, setAnswer, cue } = context
  const look = LOOK_OF[answer.evaluation]
  const v = (answer.value as Numbers | undefined) ?? scene.start
  const [ref, sheet] = useSheet()
  const { drawn, hold, release } = useDrawn(v, look === 'shown')
  return (
    <div className="sx-draw-page">
      <Question text={scene.prompt} />
      <div ref={ref} className="sx-draw sx-lesson-view sx-part" data-by-hand="" data-look={look} style={{ '--tall': `${scene.tall * 100}cqw` } as CSSProperties}>
        {sheet ? <scene.Draw sheet={{ ...sheet, phone: sheet.w < 560 }} d={drawn} v={v} look={look}
          hold={{ sheet: ref, values: v, locked: look === 'right' || look === 'shown', onDraw: hold, onRelease: release, onTake: () => cue?.('select'), onChange: value => setAnswer({ value, evaluation: 'unsubmitted' }) }} /> : null}
      </div>
    </div>
  )
}
