// An assignment: one of its questions and the paper it is done on, side by side; on a phone one at a time. Nothing is checked here.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { MoreHorizontal, Pencil, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { usePageEscape } from '../core/escape'
import { logInfo } from '../core/log'
import { SiteToaster } from '../notice/SiteToaster'
import { BackDrawing } from '../shell/BackArrow'
import type { NavigateOptions } from '../shell/place'
import { ConfirmDialog } from '../ui/dialog'
import { Arrive, PageWait, useLasting } from '../ui/loading'
import { MenuItem, MenuPanel, MenuSeparator } from '../ui/menu'
import { onceHistoryIsStill } from '../ui/sheet/pileHost'
import { StateBlock } from '../ui/state'
import { CapsuleControl } from '../ui/tabs'
import { useKeyboardRoom } from '../ui/useKeyboardRoom'
import { useMedia } from '../ui/useMedia'
import { Divider } from '../lesson/parts/code/workspace/Divider'
import type { Taken } from './FramePicture'
import { newId, newPaper, nextNumber, numberOf, whereToOpen, assignmentOf, inOrder, type Question } from './model'
import { PaperView } from './PaperView'
import { PicturePart } from './PicturePart'
import { Questions, type Way } from './Questions'
import { QuestionSheet, type Asked, type Next } from './QuestionSheet'
import { letPictureGo, onElsewhere, readAssignment, readQuestion, removeAssignment, removeQuestion, renameAssignment, whoIsHere, writeQuestion } from './store'
import { SPLIT, useTools } from './tools'
import { usePaper } from './usePaper'
import { readyFor, usePicture } from './usePicture'
import 'katex/dist/katex.min.css'
import './assignments.css'

export interface AssignmentPageProps {
  id: string
  /** Which of its questions. None: where it was left. */
  question: string | null
  onNavigate: (path: string, options?: NavigateOptions) => void
  onBack: () => void
}

/** Not wide enough for both side by side. */
const ONE = '(max-width: 859px)'

export function AssignmentPage({ id, question, onNavigate, onBack }: AssignmentPageProps) {
  const [shown, setShown] = useState<{ all: Question[]; one: Question; way: Way | null } | null>(null)
  const [state, setState] = useState<'coming' | 'here' | 'failed' | 'gone'>('coming')
  const [adding, setAdding] = useState(false)
  const [next, setNext] = useState<Next | null>(null)
  const asked = useRef(0)
  const at = useRef<string | null>(null)

  /** The question there was stays on screen until the other one is read. */
  const go = useCallback(async (want: string | null, way: Way | null = null) => {
    const mine = (asked.current += 1)
    try {
      const all = await readAssignment(id)
      if (asked.current !== mine) return
      const one = all.find(one => one.id === want) ?? whereToOpen(all)
      if (one?.picture) await readyFor(one.picture)
      if (asked.current !== mine) return
      at.current = one?.id ?? null
      setShown(one ? { all, one, way } : null)
      setState(one ? 'here' : 'gone')
    } catch {
      if (asked.current === mine) setState('failed')
    }
  }, [id])
  useEffect(() => {
    if (!question || question !== at.current) void go(question)
  }, [question, go])
  useEffect(() => () => { asked.current += 1 }, [])
  useEffect(() => onElsewhere(() => {
    void readAssignment(id).then(all => setShown(was => (was && all.some(one => one.id === was.one.id) ? { ...was, all } : was)), () => undefined)
  }), [id])

  // The address says which question, and is only put right: going from one to another is no step for Back to take.
  const address = shown && `/assignments/${id}/${shown.one.id}`
  const latest = useRef(onNavigate)
  latest.current = onNavigate
  useEffect(() => {
    if (!address) return
    const clock = window.setTimeout(() => onceHistoryIsStill(() => latest.current(address, { replace: true, quiet: true })))
    return () => window.clearTimeout(clock)
  }, [address])

  const add = async (put: Asked) => {
    const now = Date.now()
    const one: Question = { id: newId(), who: whoIsHere(), assignment: id, ...put, paper: newPaper(), madeAt: now, changedAt: now }
    await writeQuestion(one)
    logInfo('assignments', 'assignments.question_added', 'Added another question to an assignment.', { count: shown!.all.length + 1, framed: Boolean(put.part) })
    setAdding(false)
    await go(one.id)
  }

  if (shown && state === 'here') {
    return (
      <>
        <Work key={shown.one.id} question={shown.one} all={shown.all} arrived={shown.way} onGo={(id, way) => void go(id, way)}
          onAdd={from => { setNext({ name: from.name, number: nextNumber(shown.all), picture: from.picture }); setAdding(true) }} onNavigate={onNavigate} onBack={onBack} />
        <QuestionSheet open={adding} next={next} taken={takenOf(shown.all, next?.picture ?? null)} onClose={() => setAdding(false)} onDone={add} />
      </>
    )
  }
  return (
    <div className="sx-asg-none">
      {state === 'gone' ? (
        <StateBlock art="not-found" title="That Assignment Is Not Here" description="It was made in another browser, or it was deleted. Assignments stay on the device they were made on."
          primaryAction={{ label: 'All Assignments', onClick: () => onNavigate('/assignments') }} />
      ) : state === 'coming' ? <PageWait /> : (
        <Arrive state="failed" onTryAgain={() => { setState('coming'); void go(question) }}
          problem={{ title: 'This Assignment Could Not Be Opened', description: 'This browser would not open what it keeps. A private window can do that.', wayOut: { label: 'Back', onClick: onBack } }}>{null}</Arrive>
      )}
    </div>
  )
}

