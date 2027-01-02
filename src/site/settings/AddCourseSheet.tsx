import { levelName, type CourseDoc } from '@syntax-platform/course'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FilePlus2, Link } from 'lucide-react'
import { logInfo, logWarn } from '../core/log'
import { oneLine } from '../course/oneLine'
import { CourseTags, levelTag, subjectTag, tagsOf } from '../courseRow/CourseTags'
import { syncCoursesWithServer } from '../courses/account'
import { readCourseFile } from '../courses/courseFile'
import { addressIn, foundInFile, openCourseLink, type FoundCourse, type LinkAnswer } from '../courses/courseLink'
import { coverOfDoc } from '../courses/fromDoc'
import { readSavedCourses } from '../courses/saved'
import { CourseGround, courseColorVars } from '../home/HomeDecor'
import { MakerName } from '../maker/MakerName'
import { makerPerson } from '../maker/person'
import { LessonObject } from '../pixelCards/LessonTile'
import type { NavigateOptions } from '../shell/place'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { markHasHadCourse } from '../welcome/hadCourse'
import { plainCover } from './tabs/installedItems'
import './addCourse.css'

export interface AddCourseSheetProps {
  open: boolean
  isOffline: boolean
  onClose: () => void
  onNavigate: (path: string, options?: NavigateOptions) => void
  onNotice?: (message: string, action?: { label: string; onPress: () => void }) => void
}

/** What was found, waiting for the person to say yes. */
type Shown = { kind: 'found'; course: FoundCourse; from: 'file' | 'link' } | Extract<LinkAnswer, { kind: 'have' }>

/** How long typing rests before the link is looked up. A pasted one is looked up at once. */
const TYPING_RESTS = 600

const lessonsLine = (count: number) => `${count} ${count === 1 ? 'Lesson' : 'Lessons'}`
const coursePath = (id: string) => `/course/${encodeURIComponent(id)}`

