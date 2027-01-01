// A whole question worked out by hand: the question and its picture in one window, and beside it, once Draw is pressed, paper.
// The look is the code workspace's (parts/code/workspace).
import { lazy, Suspense, useContext, type CSSProperties, type ReactNode } from 'react'
import type { PageContext } from '../../../../course/pageTypes'
import { Divider } from '../../code/workspace/Divider'
import { useQuestionSplit } from '../../code/workspace/split'
import '../../code/workspace/workspace.css'
import { FullShown } from './useFull'
import './full.css'

const Paper = lazy(() => import('../../paper/Paper'))

export function FullProblem({ page, context, children }: { page: string; context: PageContext; children: ReactNode }) {
  const split = useQuestionSplit()
  const { paper, plan } = useContext(FullShown)
  return (
    <div className="sx-work sx-full" data-testid="full-problem" data-paper={paper ? 'open' : undefined} data-plan={plan || undefined} style={{ '--code': `${split.at}%` } as CSSProperties}>
      <section className="sx-work-window sx-full-question" aria-label="Question">{children}</section>
      {paper ? (
        <>
          <Divider way="across" label="Between the Question and the Paper" {...split} />
          <section className="sx-work-window sx-full-paper" aria-label="Paper">
            <Suspense fallback={null}><Paper id={`${paper}/${page}`} /></Suspense>
          </section>
        </>
      ) : null}
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
    </div>
  )
}