/** What has been framed already in the same picture. */
const takenOf = (all: readonly Question[], picture: string | null, but?: string): Taken[] =>
  picture ? all.flatMap(one => (one.picture === picture && one.part && one.id !== but ? [{ number: numberOf(one), part: one.part }] : [])) : []

function Work({ question, all: read, arrived, onGo, onAdd, onNavigate, onBack }: {
  question: Question
  all: readonly Question[]
  arrived: Way | null
  onGo: (id: string, way: Way | null) => void
  onAdd: (from: Question) => void
} & Pick<AssignmentPageProps, 'onNavigate' | 'onBack'>) {
  const work = usePaper(question)
  const { about, undo, redo, canUndo, canRedo, saving } = work
  const all = inOrder(read.map(one => (one.id === about.id ? about : one)))
  const others = all.filter(one => one.id !== about.id)
  const [tools, setTools] = useTools()
  const one = useMedia(ONE)
  const [seen, setSeen] = useState<'question' | 'paper'>('question')
  const [menu, setMenu] = useState(false)
  const [asking, setAsking] = useState<'clear' | 'delete' | 'all' | null>(null)
  const [editing, setEditing] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  useKeyboardRoom(root, { alone: true })
  usePageEscape(onBack)
  const slow = useLasting(saving === 'saving', 1500)

  // Taken out in another tab: there is nothing left to work on here.
  const letGo = work.letGo
  useEffect(() => onElsewhere(id => {
    if (id !== null && id !== question.id) return
    void readQuestion(question.id).then(found => {
      if (found) return
      letGo()
      onNavigate('/assignments')
    }).catch(() => undefined)
  }), [question.id, letGo, onNavigate])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      // A field of its own, such as a label being written or the question's form, takes back its own letters.
      if (event.target instanceof HTMLInputElement || (event.target instanceof Element && event.target.closest('[role="dialog"]'))) return
      event.preventDefault()
      if (key === 'y' || event.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo])

  const remove = async () => {
    letGo()
    await removeQuestion(about).catch(() => undefined)
    logInfo('assignments', 'assignments.removed', 'Deleted a question and the work on it.')
    const at = all.findIndex(one => one.id === about.id)
    const near = all[at + 1] ?? all[at - 1]
    if (near) onGo(near.id, null)
    else onNavigate('/assignments')
  }
  const removeAll = async () => {
    letGo()
    await removeAssignment(assignmentOf(about)).catch(() => undefined)
    logInfo('assignments', 'assignments.all_removed', 'Deleted an assignment and all the work on it.', { count: all.length })
    onNavigate('/assignments')
  }
  // What could not be written down stays on screen, with its Try Again.
  const leave = async (then: () => void) => { if (await work.write()) then() }
  const chooses = (act: () => void) => () => { setMenu(false); act() }

  return (
    <div ref={root} className="sx-asg" data-one={one || undefined} data-seen={one ? seen : undefined} style={{ '--question': `${tools.question}%` } as CSSProperties} data-testid="assignment">
      <header className="sx-asg-bar">
        <div>
          <a href="/assignments" className="sx-key-tool sx-back" aria-label="Back" data-testid="assignment-back" onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            onBack()
          }}><span><BackDrawing /></span></a>
          {!one && <h1>{about.name}</h1>}
        </div>
        {one && (
          <CapsuleControl ariaLabel="What is on screen" value={seen} onChange={next => { setSeen(next); (document.activeElement as HTMLElement | null)?.blur?.() }} testId="assignment-switch"
            choices={[{ value: 'question', label: 'Question' }, { value: 'paper', label: 'Paper' }]} />
        )}
        <div>
          {saving === 'failed'
            ? <button type="button" className="sx-asg-unsaved" role="alert" onClick={() => void work.write()}>Not saved. Try Again</button>
            : !one && <span className="sx-asg-saved" role="status">{slow ? 'Saving' : 'Saved on this device'}</span>}
          {(!one || seen === 'paper') && (
            <>
              <button type="button" className="sx-key-tool" aria-label="Undo" title="Undo" disabled={!canUndo} data-testid="assignment-undo" onMouseDown={event => event.preventDefault()} onClick={undo}><span><Undo2 strokeWidth={2.2} aria-hidden="true" /></span></button>
              <button type="button" className="sx-key-tool" aria-label="Redo" title="Redo" disabled={!canRedo} data-testid="assignment-redo" onMouseDown={event => event.preventDefault()} onClick={redo}><span><Redo2 strokeWidth={2.2} aria-hidden="true" /></span></button>
            </>
          )}
          <div className="sx-asg-menu">
            <button ref={more} type="button" className="sx-key-tool" aria-label="More" aria-haspopup="menu" aria-expanded={menu} data-testid="assignment-menu" onClick={() => setMenu(open => !open)}><span><MoreHorizontal strokeWidth={2.4} aria-hidden="true" /></span></button>
            <MenuPanel open={menu} onClose={() => setMenu(false)} ariaLabel="This Question" anchorRef={more}>
              <MenuItem icon={<Pencil size={18} />} testId="question-edit" onSelect={chooses(() => setEditing(true))}>Edit the Question</MenuItem>
              <MenuItem icon={<RotateCcw size={18} />} testId="paper-clear" onSelect={chooses(() => setAsking('clear'))}>Start the Paper Again</MenuItem>
              <MenuSeparator />
              <MenuItem icon={<Trash2 size={18} />} danger testId="question-delete" onSelect={chooses(() => setAsking('delete'))}>{others.length ? 'Delete This Question' : 'Delete'}</MenuItem>
              {others.length > 0 && <MenuItem icon={<Trash2 size={18} />} danger testId="assignment-delete" onSelect={chooses(() => setAsking('all'))}>Delete the Assignment</MenuItem>}
            </MenuPanel>
          </div>
        </div>
      </header>
      <div className="sx-asg-both">
        <section className="sx-asg-window sx-asg-question" aria-label="Question" tabIndex={-1}>
          <Questions all={all} now={about} arrived={arrived} onGo={(id, way) => void leave(() => onGo(id, way))} onAdd={() => void leave(() => onAdd(about))} />
          <QuestionView name={one ? about.name : null} words={about.words} picture={about.picture} part={about.part} />
          {one && <button type="button" className="sx-asg-go" data-testid="go-to-paper" onClick={() => setSeen('paper')}>Go to the Paper</button>}
        </section>
        {!one && <Divider way="across" label="How wide the question is" at={tools.question} least={SPLIT.least} most={SPLIT.most} usual={SPLIT.usual} onMove={(at, done) => setTools({ question: at }, done)} />}
        <section className="sx-asg-window" aria-label="Paper"><PaperView work={work} tools={tools} setTools={setTools} phone={one} /></section>
      </div>
      <QuestionSheet open={editing} question={about} taken={takenOf(all, about.picture, about.id)} onClose={() => setEditing(false)} onDone={async asked => {
        work.setAbout(was => ({ ...was, ...asked }))
        if (others.length && asked.name !== about.name) await renameAssignment(assignmentOf(about), asked.name, about.id)
        if (about.picture && asked.picture !== about.picture) void letPictureGo(about.picture, about.id).catch(() => undefined)
        setEditing(false)
      }} />
      <ConfirmDialog open={asking === 'clear'} title="Start the Paper Again?" body="Everything on the paper goes. The question stays. Undo brings the work back until you leave this page." confirmLabel="Start Again"
        onCancel={() => setAsking(null)} onConfirm={() => { setAsking(null); work.change(newPaper) }} />
      <ConfirmDialog open={asking === 'delete'} title="Delete This Question?" body="The question and all your work on it are deleted from this device. This cannot be undone." confirmLabel="Delete" confirmTone="danger"
        onCancel={() => setAsking(null)} onConfirm={() => void remove()} />
      <ConfirmDialog open={asking === 'all'} title="Delete This Assignment?" body={`Its ${all.length} questions and all your work on them are deleted from this device. This cannot be undone.`} confirmLabel="Delete" confirmTone="danger"
        onCancel={() => setAsking(null)} onConfirm={() => void removeAll()} />
      <SiteToaster />
    </div>
  )
}

function QuestionView({ name, words, picture, part }: { name: string | null } & Pick<Question, 'words' | 'picture' | 'part'>) {
  const { address, missing } = usePicture(picture)
  const [large, setLarge] = useState(false)
  const [whole, setWhole] = useState(false)
  return (
    <div className="sx-asg-scroll" tabIndex={0} role="region" aria-label="The question">
      <div className="sx-asg-asked">
        {name && <h1>{name}</h1>}
        {words && <p data-testid="question-words">{words}</p>}
        {address && (
          <button type="button" className="sx-asg-picture" data-large={large || undefined} aria-label={large ? 'Make the picture smaller' : 'Make the picture larger'} onClick={() => setLarge(on => !on)}><PicturePart address={address} part={whole ? null : part} /></button>
        )}
        {address && part && <button type="button" className="sx-asg-quiet" data-testid="question-whole" onClick={() => { setWhole(on => !on); setLarge(false) }}>{whole ? 'Show Only This Question' : 'Show the Whole Page'}</button>}
        {missing && <p className="sx-asg-note">The picture of this question is no longer on this device. Edit the question to add it again.</p>}
      </div>
    </div>
  )
}
