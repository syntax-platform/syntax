import { useCallback, useEffect, useState } from 'react'
import { NotebookPen } from 'lucide-react'
import { logInfo } from '../core/log'
import { Key } from '../ui/key'
import { Arrive } from '../ui/loading'
import { Row, RowList } from '../ui/page'
import { StateBlock } from '../ui/state'
import { assignmentsOf, EXAMPLE, isUntouched, newId, newPaper, type Assignment, type Question } from './model'
import { QuestionSheet, type Asked } from './QuestionSheet'
import { onElsewhere, readQuestions, whoIsHere, writeQuestion } from './store'
import { useGiven } from './useGiven'
import './assignments.css'

const day = (at: number) => new Date(at).setHours(0, 0, 0, 0)
function when(at: number): string {
  const days = Math.round((day(Date.now()) - day(at)) / 86_400_000)
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })
}

function aboutOf({ questions, changedAt }: Assignment): string {
  const many = questions.length > 1 ? `${questions.length} questions, ` : ''
  const said = questions.every(one => isUntouched(one.paper)) ? 'not started' : `worked on ${when(changedAt).replace(/^(Today|Yesterday)$/, word => word.toLowerCase())}`
  return many ? many + said : said[0]!.toUpperCase() + said.slice(1)
}

/** What a teacher set, each question with with the paper it is done on. */
export function AssignmentsPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [adding, setAdding] = useState(false)
  /** A picture pasted or let go here. */
  const [given, setGiven] = useState<File | null>(null)
  const add = (given: File | null = null) => { setGiven(given); setAdding(true) }
  const over = useGiven(!adding && questions !== null, add)
  const read = useCallback(() => {
    setFailed(false)
    readQuestions().then(setQuestions, () => setFailed(true))
  }, [])
  useEffect(() => {
    read()
    return onElsewhere(read)
  }, [read])

  const start = async (asked: Asked) => {
    const now = Date.now()
    const question: Question = { id: newId(), who: whoIsHere(), ...asked, paper: newPaper(), madeAt: now, changedAt: now }
    await writeQuestion(question)
    logInfo('assignments', 'assignments.added', 'Added a question to do by hand.', { picture: asked.picture !== null, framed: Boolean(asked.part) })
    setAdding(false)
    onNavigate(`/assignments/${question.id}`)
  }
  const example = () => void start({ ...EXAMPLE, picture: null }).catch(() => setFailed(true))

  return (
    <section className="sx-asg-page" data-testid="page-assignments">
      <header>
        <h1 className="sx-sr-only">Assignments</h1>
        {questions && questions.length > 0 && <Key size="small" width="words" data-testid="assignments-add" onClick={() => add()}>Add an Assignment</Key>}
      </header>
      <Arrive state={failed ? 'failed' : questions ? 'here' : 'coming'} onTryAgain={read}
        problem={{ title: 'Your Assignments Could Not Be Opened', description: 'This browser would not open what it keeps. A private window can do that.' }}>
        {questions && (questions.length ? (
          <>
            <RowList data-testid="assignments-list">
              {assignmentsOf(questions).map(one => (
                <Row key={one.id} icon={<NotebookPen size={22} strokeWidth={1.8} aria-hidden="true" />} title={one.name} meta={aboutOf(one)}
                  href={`/assignments/${one.id}`} onPress={() => onNavigate(`/assignments/${one.id}`)} />
              ))}
            </RowList>
            <p className="sx-asg-note">These are on this device only. Clearing this browser's data removes them.</p>
          </>
        ) : (
          <StateBlock art="empty" title="Do Your Teacher's Questions Here" description="Put in a question exactly as it was given. You get paper beside it to plan, type your working and draw. Nothing is marked."
            primaryAction={{ label: 'Add an Assignment', onClick: () => add(), testId: 'assignments-add' }}
            secondaryAction={{ label: 'Try an Example', onClick: example, testId: 'assignments-example' }} />
        ))}
      </Arrive>
      {over && <p className="sx-asg-drop">Let Go to Add It</p>}
      <QuestionSheet open={adding} given={given} onClose={() => setAdding(false)} onDone={start} />
    </section>
  )
}
