import { useState } from 'react'
import { ArrowRight, Pencil, Trash2 } from 'lucide-react'
import type { SiteCourse } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'

const PREVIEWED_KEY = 'syntax.v3.aiPreviewed.v1'
const FEEDBACK_KEY = 'syntax.v3.aiFeedback.v1'

export function hasPreviewedAiLesson(courseId: string): boolean {
  try {
    const raw = localStorage.getItem(PREVIEWED_KEY)
    if (!raw) return false
    const list = JSON.parse(raw) as unknown
    return Array.isArray(list) && list.includes(courseId)
  } catch {
    return false
  }
}

export function markAiLessonPreviewed(courseId: string): void {
  try {
    const raw = localStorage.getItem(PREVIEWED_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    if (!list.includes(courseId)) {
      list.push(courseId)
      localStorage.setItem(PREVIEWED_KEY, JSON.stringify(list))
    }
  } catch {
    // Ignore storage errors.
  }
}

export function readAiFeedback(courseId: string): 'yes' | 'no' | null {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, unknown>
    const val = map?.[courseId]
    return val === 'yes' || val === 'no' ? val : null
  } catch {
    return null
  }
}

export function saveAiFeedback(courseId: string, answer: 'yes' | 'no'): void {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY)
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {}
    map[courseId] = answer
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Preview sheet for AI-made lessons (R14):
 * Plain words "Made With AI" (no sparkle glyph), step outline and first-step preview,
 * Start Lesson, and Not What I Wanted (Remove or Change It in Create).
 */
export function AiPreviewSheet({
  course,
  makerName,
  open,
  onClose,
  onStart,
  onRemove,
  onEditInCreate,
}: {
  course: SiteCourse | null
  makerName?: string
  open: boolean
  onClose: () => void
  onStart: (course: SiteCourse) => void
  onRemove: (course: SiteCourse) => void
  onEditInCreate: (course: SiteCourse) => void
}) {
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'
  const [showNotWanted, setShowNotWanted] = useState(false)

  if (!course) return null

  const firstLesson = course.lessons[0]
  const firstPage = firstLesson?.pages?.[0]
  const firstPrompt =
    firstPage && 'prompt' in firstPage && typeof firstPage.prompt === 'string'
      ? firstPage.prompt
      : firstPage && 'body' in firstPage && typeof firstPage.body === 'string'
        ? firstPage.body
        : course.quietLine

  return (
    <Sheet
      open={open}
      onClose={() => {
        setShowNotWanted(false)
        onClose()
      }}
      title="Preview"
      testId="ai-preview-sheet"
    >
      <div className="sx-ai-preview-body">
        <div className="sx-ai-preview-head">
          <span className="sx-ai-preview-art" aria-hidden="true">
            <PixelSceneCanvas
              scene={sceneIdForCourse(course.id)}
              hue={course.cover.hue as SyntaxHue}
              dark={dark}
              staticOnly={true}
              className="sx-course-pixel-canvas"
            />
          </span>
          <div className="sx-ai-preview-copy">
            <span className="sx-ai-words-pill" data-testid="ai-preview-pill">
              {makerName ? `Made With AI · ${makerName}` : 'Made With AI'}
            </span>
            <h3 className="sx-ai-preview-title">{course.name}</h3>
            <span className="sx-ai-preview-meta">
              {course.lessons.length} {course.lessons.length === 1 ? 'Step' : 'Steps'}
            </span>
          </div>
        </div>

        {firstPrompt && (
          <div className="sx-ai-preview-step" data-testid="ai-preview-first-step">
            <span className="sx-ai-preview-step-label">
              Step 1{firstLesson ? ` · ${firstLesson.name}` : ''}
            </span>
            <p className="sx-ai-preview-step-text">{firstPrompt}</p>
          </div>
        )}

        {course.lessons.length > 1 && (
          <ol className="sx-ai-preview-outline" aria-label="Lesson Outline">
            {course.lessons.map((lesson, idx) => (
              <li key={lesson.id} className="sx-ai-preview-outline-item">
                <span className="sx-ai-preview-num">{idx + 1}</span>
                <span>{lesson.name}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="sx-ai-preview-actions">
          <Key
            width="full"
            data-testid="ai-preview-start"
            onClick={() => {
              markAiLessonPreviewed(course.id)
              setShowNotWanted(false)
              onStart(course)
            }}
          >
            <span>Start Lesson</span>
            <ArrowRight size={16} strokeWidth={2.4} aria-hidden="true" />
          </Key>

          <Key
            width="full"
            tone="quiet"
            data-testid="ai-preview-not-wanted"
            onClick={() => setShowNotWanted(v => !v)}
          >
            Not What I Wanted
          </Key>
        </div>

        {showNotWanted && (
          <div className="sx-ai-not-wanted-box" data-testid="ai-preview-not-wanted-actions">
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="ai-preview-edit-create"
              onClick={() => {
                setShowNotWanted(false)
                onEditInCreate(course)
              }}
            >
              <Pencil size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Change It in Create</span>
            </Key>
            <Key
              size="small"
              width="words"
              tone="quiet"
              data-testid="ai-preview-remove"
              onClick={() => {
                setShowNotWanted(false)
                onRemove(course)
              }}
            >
              <Trash2 size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Remove</span>
            </Key>
          </div>
        )}
      </div>
    </Sheet>
  )
}
