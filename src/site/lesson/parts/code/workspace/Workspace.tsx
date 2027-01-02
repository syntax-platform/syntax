// A place to work, in windows. The code is always on the left, under what to do. On the right is the explaining, and what
// the code does: its output and its tests. In a lesson the one key, Run, shows what the program prints and checks it.
// On a phone the same windows are places to switch between.
import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ComponentType, type CSSProperties } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CodeXml, Lock, Play, RotateCcw, Square, Undo2 } from 'lucide-react'
import type { PageDoc } from '@syntax-platform/course'
import type { Stopped } from '@syntax-platform/course/parts/code/run'
import { taskOfWorkspace, type WorkspaceAnswer, type WorkspaceInput } from '@syntax-platform/course/parts/workspace/declaration'
import { rulesOf, type WorkLanguage } from '@syntax-platform/course/languages'
import { filesNow, markOfFiles, placeOf, startFiles, workStopped, type WorkFiles, type WorkTask } from '@syntax-platform/course/parts/workspace/run'
import type { PageContext, PageSide } from '../../../../course/pageTypes'
import { Key } from '../../../../ui/key'
import { CapsuleControl } from '../../../../ui/tabs'
import { useMedia } from '../../../../ui/useMedia'
import { byThumb, keepsKeyboard, piecesFor } from '../pieces'
import { useLessonTyping } from '../useLessonTyping'
import { Divider } from './Divider'
import { editingOf, type Editing } from './editing'
import { keep, readKept } from './kept'
import { isLarge, useArrival, type Asks } from '../engine/language'
import { askedIn, isAsking, Results, ResultTabs, verdictOf, type Checked, type Played, type ResultTab } from './Results'
import { LEAST, MOST, USUAL, useSplit } from './split'
import { Teach } from './Teach'
import type { Slip, Way, WorkEditorHandle, WorkEditorProps } from './WorkEditor'
import './workspace.css'

type Editor = ComponentType<WorkEditorProps>
interface Tools { Editor: Editor; editing: Editing | null }
const loaded = new Map<WorkLanguage, Tools>()
const coming = new Map<WorkLanguage, Promise<void>>()
/** Asked for once. One that did not arrive is asked for again. */
function fetchEditor(language: WorkLanguage): Promise<void> {
  const fetching = coming.get(language) ?? Promise.all([import('./WorkEditor'), editingOf(language)])
    .then(([module, editing]) => { loaded.set(language, { Editor: module.default, editing }) }, () => { coming.delete(language) })
  coming.set(language, fetching)
  return fetching
}

/** Fetches what a workspace needs before its lesson reaches it. Of a large language only the way to it, until that lesson is open. */
export function fetchWorkspace(task: Asks, open = true) {
  void fetchEditor(task.language)
  void import('../runner').then(all => (!open && isLarge(task) ? all.fetchWay(task) : all.warmUpWork(task)), () => undefined)
}

function useEditor(language: WorkLanguage): Tools | null {
  const [tools, setTools] = useState(() => loaded.get(language) ?? null)
  useEffect(() => {
    let gone = false
    if (!loaded.has(language)) void fetchEditor(language).then(() => { if (!gone) setTools(loaded.get(language) ?? { Editor: PlainEditor, editing: null }) })
    return () => { gone = true }
  }, [language])
  return tools
}

/** Where the editor cannot be fetched, a plain box to write in takes its place, so the lesson goes on. */
function PlainEditor({ ref, files, open, readOnly, onChange, onFocus }: WorkEditorProps) {
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(files.map(file => [file.name, file.code])))
  const box = useRef<HTMLTextAreaElement>(null)
  const write = (code: string) => {
    setTexts(all => ({ ...all, [open]: code }))
    onChange(open, code)
  }
  useImperativeHandle(ref, () => ({
    focus: () => box.current?.focus(), blur: () => box.current?.blur(), go: () => box.current?.focus(), move: () => undefined, places: () => ({}),
    replace: next => setTexts(all => ({ ...all, ...next })), type: piece => write(texts[open] + piece),
  }))
  return <textarea ref={box} className="sx-work-plain" data-testid="work-input" aria-label={open} value={texts[open]} readOnly={readOnly || files.find(file => file.name === open)?.locked}
    spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={event => write(event.target.value)} onFocus={() => onFocus(true)} onBlur={() => onFocus(false)} />
}