/** Adding a course: its file, or else its link. It stands over the page you are on. A course an AI made arrives by itself. */
export function AddCourseSheet({ open, isOffline, onClose, onNavigate, onNotice }: AddCourseSheetProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const pasted = useRef(false)
  const resting = useRef<number | undefined>(undefined)
  /** Counts what was asked, so only the answer to the last question is shown. */
  const asked = useRef(0)
  const [linking, setLinking] = useState(false)
  const [dragged, setDragged] = useState(false)
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<Shown | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  // Each opening starts clean; while it leaves it keeps what it showed.
  useEffect(() => {
    if (!open) return
    setLinking(false)
    setLink('')
    setBusy(false)
    setShown(null)
    setProblem(null)
    // A course an AI just made is fetched without anyone asking for it.
    let here = true
    const before = new Set(readSavedCourses().map(record => record.id))
    void syncCoursesWithServer().then(reached => {
      const added = readSavedCourses().filter(record => !before.has(record.id))
      logInfo('add', 'add.account_checked', 'Asked the account for new courses.', { reached, added: added.length })
      if (!added.length) return
      markHasHadCourse()
      if (!here) return
      const [first] = added
      if (added.length === 1) onNotice?.(`${first!.name} is in your Library`, { label: 'Open', onPress: () => onNavigate(coursePath(first!.id), { replace: true }) })
      else onNotice?.(`${added.length} new courses are in your Library`)
    })
    return () => {
      here = false
      asked.current++
      window.clearTimeout(resting.current)
    }
  }, [open])

  const clear = () => {
    asked.current++
    window.clearTimeout(resting.current)
    setBusy(false)
    setShown(null)
    setProblem(null)
  }

  const chooseFile = async (file: File | null) => {
    if (!file) return
    clear()
    const read = await readCourseFile(file)
    if (!read.ok) {
      logWarn('add', 'add.file_invalid', 'Selected file is not a valid Syntax course.', { errors: read.errors })
      setProblem('This file is not a Syntax course. Choose one that ends in .syntax.')
      return
    }
    setShown({ kind: 'found', course: foundInFile(read.course, 'file'), from: 'file' })
  }

  const look = async (text: string) => {
    clear()
    if (!text.trim()) return
    const mine = asked.current
    setBusy(true)
    const answer = await openCourseLink(text)
    if (mine !== asked.current) return
    setBusy(false)
    if (answer.kind === 'problem') setProblem(answer.say)
    else if (answer.kind === 'have') setShown(answer)
    else setShown({ ...answer, from: 'link' })
  }

  const changeLink = (text: string) => {
    setLink(text)
    clear()
    if (pasted.current) void look(text)
    else if (addressIn(text)) resting.current = window.setTimeout(() => void look(text), TYPING_RESTS)
    pasted.current = false
  }

  const add = ({ course, from }: Extract<Shown, { kind: 'found' }>) => {
    const added = course.add()
    if (!added.ok) {
      logWarn('add', 'add.install_failed', `Could not add ${course.name}.`, { id: course.id, error: added.error })
      setProblem(added.error)
      return
    }
    markHasHadCourse()
    logInfo('add', 'add.item_added', `Added ${course.name}.`, { id: added.id, kind: 'course', source: from })
    onNotice?.(`${course.name} added`, { label: 'Start', onPress: () => onNavigate(`${coursePath(added.id)}/lesson/${encodeURIComponent(added.firstLessonId)}`) })
    onNavigate(`/library?added=${encodeURIComponent(added.id)}`, { replace: true })
  }

  const startOver = () => {
    setLink('')
    clear()
  }

  const found = shown?.kind === 'found' ? shown : null

  // Anywhere in the window will do: a file let go beside the pop-up would otherwise open in the browser and leave Syntax.
  const drop = useRef(chooseFile)
  drop.current = chooseFile
  useEffect(() => {
    if (!open) return
    const holdsFile = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false
    const over = (event: DragEvent) => {
      if (!holdsFile(event)) return
      event.preventDefault()
      setDragged(true)
    }
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragged(false)
    }
    const dropped = (event: DragEvent) => {
      if (!holdsFile(event)) return
      event.preventDefault()
      setDragged(false)
      void drop.current(event.dataTransfer?.files[0] ?? null)
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', dropped)
    return () => {
      setDragged(false)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', dropped)
    }
  }, [open])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add a Course"
      testId="add-course"
      footer={shown ? (
        <div className="sx-add-keys">
          <Key tone="quiet" size="small" width="full" data-testid="add-back" onClick={startOver}>Back</Key>
          {shown.kind === 'found'
            ? <Key size="small" width="full" data-testid="add-to-library" onClick={() => add(shown)}>Add to Library</Key>
            : <Key size="small" width="full" data-testid="add-open-course" onClick={() => onNavigate(coursePath(shown.id), { replace: true })}>Open Course</Key>}
        </div>
      ) : undefined}
    >
      {shown ? (
        <div className="sx-add" data-testid="add-import-preview">
          <FoundCard
            name={shown.kind === 'found' ? shown.course.name : shown.name}
            line={shown.kind === 'have' ? 'In Your Library' : shown.course.maker ? <>By <MakerName person={makerPerson(shown.course.maker)} /></> : shown.course.author && `By ${shown.course.author}`}
            doc={shown.kind === 'found' ? shown.course.doc : shown.doc}
          />
          {found?.course.quietLine && <p className="sx-add-about">{oneLine(found.course.quietLine)}</p>}
          {found?.course.changed && <p className="sx-add-muted" data-testid="add-import-changed">{found.course.changed}</p>}
          {problem && <p className="sx-add-problem" role="alert" data-testid="add-import-error">{problem}</p>}
        </div>
      ) : (
        <div className="sx-add" data-dragged={dragged || undefined}>
          <div className="sx-add-ways">
            <Key width="full" data-testid="add-choose-file-btn" onClick={() => fileInput.current?.click()}>
              <FilePlus2 strokeWidth={2.2} aria-hidden="true" />
              {dragged ? 'Drop It Here' : 'Add File'}
            </Key>
            <Key
              tone="quiet"
              width="full"
              aria-label="Add a Link"
              aria-expanded={linking}
              data-testid="add-link-btn"
              onClick={() => {
                startOver()
                setLinking(!linking)
              }}
            >
              <Link strokeWidth={2.2} aria-hidden="true" />
            </Key>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept=".syntax,.syntaxcourse,.json"
            hidden
            data-testid="add-file-input"
            onChange={event => {
              void chooseFile(event.target.files?.[0] ?? null)
              event.target.value = ''
            }}
          />
          {linking && (
            <form
              className="sx-add-link"
              onSubmit={event => {
                event.preventDefault()
                void look(link)
              }}
            >
              <input
                type="text"
                inputMode="url"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                autoFocus
                value={link}
                onPaste={() => { pasted.current = true }}
                onChange={event => changeLink(event.target.value)}
                placeholder="Paste a Course Link"
                aria-label="Course Link"
                aria-invalid={Boolean(problem) || undefined}
                aria-describedby={problem ? 'add-problem' : undefined}
                className="sx-add-input"
                data-testid="add-link-input"
              />
              <span className="sx-add-looking" role="status">{busy ? 'Looking' : ''}</span>
            </form>
          )}
          {problem ? (
            <p id="add-problem" className="sx-add-problem" role="alert" data-testid="add-import-error">{problem}</p>
          ) : linking && isOffline ? (
            <p className="sx-add-muted" data-testid="add-link-offline-note">You are offline, so a link cannot be opened. A file still works.</p>
          ) : null}
        </div>
      )}
    </Sheet>
  )
}

/** The course that was found, in its own colour and picture. */
function FoundCard({ name, line, doc }: { name: string; line: ReactNode; doc: CourseDoc | null }) {
  const cover = doc ? coverOfDoc(doc) : null
  const picture = plainCover({ id: doc?.id ?? name, name, cover: cover ?? undefined })
  return (
    <div className="sx-add-card sx-course-colors" style={courseColorVars(picture.hue)}>
      <CourseGround courseId={picture.id} />
      <LessonObject lesson={picture} className="sx-add-card-object" />
      <div className="sx-add-card-words">
        <h3 className="sx-add-card-name">{name}</h3>
        <p className="sx-add-card-line">
          {line && <span>{line}</span>}
          {doc && <span>{lessonsLine(doc.lessons.length)}</span>}
        </p>
        {doc && <div className="sx-on-course"><CourseTags tags={tagsOf(subjectTag(doc.subject), levelTag(levelName(doc)))} /></div>}
      </div>
    </div>
  )
}
