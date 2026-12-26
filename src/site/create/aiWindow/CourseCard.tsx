// The course in the chat. The card is the lesson: one real page to play, and above it only the course's name, which
// lesson this is, and one key. While the AI writes, its pages arrive one by one in the same place.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Play } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { coverOfDoc } from '../../courses/fromDoc'
import { courseColorVars } from '../../home/HomeDecor'
import { LessonObject } from '../../pixelCards/LessonTile'
import { Key } from '../../ui/key'
import { AgeWarning } from './AgeWarning'
import { LessonPlayer } from './LessonPlayer'
import { codeRuns, textOf, type McpAppBridge } from './mcpBridge'
import { useCourseCard } from './useCourseCard'
import './courseCard.css'

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function CourseCard({ app }: { app: McpAppBridge }) {
  const card = useCourseCard(app)
  const { stage, snapshot, newer } = card
  const arriving = stage === 'arriving'
  const course = card.draft?.course ?? card.course
  const lessons = course?.lessons ?? []
  const ai = snapshot?.aiName ?? 'Your AI'
  // Before the first answer only the chat itself can say which AI this is.
  const inClaude = /claude/i.test(snapshot?.aiName ?? app.getHostVersion?.()?.name ?? '')
  const published = snapshot?.courseStatus === 'published'

  const [chosen, setChosen] = useState<string | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const listKey = useRef<HTMLButtonElement>(null)
  /** The lesson being played stands in the middle of a long list when it opens. Only the list moves, never the chat. */
  const here = (row: HTMLButtonElement | null) => {
    const list = row?.closest('ol')
    if (row && list) list.scrollTop = row.offsetTop - list.offsetTop - (list.clientHeight - row.offsetHeight) / 2
  }

  // Where the call left off: the first page it changed, else the first page it wrote.
  const start = useMemo(() => {
    const changed = Object.keys(snapshot?.was ?? {})[0]?.split('/')
    const lessonId = changed?.[0] ?? snapshot?.active?.lessonId ?? null
    const lesson = card.course?.lessons.find(item => item.id === lessonId)
    return { lessonId, at: changed ? Math.max(0, lesson?.pages?.findIndex(page => page.id === changed[1]) ?? 0) : 0 }
    // Only a new answer moves the reader.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot])
  const lessonId = arriving ? card.draft?.lessonId : chosen ?? start.lessonId
  const number = Math.max(0, lessons.findIndex(lesson => lesson.id === lessonId))
  const lesson = lessons[number]
  const next = lessons[number + 1]

  useEffect(() => setChosen(null), [snapshot?.version])
  const [lost, setLost] = useState(false)
  const missing = !arriving && lesson && !lesson.pages ? lesson.id : null
  const { readLesson } = card
  useEffect(() => {
    if (!missing || lost) return
    let here = true
    void readLesson(missing).then(ok => { if (here && !ok) setLost(true) })
    return () => { here = false }
  }, [missing, lost, readLesson])

  const [noCode, setNoCode] = useState(false)
  const hasCode = !!lesson?.pages?.some(page => page.kind === 'write-code')
  useEffect(() => { if (hasCode) void codeRuns().then(runs => setNoCode(!runs)) }, [hasCode])

  const openLesson = (id: string) => {
    setChosen(id)
    setLost(false)
    setListOpen(false)
    listKey.current?.focus({ preventScroll: true })
  }
  const openInSyntax = async () => {
    const url = published ? snapshot?.urls?.open ?? snapshot?.urls?.create : snapshot?.urls?.create
    if (!url) return
    const opened = await app.openLink({ url }).catch(() => ({ isError: true }))
    if (opened?.isError) setSaid(`Open it here: ${url}`)
  }

  const askToPublish = async () => {
    if (busy) return
    setSaid(null)
    setBusy('publish')
    const mine = snapshot?.version ?? 0
    const latest = await card.readLatest()
    setBusy(null)
    if (!latest) return setSaid('Syntax did not answer. Check your connection, then press Publish again.')
    if ((latest.version ?? 0) > mine) setSaid('The course has changed since this card. This is how it is now.')
    if (latest.courseStatus !== 'published') setAsking(true)
  }

  // Allow is the only way an AI may publish, and only once. The words that come back tell it how, so they go into the chat.
  const allow = async () => {
    if (busy) return
    setBusy('allow')
    const result = await card.callTool('allow_publish', { courseId: snapshot?.courseId })
    setBusy(null)
    if (result.isError) return setSaid(textOf(result) || 'Syntax could not save your answer. Try again.')
    setAsking(false)
    setAllowed(true)
    const words = [{ type: 'text' as const, text: `You may publish "${course?.name}" now.\n\n${textOf(result)}` }]
    const sent = await app.sendMessage({ role: 'user', content: words }).catch(() => ({ isError: true }))
    if (!sent.isError) return setSaid(`${ai} is publishing it.`)
    await app.updateModelContext({ content: words }).catch(() => undefined)
    setSaid(`Allowed. Now tell ${ai} to publish it.`)
  }

  const takeBack = async () => {
    setBusy('take-back')
    const result = await card.callTool('take_back', { courseId: snapshot?.courseId })
    setBusy(null)
    setListOpen(false)
    if (result.isError) return setSaid(textOf(result) || 'Syntax could not take it back. Try again.')
    if (snapshot) card.take({ ...snapshot, courseStatus: 'draft' })
    setSaid('Taken back. Only you can see it now.')
    void app.updateModelContext({ content: [{ type: 'text', text: `The person took "${course?.name}" back: it is no longer published.` }] }).catch(() => undefined)
  }

  const cover = course ? coverOfDoc({ ...course.look, name: course.name } as Pick<CourseDoc, 'id' | 'name' | 'colour' | 'picture'>) : null
  const colours = cover ? courseColorVars(cover.hue) : undefined
  const head = (line: React.ReactNode, key?: React.ReactNode) => (
    <header className="sx-card-head">
      {cover ? <LessonObject lesson={{ id: course!.look.id, ...cover }} className="sx-card-object" /> : null}
      <div className="sx-card-words">
        <h2 className="sx-card-name">{course?.name ?? 'A New Course'}</h2>
        <p className="sx-card-line">{line}</p>
      </div>
      {key}
    </header>
  )
  const shell = (body: React.ReactNode) => (
    <article className="sx-card" style={colours} data-stage={stage} data-coloured={cover ? '' : undefined} data-testid="course-card">
      {inClaude && !newer ? <AgeWarning /> : null}
      {body}
    </article>
  )

  if (!course || (arriving && !lesson && !card.draft?.writing)) {
    return shell(head(stage === 'refused' ? `Not saved. ${ai} was told what to fix.` : stage === 'stopped' ? 'Stopped before anything was made.' : arriving && course ? 'Reading the course' : 'Planning the lessons'))
  }
  if (stage === 'refused') return shell(head(`That change was not saved. ${ai} was told what to fix.`))
  if (stage === 'stopped') return shell(head('Stopped. That change was not saved.'))
  if (newer) {
    return shell(head('There is a newer card below.', (
      <Key size="small" width="words" onClick={() => void card.readLatest()} data-testid="card-show-here">Show It Here</Key>
    )))
  }

  const where = `Lesson ${number + 1} of ${lessons.length}`
  return shell(
    <>
      {head(arriving ? `${where}, ${lesson?.name ?? ''}` : (
        <button ref={listKey} type="button" className="sx-card-where" aria-expanded={listOpen} onClick={() => setListOpen(is => !is)} data-testid="card-lessons">
          <span>{where}, {lesson?.name}</span>
          <ChevronDown className="sx-card-turn" aria-hidden="true" />
        </button>
      ), arriving || asking || (allowed && !published) ? null : published ? (
        <Key size="small" width="words" onClick={() => void openInSyntax()} data-testid="card-open">Open in Syntax</Key>
      ) : (
        <Key size="small" width="words" waiting={busy === 'publish'} onClick={() => void askToPublish()} data-testid="card-publish">Publish</Key>
      ))}
      <div className="sx-card-says" role="status">
        {asking ? (
          <div className="sx-card-ask" data-testid="card-ask">
            <p>Let {ai} publish this? It writes the description, picks a subject and a cover, and puts your maker name on it. You can take it back any time.</p>
            <div>
              <Key size="small" width="words" className="is-quiet" onClick={() => setAsking(false)}>Not Now</Key>
              <Key size="small" width="words" waiting={busy === 'allow'} onClick={() => void allow()} data-testid="card-allow">Allow</Key>
            </div>
          </div>
        ) : null}
        {said ? <p className="sx-card-said">{said}</p> : null}
      </div>
      {listOpen ? (
        <div className="sx-card-list">
          <ol aria-label="Lessons">
            {lessons.map((item, i) => (
              <li key={item.id}>
                <button ref={i === number ? here : undefined} type="button" className="sx-card-row" aria-label={`Lesson ${i + 1}, ${item.name}, ${count(item.count, 'page')}`} aria-current={i === number ? 'true' : undefined} onClick={() => openLesson(item.id)}>
                  <span className="sx-card-row-number">{i + 1}</span>
                  <span className="sx-card-row-name">{item.name}</span>
                  <span className="sx-card-row-line">{count(item.count, 'page')}</span>
                  {i === number ? <Play fill="currentColor" strokeWidth={0} aria-hidden="true" /> : null}
                </button>
              </li>
            ))}
          </ol>
          <footer className="sx-card-foot">
            <span>{published ? 'Published' : 'Only you can see it'}</span>
            {published ? <button type="button" disabled={busy === 'take-back'} onClick={() => void takeBack()}>Take Back</button>
              : <button type="button" onClick={() => void openInSyntax()}>Open in Syntax</button>}
          </footer>
        </div>
      ) : lesson?.pages ? (
        <LessonPlayer
          lessonId={lesson.id}
          lessonName={lesson.name}
          pages={lesson.pages}
          at={arriving ? card.draft!.pageAt : chosen ? 0 : start.at}
          arriving={arriving}
          writing={arriving ? card.draft!.writing : null}
          was={arriving ? undefined : snapshot?.was}
          changedBy={ai}
          lessonNumber={number + 1}
          lessons={lessons.length}
          onNextLesson={!arriving && next ? () => openLesson(next.id) : undefined}
          end={{ label: 'Open in Syntax', press: () => void openInSyntax() }}
          noCode={noCode ? { label: 'Open in Syntax', press: () => void openInSyntax() } : undefined}
          endNote="Your answers here are not kept. Open it in Syntax to keep your progress."
        />
      ) : (
        <div className="sx-card-blank" role="status">
          {lost ? <><p>Syntax did not answer, so this lesson is not here yet.</p><Key size="small" width="words" onClick={() => setLost(false)}>Try Again</Key></> : <p>Opening the lesson</p>}
        </div>
      )}
    </>,
  )
}
