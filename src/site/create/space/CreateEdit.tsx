// Direct words editor inside Syntax Create: every page on the left, the chosen page edited with the shared
// PageWordsEditor on the right, saving straight through createClient.
import { useMemo, useState } from 'react'
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { Button } from '../../ui/action'
import { Island } from '../../ui/island'
import { Key } from '../../ui/key'
import { notify } from '../../notice/notify'
import { kindName, previewLine } from '../pagePreview'
import { PageWordsEditor, type PageInputMap } from '../PageWordsEditor'
import { saveCourseWords, type MadeCourse } from './createClient'

export function CreateEdit({
  course,
  doc,
  startKey,
  onSaved,
  onOpen,
  onBack,
}: {
  course: MadeCourse
  doc: CourseDoc
  startKey: string | null
  onSaved: (next: MadeCourse) => void
  onOpen: () => void
  onBack: () => void
}) {
  const [workingDoc, setWorkingDoc] = useState<CourseDoc>(doc)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const pages = useMemo(
    () =>
      workingDoc.lessons.flatMap((lesson, lessonIndex) =>
        (lesson.pages ?? []).map((page, pageIndex) => ({
          key: `${lesson.id}/${page.id}`,
          lessonId: lesson.id,
          lessonIndex,
          lessonName: lesson.name,
          pageId: page.id,
          pageIndex,
          kind: page.kind,
          task: page.task ?? '',
          page,
          input: (page.input ?? {}) as PageInputMap,
        })),
      ),
    [workingDoc],
  )

  const [at, setAt] = useState(() => {
    if (startKey) {
      const exact = pages.find(item => item.key === startKey || item.key.startsWith(`${startKey}/`))
      if (exact) return exact.key
    }
    return pages[0]?.key ?? ''
  })

  const page = pages.find(item => item.key === at) ?? pages[0]

  function replacePageInput(nextInput: PageInputMap) {
    if (!page) return
    setDirty(true)
    setWorkingDoc(current => ({
      ...current,
      lessons: current.lessons.map(lesson =>
        lesson.id !== page.lessonId
          ? lesson
          : {
              ...lesson,
              pages: lesson.pages.map(item =>
                item.id !== page.pageId ? item : { ...item, input: nextInput },
              ),
            },
      ),
    }))
  }

  function updateLessonName(nextLessonName: string) {
    if (!page) return
    setDirty(true)
    setWorkingDoc(current => ({
      ...current,
      lessons: current.lessons.map(lesson =>
        lesson.id !== page.lessonId ? lesson : { ...lesson, name: nextLessonName },
      ),
    }))
  }

  async function saveNow() {
    setSaving(true)
    const reply = await saveCourseWords(course, workingDoc)
    setSaving(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setDirty(false)
    onSaved(reply.value)
    notify('Changes saved.', { tone: 'success', source: 'create' })
  }

  if (!page) {
    return (
      <div className="sx-edit">
        <div className="sx-edit-top">
          <Button variant="quiet" className="sx-space-back-btn" onClick={onBack}>
            <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
            {course.name}
          </Button>
        </div>
        <p className="sx-space-lead">This course has no pages yet.</p>
      </div>
    )
  }

  const activeIndex = pages.findIndex(item => item.key === page.key)
  const prevPage = activeIndex > 0 ? pages[activeIndex - 1] : null
  const nextPage = activeIndex >= 0 && activeIndex < pages.length - 1 ? pages[activeIndex + 1] : null

  return (
    <div className="sx-edit" data-testid="create-edit">
      <div className="sx-edit-top">
        <Button variant="quiet" className="sx-space-back-btn" onClick={onBack} data-testid="create-edit-back">
          <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" />
          {course.name}
        </Button>
        <div className="sx-edit-top-right">
          <span className="sx-edit-saved" data-dirty={dirty || undefined} role="status">
            {dirty ? (
              <span className="sx-edit-dirty-dot" aria-hidden="true" />
            ) : (
              <Check size={15} strokeWidth={2.4} aria-hidden="true" />
            )}
            {dirty ? 'Unsaved changes' : 'Saved'}
          </span>
          <span className="sx-edit-top-keys">
            <Key
              tone={dirty ? 'ink' : 'quiet'}
              size="small"
              width="words"
              disabled={!dirty || saving}
              onClick={() => void saveNow()}
              data-testid="create-edit-save"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Key>
            <Button variant="outline" onClick={onOpen}>
              <Play size={15} strokeWidth={2.2} aria-hidden="true" />
              Open
            </Button>
          </span>
        </div>
      </div>

      <div className="sx-edit-cols">
        <Island as="div" className="sx-edit-outline-island">
          <nav className="sx-edit-outline" aria-label="Every page">
            {workingDoc.lessons.map((lesson, lessonIndex) => (
              <section key={lesson.id}>
                <h3 className="sx-edit-lesson">
                  <span>Lesson {lessonIndex + 1}</span>
                  {lesson.name}
                </h3>
                <ol>
                  {pages
                    .filter(item => item.lessonId === lesson.id)
                    .map(item => (
                      <li key={item.key}>
                        <button
                          type="button"
                          className="sx-edit-row"
                          aria-current={item.key === page.key ? 'page' : undefined}
                          onClick={() => setAt(item.key)}
                        >
                          <span className="sx-edit-row-num">{item.pageIndex + 1}</span>
                          <span className="sx-edit-row-words">
                            <span className="sx-edit-row-kind">{kindName(item.kind)}</span>
                            <span className="sx-edit-row-preview">{previewLine(item.input, item.task)}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                </ol>
              </section>
            ))}
          </nav>
        </Island>

        <Island as="div" className="sx-edit-sheet-island">
          <div className="sx-edit-sheet-head">
            <span className="sx-edit-where">
              Lesson {page.lessonIndex + 1} · Page {page.pageIndex + 1} of {pages.filter(i => i.lessonId === page.lessonId).length}
            </span>
            <span className="sx-space-page-kind">{kindName(page.kind)}</span>
          </div>

          <PageWordsEditor
            page={page.page}
            input={page.input}
            lessonName={page.lessonName}
            onLessonNameChange={updateLessonName}
            onChange={replacePageInput}
          />

          {pages.length > 1 && (
            <div className="sx-edit-pager">
              <Button
                variant="quiet"
                disabled={!prevPage}
                onClick={() => prevPage && setAt(prevPage.key)}
              >
                <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                Previous Page
              </Button>
              <Button
                variant="quiet"
                disabled={!nextPage}
                onClick={() => nextPage && setAt(nextPage.key)}
              >
                Next Page
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </Button>
            </div>
          )}
        </Island>
      </div>
    </div>
  )
}