/** The code as it stands until the editor is here, in the same place, so nothing is empty and nothing moves. */
const StillCode = ({ code }: { code: string }) => (
  <div className="sx-work-still cm-editor" data-testid="work-still">
    <div className="cm-scroller">
      <div className="cm-content">
        {code.split('\n').map((line, n) => {
          const indent = /^ */.exec(line)![0].length
          return <div key={n}><span className="cm-gutters cm-lineNumbers"><span className="cm-gutterElement">{n + 1}</span></span><span className="cm-line" style={indent ? { '--indent': indent } as CSSProperties : undefined}>{line || '\u200b'}</span></div>
        })}
      </div>
    </div>
  </div>
)

/** Typing is written down this long after the last key, not on every one. */
const SETTLE_MS = 250
/** A program that takes long to make is made this long after the last key, before Run is pressed. */
const AHEAD_MS = 500
/** Most runs are over before anyone could read "Running", so what was there stays until one is late. */
const LATE_MS = 300
/** The language is nearly always ready before Run is pressed. When it is not, the button says so after this. */
const WAIT_MS = 120
const NOTHING_YET: readonly string[] = []
/** A program still at work after this can be stopped. */
const STOP_MS = 500
/** Not wide enough, or not high enough, for everything side by side. */
const PLACES = '(max-width: 859px), (max-height: 500px)'
type Place = 'task' | 'code' | 'results'
const ARROWS: [Way, ComponentType<{ 'aria-hidden': 'true' }>][] = [['left', ArrowLeft], ['right', ArrowRight], ['up', ArrowUp], ['down', ArrowDown]]

/** An arrow goes on moving while it is held, as on a keyboard. */
function holdKey(event: React.PointerEvent, move: () => void) {
  keepsKeyboard(event)
  move()
  let clock = window.setTimeout(function again() {
    move()
    clock = window.setTimeout(again, 60)
  }, 360)
  const ends = ['pointerup', 'pointercancel', 'blur'] as const
  const end = () => {
    window.clearTimeout(clock)
    ends.forEach(name => window.removeEventListener(name, end))
  }
  ends.forEach(name => window.addEventListener(name, end))
}

const same = (one: WorkFiles, other: WorkFiles) => Object.keys(one).every(name => one[name] === other[name])

/** The mistake a check stopped on: the program's own, or that of the first test it stopped in. */
const stopOf = ({ run }: Checked) => run.stopped ?? run.tests.find(test => test.stopped)?.stopped ?? null
function slipOf(task: WorkTask, files: WorkFiles, stopped: Stopped | null): Slip | null {
  const at = stopped && placeOf(task, files, stopped)
  return at && { ...at, say: workStopped(task, files, stopped) }
}

