// Paper-style 3-column interactive Course Studio inside Syntax Create:
// Left: Lesson & page outline rail (hairline border)
// Center: Shared interactive CanvasStage + playable CourseArtboards (from ../aiWindow/CanvasStage)
// Right: Paper Properties / Inspector panel (Course details or live PageWordsEditor updating the artboard in real time)
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Globe,
  List,
  Lock,
  Minus,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Scan,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import type { CourseDoc } from '@syntax-platform/course'
import { useAccount } from '../../account'
import { CourseCover } from '../../components/CourseCover'
import { notify } from '../../notice/notify'
import { Button, IconButton, TextInput } from '../../ui/action'
import { ConfirmDialog, Dialog } from '../../ui/dialog'
import { Key } from '../../ui/key'
import { LoadingBlock } from '../../ui/loading'
import { MenuItem, MenuPanel, MenuSeparator } from '../../ui/menu'
import { Sheet } from '../../ui/sheet'
import { StateBlock } from '../../ui/state'
import { usePhone, usePrefersReducedMotion } from '../../ui/useMedia'
import { CanvasStage, type CanvasStageHandle } from '../aiWindow/CanvasStage'
import { CourseArtboard } from '../aiWindow/CourseArtboard'
import type { PageDraftOverride } from '../aiWindow/cardHelpers'
import type { CardPage } from '../aiWindow/mcpBridge'
import '../aiWindow/artboard.css'
import { PageWordsEditor, type PageInputMap } from '../PageWordsEditor'
import { kindName, previewLine } from '../pagePreview'
import {
  coverOfMade,
  publishMadeCourse,
  renameMadeCourse,
  saveCourseWords,
  unpublishMadeCourse,
  type MadeCourse,
  type PublishOutcome,
} from './createClient'
import { formatChanged } from './spaceHelpers'

type InspectorTab = 'page' | 'course'

export function CourseDetailView({
  course,
  doc,
  startPublishOpen = false,
  onBack,
  onOpen,
  onUpdated,
  onRemove,
  onViewProfile,
}: {
  course: MadeCourse
  doc: CourseDoc | null
  startPublishOpen?: boolean
  onBack: () => void
  onOpen: () => void
  onUpdated: (next: MadeCourse) => void
  onRemove: () => void
  onViewProfile: (path: string) => void
}) {
  const account = useAccount()
  const phone = usePhone()
  const reduced = usePrefersReducedMotion()
  const cover = coverOfMade(course)
  const profileName = account?.displayName || 'Your Profile'

  const stageRef = useRef<CanvasStageHandle>(null)
  const [zoomPct, setZoomPct] = useState(94)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('page')
  const [phoneInspectorOpen, setPhoneInspectorOpen] = useState(false)
  const [phoneOutlineOpen, setPhoneOutlineOpen] = useState(false)
  const [solvedIds, setSolvedIds] = useState<Record<string, true>>({})

  // Live working draft of the course document for instant real-time artboard preview + Save Changes.
  const [workingDoc, setWorkingDoc] = useState<CourseDoc | null>(doc)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  // Dialog & menu states
  const [publishOpen, setPublishOpen] = useState(startPublishOpen)
  const [publishing, setPublishing] = useState(false)
  const [publishResult, setPublishResult] = useState<PublishOutcome | null>(null)
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [renameValue, setRenameValue] = useState(course.name)
  const [renaming, setRenaming] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const moreMenuId = useId()

  useEffect(() => {
    if (!dirty) setWorkingDoc(doc)
  }, [doc, dirty])

  useEffect(() => {
    if (startPublishOpen) {
      setPublishResult(null)
      setPublishOpen(true)
    }
  }, [startPublishOpen, course.id])

  const cardPages: CardPage[] = useMemo(() => {
    if (!workingDoc) return []
    const list: CardPage[] = []
    for (const lesson of workingDoc.lessons) {
      for (const page of lesson.pages) {
        list.push({ lessonId: lesson.id, lessonName: lesson.name, page })
      }
    }
    return list
  }, [workingDoc])

  const safeIndex = cardPages.length > 0 ? Math.min(focusedIndex, cardPages.length - 1) : 0
  const selectedItem = cardPages[safeIndex] ?? null
  const isEmptyCourse = Boolean(workingDoc && cardPages.length === 0)

  useEffect(() => {
    if (isEmptyCourse) setInspectorTab('course')
  }, [isEmptyCourse])

  // Build overrides map from workingDoc so CanvasStage reflects live edits immediately.
  const overrides = useMemo<Record<string, PageDraftOverride>>(() => {
    if (!dirty || !workingDoc) return {}
    const map: Record<string, PageDraftOverride> = {}
    for (const lesson of workingDoc.lessons) {
      for (const page of lesson.pages) {
        map[page.id] = { lessonName: lesson.name, input: (page.input ?? {}) as PageInputMap }
      }
    }
    return map
  }, [dirty, workingDoc])

  const selectPage = useCallback((idx: number) => {
    setFocusedIndex(idx)
    setInspectorTab('page')
    stageRef.current?.focusBoardAt(idx, 'fullscreen')
  }, [])

  const updateSelectedPageInput = useCallback(
    (nextInput: PageInputMap) => {
      if (!selectedItem) return
      setDirty(true)
      setWorkingDoc(current => {
        if (!current) return current
        return {
          ...current,
          lessons: current.lessons.map(lesson =>
            lesson.id !== selectedItem.lessonId
              ? lesson
              : {
                  ...lesson,
                  pages: lesson.pages.map(page =>
                    page.id !== selectedItem.page.id ? page : { ...page, input: nextInput },
                  ),
                },
          ),
        }
      })
    },
    [selectedItem],
  )

  const updateSelectedLessonName = useCallback(
    (nextLessonName: string) => {
      if (!selectedItem) return
      setDirty(true)
      setWorkingDoc(current => {
        if (!current) return current
        return {
          ...current,
          lessons: current.lessons.map(lesson =>
            lesson.id !== selectedItem.lessonId ? lesson : { ...lesson, name: nextLessonName },
          ),
        }
      })
    },
    [selectedItem],
  )

  const handleArtboardSave = useCallback(
    (item: CardPage, _pageNumber: number, patch: PageDraftOverride) => {
      setDirty(true)
      setWorkingDoc(current => {
        if (!current) return current
        return {
          ...current,
          lessons: current.lessons.map(lesson =>
            lesson.id !== item.lessonId
              ? lesson
              : {
                  ...lesson,
                  name: patch.lessonName ?? lesson.name,
                  pages: lesson.pages.map(page =>
                    page.id !== item.page.id ? page : { ...page, input: patch.input ?? page.input },
                  ),
                },
          ),
        }
      })
    },
    [],
  )

  const saveNow = useCallback(async () => {
    if (!workingDoc || !dirty) return
    setSaving(true)
    const reply = await saveCourseWords(course, workingDoc)
    setSaving(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setDirty(false)
    onUpdated(reply.value)
    notify('Changes saved.', { tone: 'success', source: 'create' })
  }, [course, dirty, onUpdated, workingDoc])

  async function confirmPublish() {
    setPublishing(true)
    const reply = await publishMadeCourse(course)
    setPublishing(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setPublishResult(reply.value)
    onUpdated({
      ...course,
      listed: true,
      publishedVersion: reply.value.publishedVersion,
      maker: { id: account?.uid ?? 'me', name: reply.value.makerName, official: false },
    })
  }

  async function confirmUnpublish() {
    setUnpublishOpen(false)
    const reply = await unpublishMadeCourse(course)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    onUpdated(reply.value)
    notify(`"${course.name}" is now Only You.`, { tone: 'success', source: 'create' })
  }

  async function submitRename() {
    const clean = renameValue.trim()
    if (!clean) return
    setRenaming(true)
    const reply = await renameMadeCourse(course, clean)
    setRenaming(false)
    if (!reply.ok) {
      notify(reply.say, { tone: 'error', source: 'create' })
      return
    }
    setRenameOpen(false)
    onUpdated(reply.value)
    notify(`Renamed to "${reply.value.name}".`, { tone: 'success', source: 'create' })
  }

  const inspectorBody = (
    <div className="sx-studio-inspector-inner">
      <div className="sx-studio-inspector-tabs" role="tablist" aria-label="Inspector">
        <button
          type="button"
          role="tab"
          aria-selected={inspectorTab === 'page'}
          className={inspectorTab === 'page' ? 'sx-studio-itab is-on' : 'sx-studio-itab'}
          onClick={() => setInspectorTab('page')}
        >
          Page
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={inspectorTab === 'course'}
          className={inspectorTab === 'course' ? 'sx-studio-itab is-on' : 'sx-studio-itab'}
          onClick={() => setInspectorTab('course')}
        >
          Course
        </button>
      </div>

      {inspectorTab === 'page' && selectedItem ? (
        <div className="sx-studio-inspector-scroll" data-testid="create-edit">
          <div className="sx-studio-prop-head">
            <span className="sx-studio-prop-kicker">Page {safeIndex + 1}</span>
            <span className="sx-studio-prop-kind">{kindName(selectedItem.page.kind)}</span>
          </div>
          <PageWordsEditor
            page={selectedItem.page}
            input={(selectedItem.page.input ?? {}) as PageInputMap}
            lessonName={selectedItem.lessonName}
            onLessonNameChange={updateSelectedLessonName}
            onChange={updateSelectedPageInput}
          />
        </div>
      ) : (
        <div className="sx-studio-inspector-scroll">
          <div className="sx-studio-course-cover">
            <CourseCover
              course={{
                id: course.id,
                name: course.name,
                completedLessons: 0,
                totalLessons: Math.max(course.lessons, 1),
                hasOpenedLesson: false,
                hue: cover.hue,
                art: cover.art,
              }}
              showBadgeSlot={false}
              showProgressLine={false}
            />
          </div>
          <div className="sx-studio-prop-section">
            <div className="sx-studio-prop-label">Title</div>
            <div className="sx-studio-prop-val">{course.name}</div>
          </div>
          {course.description && (
            <div className="sx-studio-prop-section">
              <div className="sx-studio-prop-label">About</div>
              <div className="sx-studio-prop-muted">{course.description}</div>
            </div>
          )}
          <div className="sx-studio-prop-section">
            <div className="sx-studio-prop-label">Details</div>
            <div className="sx-studio-prop-muted">
              {course.lessons} {course.lessons === 1 ? 'lesson' : 'lessons'} · {cardPages.length}{' '}
              {cardPages.length === 1 ? 'page' : 'pages'}
              {course.aiName ? ` · With ${course.aiName}` : ''}
              {` · ${formatChanged(course.updatedAt)}`}
            </div>
          </div>
          <div className="sx-studio-prop-actions">
            <Button
              variant="outline"
              onClick={() => {
                setRenameValue(course.name)
                setRenameOpen(true)
              }}
            >
              <Pencil size={14} strokeWidth={2} aria-hidden="true" />
              Rename Course
            </Button>
            {course.listed && (
              <Button variant="outline" onClick={() => setUnpublishOpen(true)}>
                <Lock size={14} strokeWidth={2} aria-hidden="true" />
                Unpublish
              </Button>
            )}
          </div>
        </div>
      )}

      {dirty && (
        <div className="sx-studio-save-bar" role="status">
          <span className="sx-studio-dirty-note">
            <span className="sx-edit-dirty-dot" aria-hidden="true" />
            Unsaved edits
          </span>
          <Key size="small" width="words" disabled={saving} onClick={() => void saveNow()} data-testid="create-edit-save">
            {saving ? 'Saving...' : 'Save Changes'}
          </Key>
        </div>
      )}
    </div>
  )

  return (
    <div className="sx-studio" data-testid="space-course-detail">
      {/* Slim Paper top bar */}
      <header className="sx-studio-bar">
        <div className="sx-studio-bar-left">
          <Button variant="quiet" className="sx-space-back-btn" onClick={onBack} data-testid="space-course-back">
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            {phone ? 'Courses' : 'Your Courses'}
          </Button>
          {!phone && (
            <>
              <span className="sx-studio-bar-sep" aria-hidden="true" />
              <h1 className="sx-studio-title">{course.name}</h1>
              <span className="sx-space-who sx-space-who-pill" data-published={course.listed || undefined} data-testid="space-course-state">
                {course.listed ? <Globe size={13} strokeWidth={2} aria-hidden="true" /> : <Lock size={13} strokeWidth={2} aria-hidden="true" />}
                {course.listed ? 'Published' : 'Only You'}
              </span>
            </>
          )}
        </div>

        {!phone && !isEmptyCourse && (
          <div className="sx-studio-bar-mid" aria-label="Canvas zoom">
            <div className="sx-studio-zoom-group" role="group" aria-label="Zoom">
              <button
                type="button"
                className="sx-studio-tool"
                onClick={() => stageRef.current?.nudgeZoom(0.84)}
                aria-label="Zoom out"
                title="Zoom out"
              >
                <Minus size={14} strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="sx-studio-zoom-pct">{zoomPct}%</span>
              <button
                type="button"
                className="sx-studio-tool"
                onClick={() => stageRef.current?.nudgeZoom(1.18)}
                aria-label="Zoom in"
                title="Zoom in"
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sx-studio-tool"
                onClick={() => stageRef.current?.fitAllBoards()}
                aria-label="Fit all pages"
                title="Fit all pages"
              >
                <Scan size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="sx-studio-bar-right">
          {phone && (
            <Button
              size="compact"
              variant="outline"
              onClick={() => setPhoneInspectorOpen(true)}
              data-testid="space-course-edit"
            >
              <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
              Edit
            </Button>
          )}
          {!phone && !isEmptyCourse && (
            <Button size="compact" variant="outline" onClick={onOpen} data-testid="space-course-open">
              <Play size={14} strokeWidth={2.2} aria-hidden="true" />
              Open
            </Button>
          )}
          {!course.listed ? (
            <Key
              size="small"
              width="words"
              onClick={() => {
                setPublishResult(null)
                setPublishOpen(true)
              }}
              data-testid="space-course-publish"
            >
              <Globe size={14} strokeWidth={2} aria-hidden="true" />
              Publish
            </Key>
          ) : (
            <Key
              tone="quiet"
              size="small"
              width="words"
              onClick={() => onViewProfile('/profile')}
              data-testid="space-course-view-profile"
            >
              <ExternalLink size={14} strokeWidth={2} aria-hidden="true" />
              Profile
            </Key>
          )}
          <div className="sx-space-more-wrap">
            <IconButton
              ref={moreRef}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-controls={moreOpen ? moreMenuId : undefined}
              data-testid="space-course-more"
              onClick={() => setMoreOpen(open => !open)}
            >
              <MoreHorizontal size={18} strokeWidth={2} aria-hidden="true" />
            </IconButton>
            <MenuPanel
              open={moreOpen}
              onClose={restoreFocus => {
                setMoreOpen(false)
                if (restoreFocus) requestAnimationFrame(() => moreRef.current?.focus())
              }}
              id={moreMenuId}
              ariaLabel={`More options for ${course.name}`}
              align="end"
              anchorRef={moreRef}
              testId="space-course-more-menu"
            >
              {phone && !isEmptyCourse && (
                <MenuItem
                  icon={<Play size={16} strokeWidth={2} />}
                  onSelect={() => {
                    setMoreOpen(false)
                    onOpen()
                  }}
                  testId="space-course-open"
                >
                  Open Course
                </MenuItem>
              )}
              <MenuItem
                icon={<Pencil size={16} strokeWidth={2} />}
                onSelect={() => {
                  setMoreOpen(false)
                  setRenameValue(course.name)
                  setRenameOpen(true)
                }}
                testId="space-course-rename"
              >
                Rename Course
              </MenuItem>
              {course.listed && (
                <MenuItem
                  icon={<Lock size={16} strokeWidth={2} />}
                  onSelect={() => {
                    setMoreOpen(false)
                    setUnpublishOpen(true)
                  }}
                  testId="space-course-unpublish"
                >
                  Unpublish
                </MenuItem>
              )}
              <MenuSeparator />
              <MenuItem
                icon={<Trash2 size={16} strokeWidth={2} />}
                danger
                onSelect={() => {
                  setMoreOpen(false)
                  setRemoveOpen(true)
                }}
                testId="space-course-remove"
              >
                Remove Course
              </MenuItem>
            </MenuPanel>
          </div>
        </div>
      </header>

      {/* Phone: single-column course head + outline list + one full-size page */}
      {phone ? (
        <div className="sx-studio-phone-body">
          <div className="sx-studio-phone-head">
            <div className="sx-studio-phone-title-row">
              <h1 className="sx-studio-phone-title">{course.name}</h1>
              <span className="sx-space-who sx-space-who-pill" data-published={course.listed || undefined} data-testid="space-course-state">
                {course.listed ? <Globe size={12} strokeWidth={2} aria-hidden="true" /> : <Lock size={12} strokeWidth={2} aria-hidden="true" />}
                {course.listed ? 'Published' : 'Only You'}
              </span>
            </div>
            {!isEmptyCourse && cardPages.length > 0 && (
              <div className="sx-studio-phone-nav">
                <Button
                  size="compact"
                  variant="quiet"
                  onClick={() => setPhoneOutlineOpen(open => !open)}
                  data-testid="studio-phone-outline-toggle"
                >
                  <List size={15} strokeWidth={2} aria-hidden="true" />
                  {phoneOutlineOpen ? 'Hide Pages' : `Pages (${cardPages.length})`}
                </Button>
                <div className="sx-studio-phone-stepper">
                  <Button
                    size="compact"
                    variant="quiet"
                    disabled={safeIndex <= 0}
                    onClick={() => setFocusedIndex(i => Math.max(0, i - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
                  </Button>
                  <span className="sx-studio-phone-count">
                    {safeIndex + 1} / {cardPages.length}
                  </span>
                  <Button
                    size="compact"
                    variant="quiet"
                    disabled={safeIndex >= cardPages.length - 1}
                    onClick={() => setFocusedIndex(i => Math.min(cardPages.length - 1, i + 1))}
                    aria-label="Next page"
                  >
                    <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {phoneOutlineOpen && workingDoc && cardPages.length > 0 && (
            <nav className="sx-studio-phone-outline" aria-label="Course pages">
              {(() => {
                let flatIdx = 0
                return workingDoc.lessons.map((lesson, lessonIndex) => (
                  <section key={lesson.id} className="sx-studio-rail-lesson">
                    <h2 className="sx-studio-rail-lesson-title">
                      <span>Lesson {lessonIndex + 1}</span>
                      {lesson.name}
                    </h2>
                    <ol>
                      {lesson.pages.map(page => {
                        const idx = flatIdx++
                        const active = idx === safeIndex
                        return (
                          <li key={page.id}>
                            <button
                              type="button"
                              className={active ? 'sx-studio-rail-row is-on' : 'sx-studio-rail-row'}
                              aria-current={active ? 'page' : undefined}
                              onClick={() => {
                                setFocusedIndex(idx)
                                setPhoneOutlineOpen(false)
                              }}
                            >
                              <span className="sx-studio-rail-num">{idx + 1}</span>
                              <span className="sx-studio-rail-words">
                                <span className="sx-studio-rail-kind">{kindName(page.kind)}</span>
                                <span className="sx-studio-rail-preview">
                                  {previewLine((page.input ?? {}) as PageInputMap, page.task)}
                                </span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  </section>
                ))
              })()}
            </nav>
          )}

          <div className="sx-studio-phone-stage">
            {!workingDoc ? (
              <LoadingBlock height={180} label="Loading course" />
            ) : isEmptyCourse ? (
              <div className="sx-studio-empty" data-testid="studio-empty-course">
                <StateBlock
                  compact
                  title="No Pages Yet"
                  description="Ask your AI to add lessons to this course, and each page will appear here."
                />
              </div>
            ) : selectedItem ? (
              <div className="sx-studio-phone-board" data-testid="studio-phone-board">
                <CourseArtboard
                  item={selectedItem}
                  pageNumber={safeIndex + 1}
                  isBuilding={false}
                  isSelected={false}
                  isProblem={false}
                  isSolved={Boolean(solvedIds[selectedItem.page.id])}
                  aiLabel={course.aiName ?? 'AI'}
                  editMode={false}
                  panMode={false}
                  override={overrides[selectedItem.page.id]}
                  onSaveOverride={patch => handleArtboardSave(selectedItem, safeIndex + 1, patch)}
                  onSolved={() => setSolvedIds(prev => (prev[selectedItem.page.id] ? prev : { ...prev, [selectedItem.page.id]: true }))}
                  onFocusBoard={() => {}}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* Desk: Paper 3-column workspace */
        <div className="sx-studio-workspace">
          {/* Left rail: Layers / Outline */}
          <aside className="sx-studio-rail" aria-label="Lessons and Pages">
            <div className="sx-studio-rail-head">Pages</div>
            {!workingDoc ? (
              <div className="sx-studio-rail-pad">
                <LoadingBlock height={100} label="Loading pages" />
              </div>
            ) : isEmptyCourse ? (
              <p className="sx-studio-rail-empty">No pages yet.</p>
            ) : (
              <div className="sx-studio-rail-list">
                {(() => {
                  let flatIdx = 0
                  return workingDoc.lessons.map((lesson, lessonIndex) => (
                    <section key={lesson.id} className="sx-studio-rail-lesson">
                      <h2 className="sx-studio-rail-lesson-title">
                        <span>Lesson {lessonIndex + 1}</span>
                        {lesson.name}
                      </h2>
                      <ol>
                        {lesson.pages.map(page => {
                          const idx = flatIdx++
                          const active = idx === safeIndex && inspectorTab === 'page'
                          const solved = Boolean(solvedIds[page.id])
                          return (
                            <li key={page.id}>
                              <button
                                type="button"
                                className={active ? 'sx-studio-rail-row is-on' : 'sx-studio-rail-row'}
                                aria-current={active ? 'page' : undefined}
                                onClick={() => selectPage(idx)}
                              >
                                <span className="sx-studio-rail-num">
                                  {solved ? <Check size={11} strokeWidth={2.6} aria-hidden="true" /> : idx + 1}
                                </span>
                                <span className="sx-studio-rail-words">
                                  <span className="sx-studio-rail-kind">{kindName(page.kind)}</span>
                                  <span className="sx-studio-rail-preview">
                                    {previewLine((page.input ?? {}) as PageInputMap, page.task)}
                                  </span>
                                </span>
                              </button>
                            </li>
                          )
                        })}
                      </ol>
                    </section>
                  ))
                })()}
              </div>
            )}
          </aside>

          {/* Center: Flat Paper Canvas with real playable CourseArtboards */}
          <div className="sx-studio-canvas-wrap">
            {!workingDoc ? (
              <div className="sx-studio-canvas-loading">
                <LoadingBlock height={200} label="Loading course canvas" />
              </div>
            ) : isEmptyCourse ? (
              <div className="sx-studio-empty" data-testid="studio-empty-course">
                <StateBlock
                  title="No Pages Yet"
                  description="Ask your AI to add lessons to this course, and each page will appear here."
                />
              </div>
            ) : (
              <CanvasStage
                ref={stageRef}
                pages={cardPages}
                displayMode="fullscreen"
                isFullDesktop
                isPhone={false}
                still={reduced}
                sidebarOpen={false}
                tool="play"
                making={false}
                following={false}
                activeIndex={safeIndex}
                focusedIndex={safeIndex}
                aiName={course.aiName ?? 'AI'}
                overrides={overrides}
                solvedIds={solvedIds}
                onZoomChange={setZoomPct}
                onUnfollow={() => {}}
                onFocusBoard={selectPage}
                onSaveOverride={handleArtboardSave}
                onSolved={pageId => setSolvedIds(prev => (prev[pageId] ? prev : { ...prev, [pageId]: true }))}
              />
            )}
          </div>

          {/* Right: Paper Properties / Live Words Inspector */}
          <aside className="sx-studio-inspector" aria-label="Properties">
            {inspectorBody}
          </aside>
        </div>
      )}

      {/* Phone Inspector Sheet (swipe-down) */}
      {phone && (
        <Sheet
          open={phoneInspectorOpen}
          onClose={() => setPhoneInspectorOpen(false)}
          title={inspectorTab === 'page' && selectedItem ? `Page ${safeIndex + 1}` : course.name}
          description="Edit page words or course details"
          testId="space-phone-inspector"
        >
          {inspectorBody}
        </Sheet>
      )}

      {/* Dialogs (Publish, Unpublish, Rename, Remove) */}
      <Dialog
        open={publishOpen}
        title={publishResult ? 'Published' : `Publish "${course.name}"?`}
        onClose={() => setPublishOpen(false)}
        testId="space-publish-dialog"
      >
        {publishResult ? (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              <strong>{course.name}</strong> is now live on <strong>{publishResult.makerName}</strong>'s profile. Anyone on Syntax can open and learn from it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Done
              </Button>
              <Key size="small" width="words" onClick={() => onViewProfile(publishResult.profilePath)} data-testid="space-publish-view-profile">
                View on Profile
              </Key>
            </div>
          </div>
        ) : (
          <div className="sx-space-dialog-body">
            <p className="sx-space-dialog-text">
              This course will appear on <strong>{profileName}</strong>'s profile under your account name. Only you can publish or unpublish it.
            </p>
            <div className="sx-space-dialog-actions">
              <Button variant="outline" onClick={() => setPublishOpen(false)}>
                Cancel
              </Button>
              <Key size="small" width="words" disabled={publishing} onClick={() => void confirmPublish()} data-testid="space-publish-confirm">
                <Globe size={15} strokeWidth={2} aria-hidden="true" />
                {publishing ? 'Publishing...' : 'Publish'}
              </Key>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={unpublishOpen}
        title={`Unpublish "${course.name}"?`}
        body="It will be taken off your profile and become Only You again. Your course and its pages stay in Syntax Create."
        confirmLabel="Unpublish"
        onConfirm={() => void confirmUnpublish()}
        onCancel={() => setUnpublishOpen(false)}
        testId="space-unpublish-dialog"
      />

      <Dialog
        open={renameOpen}
        title="Rename Course"
        onClose={() => setRenameOpen(false)}
        testId="space-rename-dialog"
      >
        <form
          className="sx-space-dialog-body"
          onSubmit={event => {
            event.preventDefault()
            void submitRename()
          }}
        >
          <label className="sx-edit-group">
            <span className="sx-edit-label">Course Name</span>
            <TextInput
              type="text"
              value={renameValue}
              onChange={event => setRenameValue(event.target.value)}
              data-testid="space-rename-input"
              autoFocus
            />
          </label>
          <div className="sx-space-dialog-actions">
            <Button variant="outline" onClick={() => setRenameOpen(false)}>
              Cancel
            </Button>
            <Key type="submit" size="small" width="words" disabled={!renameValue.trim() || renaming} data-testid="space-rename-save">
              {renaming ? 'Saving...' : 'Save Name'}
            </Key>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={removeOpen}
        title={`Remove "${course.name}"?`}
        body="It leaves Your Courses. You can press Undo right after to put it back."
        confirmLabel="Remove"
        confirmTone="danger"
        onConfirm={() => {
          setRemoveOpen(false)
          onRemove()
        }}
        onCancel={() => setRemoveOpen(false)}
        testId="space-remove-dialog"
      />
    </div>
  )
}