export function WorkspacePage({ page, context }: { page: PageDoc; context: PageContext }) {
  const input = page.input as WorkspaceInput
  const task = useMemo(() => taskOfWorkspace(input), [input])
  const start = useMemo(() => startFiles(task), [task])
  const answer = (context.answer.value ?? { files: start }) as WorkspaceAnswer
  const { evaluation } = context.answer
  const over = evaluation === 'correct' || evaluation === 'revealed'
  /** In a lesson there is one key, the lesson's own Run, which runs the program and checks it. */
  const oneButton = !!context.press && !!context.onSide
  const oneKey = useRef(oneButton)
  oneKey.current = oneButton
  const tools = useEditor(task.language)
  const editor = useRef<WorkEditorHandle>(null)
  const teach = useRef<{ showTask(): void }>(null)
  const inPlaces = useMedia(PLACES)
  const [split, setSplit] = useSplit()

  const [files, setFiles] = useState<WorkFiles>(answer.files)
  // Where they were, and what the last run said, when the page is opened again.
  const id = useMemo(() => `${page.id}-${markOfFiles(start)}`, [page.id, start])
  const [kept] = useState(() => readKept(id))
  // A question-first page shows the question alone the first time, and the code once the learner opens it. Coming back to
  // a page they have worked on, by running, checking or changing it, opens straight on the code. Being on the page is not work.
  const worked = !!kept && (!!kept.played || !!kept.checked || kept.lastRun != null)
  const [shut, setShut] = useState(() => !!input.questionFirst && !worked && same(answer.files, start) && !over)
  const [opened, setOpened] = useState(false)
  const [open, setOpen] = useState(() => (task.files.find(file => file.name === kept?.open) ?? task.files.find(file => file.solution !== undefined) ?? task.files[0]!).name)
  const [place, setPlace] = useState<Place>(kept?.place ?? 'task')
  const [tab, setTab] = useState<ResultTab>(kept?.tab ?? 'tests')
  const [played, setPlayed] = useState<Played | null>(kept?.played ?? null)
  const [checked, setChecked] = useState<Checked | null>(kept?.checked ?? null)
  const [live, setLive] = useState<readonly string[] | null>(null)
  const [checking, setChecking] = useState(false)
  const [failed, setFailed] = useState<ResultTab | null>(null)
  const [typing, setTyping] = useState(false)
  const [wasReset, setWasReset] = useState<WorkFiles | null>(null)
  /** Which run spoke last, so that only its mistake is marked in the code. */
  const [lastRun, setLastRun] = useState<ResultTab | null>(kept?.lastRun ?? null)
  const [slip, setSlip] = useState<Slip | null>(() => {
    const last = kept?.lastRun === 'output' ? kept.played && !isAsking(kept.played) ? { stopped: kept.played.raw.stopped, files: kept.played.files } : null
      : kept?.lastRun === 'tests' && kept.checked ? { stopped: stopOf(kept.checked), files: kept.checked.files } : null
    return last && !over && same(last.files, answer.files) ? slipOf(task, last.files, last.stopped) : null
  })
  /** After Show Answer the learner can still look at what they wrote. */
  const [mine, setMine] = useState(false)

  // What the lesson has been told. When its answer differs from this, the lesson changed it: Show Answer, or Start Over.
  const told = useRef<WorkFiles>(answer.files)
  const typed = useRef<WorkFiles>(answer.files)
  const clock = useRef(0)
  const latest = useRef({ context, over })
  latest.current = { context, over }

  const tell = useCallback((ran?: WorkspaceAnswer['ran']) => {
    window.clearTimeout(clock.current)
    clock.current = 0
    const { context: { answer: { value, evaluation }, setAnswer }, over } = latest.current
    if (over || (!ran && same(told.current, typed.current))) return
    told.current = typed.current
    const before = value as WorkspaceAnswer | undefined
    // Typed on after Not Yet: what did not pass is still known.
    const missed = evaluation === 'incorrect-retry' ? before?.ran?.of ?? before?.missed : before?.missed
    setAnswer({ value: { files: { ...typed.current }, ...(ran ? { ran } : {}), ...(missed ? { missed } : {}) } satisfies WorkspaceAnswer, evaluation: 'unsubmitted' })
  }, [])
  const write = (next: WorkFiles) => {
    typed.current = next
    setFiles(next)
    // The first key after Not Yet turns the button back to Check at once, for whoever is quick.
    if (evaluation === 'incorrect-retry') return tell()
    window.clearTimeout(clock.current)
    clock.current = window.setTimeout(tell, SETTLE_MS)
  }
  const onChange = useRef((_name: string, _code: string) => {})
  onChange.current = (name, code) => { if (!over && Object.hasOwn(start, name)) write({ ...typed.current, [name]: code }) }
  useEffect(() => {
    if (same(told.current, answer.files)) return
    window.clearTimeout(clock.current)
    clock.current = 0
    told.current = typed.current = answer.files
    setFiles(answer.files)
    setMine(false)
    setWasReset(null)
    setSlip(null)
    editor.current?.replace(answer.files)
  }, [answer.files])
  // Leaving the page writes down what was typed last.
  useEffect(() => {
    const leaving = () => { if (clock.current) tell() }
    window.addEventListener('pagehide', leaving)
    return () => {
      window.removeEventListener('pagehide', leaving)
      leaving()
    }
  }, [tell])

  const here = useRef(true)
  useEffect(() => {
    here.current = true
    fetchWorkspace(task)
    return () => { here.current = false }
  }, [task])

  useEffect(() => {
    if (over || !rulesOf(task.language).large) return
    const wait = window.setTimeout(() => void import('../runner').then(all => all.prepareProgram(task, files)).catch(() => undefined), AHEAD_MS)
    return () => window.clearTimeout(wait)
  }, [files, over, task])

  const line = useRef<Promise<unknown>>(Promise.resolve())
  /** One run at a time: a second would cut the first off. */
  const inTurn = <T,>(work: () => Promise<T>): Promise<T> => {
    const next = line.current.then(work)
    line.current = next.catch(() => undefined)
    return next
  }
  const look = (at: ResultTab, there = true) => {
    setTab(at)
    if (there) setPlace('results')
    setFailed(null)
    if (inPlaces && there) editor.current?.blur()
  }
  const showSlip = (files: WorkFiles, stopped: Stopped | null) => {
    const next = slipOf(task, files, stopped)
    setSlip(next)
    if (next && !inPlaces) setOpen(next.file)
  }

  /** What is at work, and whether it has been long enough to offer to stop it. */
  const halt = useRef<AbortController | null>(null)
  const [atWork, setAtWork] = useState<'waits' | 'runs' | null>(null)
  const arrival = useArrival(task)
  /** `late` is told when the program itself has run for longer than most do. */
  const beginWork = (late: () => void) => {
    const work = halt.current = new AbortController()
    const clocks = [window.setTimeout(() => { if (here.current) setAtWork('waits') }, WAIT_MS)]
    const stopClocks = () => clocks.splice(0).forEach(clock => window.clearTimeout(clock))
    let began = false
    return { signal: work.signal, wasRun: () => began, onBegin() {
      began = true
      stopClocks()
      clocks.push(window.setTimeout(late, LATE_MS), window.setTimeout(() => { if (here.current) setAtWork('runs') }, STOP_MS))
    }, end() {
      stopClocks()
      if (halt.current !== work) return
      halt.current = null
      if (here.current) setAtWork(null)
    } }
  }
  useEffect(() => () => halt.current?.abort(), [])
  const come = Math.floor(arrival.part * 100)
  const side = useMemo((): PageSide => ({
    label: atWork === 'runs' ? 'Stop' : atWork ? (come < 100 ? `${come}%` : 'Starting') : 'Run',
    press: () => { if (atWork) halt.current?.abort(); else playNow.current() },
  }), [come, atWork])

  const shownFiles = mine && answer.mine ? answer.mine : over ? answer.files : files
  const playing = useRef(false)
  const seed = useRef(0)
  const play = (answers: readonly string[] = [], of: WorkFiles = over ? shownFiles : typed.current) => {
    if (playing.current) return Promise.resolve(null)
    playing.current = true
    context.cue?.('select')
    // The same chance for every answer of one game.
    if (!answers.length) seed.current = Math.random() * 2 ** 32 >>> 0
    const heard: string[] = []
    let late = false
    const show = () => { if (late && here.current) setLive([...heard]) }
    if (inPlaces || tab !== 'output') look('output')
    setFailed(null)
    setSlip(null)
    const { end, wasRun, ...work } = beginWork(() => { late = true; show() })
    return inTurn(async () => (await import('../runner')).runProgram(task, of, answers, seed.current, { ...work, onProgress(step) {
      if (step.line !== undefined) heard.push(step.line)
      show()
    } })).then(raw => {
      if (!here.current || (raw.stopped?.name === 'Halted' && !wasRun())) return null
      const now: Played = { raw, files: of, typed: answers }
      setPlayed(now)
      setLastRun('output')
      if (!isAsking(now) && same(of, typed.current)) showSlip(of, raw.stopped)
      return now
    }, () => {
      if (here.current) setFailed('output')
      return null
    }).finally(() => {
      end()
      playing.current = false
      if (here.current) setLive(null)
    })
  }

  /** Runs the tests, and says whether what is written now is what they ran on. */
  const check = async (): Promise<boolean> => {
    const of = typed.current
    const marks: (boolean | null)[] = task.tests.map(() => null)
    let came = 0
    let late = false
    let finished = false
    const show = () => { if (late && here.current) context.onMarks?.([...marks], true) }
    const { end, ...work } = beginWork(() => {
      late = true
      show()
      if (here.current) setChecking(true)
    })
    try {
      const run = await inTurn(async () => (await import('../runner')).runWork(task, of, { ...work, onProgress(step) {
        if (step.test) marks[came++] = step.test.ok
        show()
      } }))
      if (!here.current || run.stopped?.name === 'Halted') return false
      // What broke is ours or the browser's, so it is never a wrong answer.
      if (run.stopped?.name === 'NoRunner') throw new Error(run.stopped.message)
      const now = { run, files: of }
      setChecked(now)
      finished = true
      context.onMarks?.(task.tests.map((_, i) => run.tests[i]?.ok ?? false), false)
      setLastRun('tests')
      // The code comes alive where it is seen, so a phone stays with it when all is right.
      look(oneKey.current && run.right ? 'output' : 'tests', !run.right || !inPlaces)
      if (same(of, typed.current)) showSlip(of, run.right ? null : stopOf(now))
      tell({ of: run.code, right: run.right, note: verdictOf(task, run) })
      return same(of, typed.current)
    } catch {
      if (here.current) {
        look('tests')
        setFailed('tests')
      }
      return false
    } finally {
      end()
      if (late && here.current) {
        setChecking(false)
        if (!finished) context.onMarks?.(null, false)
      }
    }
  }
  const checkNow = useRef(check)
  checkNow.current = check
  const playNow = useRef(play)
  playNow.current = play
  const { beforeCheck, onSide, onWord, press } = context
  useEffect(() => {
    beforeCheck?.(() => {
      tell()
      const changed = Object.keys(start).some(name => typed.current[name]!.trim() !== start[name]!.trim())
      if (!oneKey.current) return changed ? checkNow.current() : null
      if (changed && mayCheck.current) return checkNow.current()
      if (latest.current.context.answer.evaluation === 'incorrect-retry') latest.current.context.setAnswer({ value: latest.current.context.answer.value, evaluation: 'unsubmitted' })
      // One key: Run shows what the program prints, then checks it. One that asks is the learner's to answer, and the key
      // then says Check. The program as it was given is only run.
      return playNow.current().then(now => (changed && !(now && askedIn(now)) ? checkNow.current() : false))
    })
    return () => beforeCheck?.(null)
  }, [beforeCheck, start, tell])
  /** They have run a program that asks, as it is written now. What is left is to check it. */
  const checks = oneButton && !over && lastRun === 'output' && !!played && askedIn(played) && same(played.files, files) && !same(files, start)
  const mayCheck = useRef(checks)
  mayCheck.current = checks
  useEffect(() => {
    onWord?.(checks ? 'Check' : null)
    return () => onWord?.(null)
  }, [onWord, checks])
  useEffect(() => {
    onSide?.(oneButton ? null : side)
  }, [onSide, side, oneButton])
  useEffect(() => () => onSide?.(null), [onSide])
  const pressNow = useRef(press)
  pressNow.current = press

  // The code can be run from anywhere on the page, not only from inside the editor.
  const onKey = (event: React.KeyboardEvent) => {
    if (event.defaultPrevented || event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
    event.preventDefault()
    if (event.shiftKey || oneButton) press?.()
    else play()
  }

  const keepNow = useRef(() => {})
  // While the code is still shut there is nothing of the learner's to keep.
  keepNow.current = () => { if (!shut) keep(id, { open, place, tab, cursors: { ...kept?.cursors, ...editor.current?.places() }, played, checked, lastRun }) }
  useEffect(() => {
    const wait = window.setTimeout(() => keepNow.current(), SETTLE_MS)
    return () => window.clearTimeout(wait)
  }, [files, open, place, tab, played, checked, lastRun])
  // Before the page is taken away, while the editor can still say where the cursor is.
  useLayoutEffect(() => {
    const leaving = () => keepNow.current()
    window.addEventListener('pagehide', leaving)
    return () => {
      window.removeEventListener('pagehide', leaving)
      leaving()
    }
  }, [])

  const atStart = same(files, start)
  const reset = () => {
    const back = atStart ? wasReset : start
    if (!back) return
    setWasReset(atStart ? null : files)
    setSlip(null)
    editor.current?.replace(back)
    write(back)
  }
  const go = useCallback((file: string, line: number) => {
    setOpen(file)
    setPlace('code')
    editor.current?.go(file, line)
    // The place has to be seen before it can have the keyboard, and a thumb did not ask for one.
    if (!byThumb()) requestAnimationFrame(() => editor.current?.focus())
  }, [])
  const goTo = (next: Place) => {
    editor.current?.blur()
    setPlace(next)
    if (next === 'task' && !atStart) teach.current?.showTask()
  }

  // Try Again, typing on, or Start Over, leads back to the code. So does Show Answer: the answer is there.
  const before = useRef(evaluation)
  useEffect(() => {
    const was = before.current
    before.current = evaluation
    const again = was === 'incorrect-retry' && evaluation === 'unsubmitted'
    if (!again && (evaluation !== 'revealed' || was === 'revealed')) return
    if (inPlaces) setPlace('code')
    else if (again) editor.current?.focus()
  }, [evaluation, inPlaces])

  const locked = !!task.files.find(file => file.name === open)?.locked
  const pieces = useMemo(() => {
    const now = filesNow(task, files)
    return piecesFor(task.language, (now.find(file => file.name === open) ?? now[0]!).code)
  }, [files, open, task])
  const [editorFiles] = useState(() => filesNow(task, answer.files).map((file, i) => ({ ...file, locked: task.files[i]!.locked })))
  const onType = useRef((_line: string) => {})
  onType.current = line => play([...played!.typed, line], played!.files)
  const [handlers] = useState(() => ({
    change: (name: string, code: string) => onChange.current(name, code), run: () => (oneKey.current ? pressNow.current?.() : playNow.current()), check: () => pressNow.current?.(), type: (line: string) => onType.current(line), slipGone: () => setSlip(null),
  }))
  const stale = useMemo(() => ({ output: !!played && !same(played.files, shownFiles), tests: !!checked && !over && !same(checked.files, shownFiles) }), [checked, over, played, shownFiles])
  const pressRun = oneButton && side.label === 'Run' ? () => press?.() : side.press
  const run = (held?: ComponentProps<'button'>) => (
    <Key size="small" width="words" tone="quiet" data-testid="work-run" aria-keyshortcuts="Meta+Enter Control+Enter" onClick={pressRun} {...held}><span className="sx-code-run">{checks && side.label === 'Run' ? 'Check' : <>{side.label === 'Run' ? <Play aria-hidden="true" /> : <Square aria-hidden="true" />}{side.label}</>}</span></Key>
  )

  const root = useRef<HTMLDivElement>(null)
  useLessonTyping(root, 'workspace', inPlaces && typing && !over && !locked)

  const closed = shut && !inPlaces
  const openCode = () => {
    setShut(false)
    setOpened(true)
    requestAnimationFrame(() => editor.current?.focus())
  }

  return (
    // Keys that work anywhere in the workspace. Each has a button too.
    <div ref={root} className="sx-work" data-testid="page-workspace" data-shut={closed || undefined} data-opened={opened || undefined} data-place={inPlaces ? place : undefined} data-typing={(typing && !over && !locked) || undefined} data-won={evaluation === 'correct' || undefined} data-files={task.files.length > 1 ? '' : undefined}
      style={{ '--code': `${split.code}%`, '--words': `${split.words}%` } as CSSProperties} onKeyDown={onKey}>
      {inPlaces ? (
        <CapsuleControl className="sx-work-places" ariaLabel="Parts of the Lesson" value={place} onChange={goTo} testId="work-places"
          choices={[{ value: 'task', label: 'Task' }, { value: 'code', label: 'Code' }, evaluation === 'correct' ? { value: 'results', label: `${task.tests.length}/${task.tests.length}`, ariaLabel: 'Results, every test passes', picture: <Check aria-hidden="true" /> } : { value: 'results', label: 'Results' }]} />
      ) : null}
      {/* The question stands alone on the left, as on every page where code is typed. The code is on the right, with what
          it does under it and the switch between its output and its tests over it, beside Reset. */}
      <div className="sx-work-asks">
        <Teach title={input.title} teach={input.teach} task={input.prompt} language={task.language} ref={teach}
          foot={closed ? <Key size="big" width="words" data-testid="work-open" onClick={openCode}><span className="sx-work-open-label"><CodeXml aria-hidden="true" />Open the Code</span></Key> : null} />
      </div>
      {closed ? null : <>
      {inPlaces ? null : <Divider way="across" flip label="Between the Question and the Code" at={split.code} least={LEAST.code} most={MOST.code} usual={USUAL.code} onMove={(at, done) => setSplit('code', at, done)} />}
      <div className="sx-work-coding">
        <section className="sx-work-code sx-work-window" aria-label="Code">
          <header>
            {task.files.length > 1 ? (
              <CapsuleControl size="small" className="sx-work-files" ariaLabel="Files" value={open} onChange={setOpen} testId="work-files" choices={task.files.map(file => ({
                value: file.name, label: file.name, ariaLabel: `${file.name}${file.locked ? ', read only' : ''}${slip?.file === file.name ? `, a mistake on line ${slip.line}` : ''}`,
                picture: slip?.file === file.name ? <span className="sx-work-dot" /> : file.locked ? <Lock aria-hidden="true" /> : undefined,
              }))} />
            ) : <h3>{open}</h3>}
            <div className="sx-work-tools">
            {inPlaces ? null : <ResultTabs task={task} tab={tab} onTab={setTab} checked={checked} allPass={over} />}
            {evaluation === 'revealed' && answer.mine && !same(answer.mine, answer.files) ? (
              <CapsuleControl size="small" ariaLabel="Whose Code" value={mine ? 'mine' : 'answer'} testId="work-whose" choices={[{ value: 'answer', label: 'Answer' }, { value: 'mine', label: 'Your Code' }]} onChange={next => {
                setMine(next === 'mine')
                editor.current?.replace(next === 'mine' ? answer.mine! : answer.files)
              }} />
            ) : locked ? <span className="sx-work-locked">Read Only</span> : over ? null : (
              <button type="button" className="sx-code-plain" data-testid="work-reset" disabled={atStart && !wasReset} onClick={reset}>
                {atStart && wasReset ? <><Undo2 aria-hidden="true" />Undo Reset</> : <><RotateCcw aria-hidden="true" />Reset</>}
              </button>
            )}
            {onSide ? null : run()}
            </div>
          </header>
          <div className="sx-work-write" data-over={over || undefined}>
            {tools ? <tools.Editor ref={editor} files={editorFiles} open={open} editing={tools.editing} places={kept?.cursors} readOnly={over} slip={slip} onSlipGone={handlers.slipGone} onChange={handlers.change} onRun={handlers.run} onCheck={handlers.check} onFocus={setTyping} /> : <StillCode code={editorFiles.find(file => file.name === open)?.code ?? ''} />}
          </div>
        </section>
        {inPlaces ? null : <Divider way="down" label="Between the Code and What It Does" at={split.words} least={LEAST.words} most={MOST.words} usual={USUAL.words} onMove={(at, done) => setSplit('words', at, done)} />}
        <Results task={task} tabs={inPlaces} tab={tab} onTab={setTab} played={played} live={live ?? (atWork === 'waits' ? NOTHING_YET : null)} checked={checked} checking={checking || atWork === 'waits'} failed={failed} stale={stale} allPass={over} won={evaluation === 'correct'} inCode={!inPlaces && !!tools && tools.Editor !== PlainEditor} onType={handlers.type} onGo={go} />
      </div>
      </>}
      {context.onFoot ? <div className="sx-foot-bar-slot" ref={context.onFoot} /> : null}
      {over || !inPlaces ? null : (
        <div className="sx-work-thumb">
          <div className="sx-code-pieces" role="toolbar" aria-label="Pieces of Code">
            {pieces.map((piece, i) => (
              <Fragment key={piece}>
              {i === 9 ? ARROWS.map(([way, Icon]) => <button key={way} type="button" className="sx-key-tool" aria-label={`Move ${way}`} tabIndex={-1} onPointerDown={event => holdKey(event, () => editor.current?.move(way))} onMouseDown={keepsKeyboard}><span><Icon aria-hidden="true" /></span></button>) : null}
              <button type="button" className="sx-key-tool" tabIndex={-1} onPointerDown={keepsKeyboard} onMouseDown={keepsKeyboard} onClick={() => editor.current?.type(piece)}><span>{piece.trim() || 'Tab'}</span></button>
              </Fragment>
            ))}
          </div>
          {run({ onPointerDown: keepsKeyboard, onMouseDown: keepsKeyboard, onClick: () => { editor.current?.blur(); pressRun() } })}
        </div>
      )}
    </div>
  )
}

