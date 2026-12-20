// A real 6-page Syntax course on "Slope of a Line", built from real PageDoc kinds so the prototype
// renders and grades pages with Syntax's actual lesson player.
import type { PageDoc } from '@syntax-platform/course'
import type { AiWindowPage } from './mcpBridge'

export const PROTOTYPE_COURSE_ID = 'slope-of-a-line'
export const PROTOTYPE_COURSE_NAME = 'Slope of a Line'
export const PROTOTYPE_MAKER_NAME = 'Your Account'

export const PROTOTYPE_PAGES: readonly AiWindowPage[] = [
  {
    id: 'what-slope-means',
    lessonName: 'What Slope Means',
    page: {
      id: 'what-slope-means',
      kind: 'text',
      input: {
        title: 'How Steep Is a Line?',
        body: 'Slope tells you how steep a line is.\nRise is how far it goes up. Run is how far it goes across.\nDivide rise by run to get the slope.',
      },
    } as PageDoc,
  },
  {
    id: 'rise-over-run',
    lessonName: 'What Slope Means',
    page: {
      id: 'rise-over-run',
      kind: 'choose-one',
      input: {
        prompt: 'A line rises 2 for every 4 it runs. What is its slope?',
        choices: [
          { id: 'half', label: '1/2' },
          { id: 'two', label: '2' },
          { id: 'four', label: '4' },
        ],
        answer: 'half',
        why: 'Rise is 2 and run is 4, so the slope is 2 / 4 = 1/2.',
      },
    } as PageDoc,
  },
  {
    id: 'move-the-line',
    lessonName: 'See It Move',
    page: {
      id: 'move-the-line',
      kind: 'plot',
      input: {
        prompt: 'Move the sliders so the line passes through (2, 3).',
        x: { min: -5, max: 5, label: 'x' },
        y: { min: -5, max: 5, label: 'y' },
        curves: [{ name: 'f', formula: 'm*x + b', label: 'y = mx + b' }],
        sliders: [
          { name: 'm', label: 'Slope m', min: -3, max: 3, step: 0.5, start: 0 },
          { name: 'b', label: 'Start b', min: -4, max: 4, step: 1, start: 0 },
        ],
        points: [{ name: 'P', label: '(2, 3)', x: 2, y: 3, drag: 'none', step: 0.5 }],
        goal: {
          say: 'The line passes through (2, 3), for example with m = 1 and b = 1.',
          all: [{ value: 'f(2)', equals: 3 }],
        },
        why: 'At x = 2 the line is at 2m + b. Any m and b with 2m + b = 3 put it through the point.',
        hint: 'Check where the line crosses x = 2. Adjust m or b until it lands on (2, 3).',
      },
    } as PageDoc,
  },
  {
    id: 'downhill-slope',
    lessonName: 'Direction',
    page: {
      id: 'downhill-slope',
      kind: 'choose-one',
      input: {
        prompt: 'A line goes down 3 for every 1 it runs to the right. What is its slope?',
        choices: [
          { id: 'neg-three', label: '-3' },
          { id: 'three', label: '3' },
          { id: 'neg-third', label: '-1/3' },
        ],
        answer: 'neg-three',
        why: 'Going down means a negative rise (-3) over a run of 1, giving -3.',
      },
    } as PageDoc,
  },
  {
    id: 'order-steepness',
    lessonName: 'Compare Lines',
    page: {
      id: 'order-steepness',
      kind: 'put-in-order',
      input: {
        prompt: 'Put these slopes in order from flattest to steepest.',
        items: [
          { id: 'zero', label: 'Slope 0 (flat)' },
          { id: 'half', label: 'Slope 1/2' },
          { id: 'two', label: 'Slope 2' },
          { id: 'four', label: 'Slope 4' },
        ],
        why: 'A larger slope means the line climbs more for every step across.',
      },
    } as PageDoc,
  },
  {
    id: 'quick-check',
    lessonName: 'Finish Up',
    page: {
      id: 'quick-check',
      kind: 'choose-one',
      input: {
        prompt: 'Which line is completely flat?',
        choices: [
          { id: 's0', label: 'Slope 0' },
          { id: 's1', label: 'Slope 1' },
          { id: 'sn1', label: 'Slope -1' },
        ],
        answer: 's0',
        why: 'A flat line has zero rise for any run, so its slope is 0.',
      },
    } as PageDoc,
  },
]

/** Structured author edits on a single page (persisted locally and synced via updateModelContext). */
export interface PageDraftPatch {
  lessonName?: string
  headline?: string
  body?: string
  /** Choice labels (choose-one), item labels (put-in-order), or slider labels (plot), by index. */
  labels?: readonly string[]
}

/** Returns the primary editable text of a page (title for text pages, prompt for questions). */
export function getEditableHeadline(page: PageDoc): string {
  const input = page.input as Record<string, unknown>
  if (typeof input.prompt === 'string') return input.prompt
  if (typeof input.title === 'string') return input.title
  return ''
}

/** Extracts editable fields from any PageDoc so the author can edit every visible word directly. */
export function readEditableFields(item: AiWindowPage, patch?: PageDraftPatch): Required<PageDraftPatch> {
  const input = item.page.input as Record<string, unknown>
  const baseLabels: string[] = Array.isArray(input.choices)
    ? (input.choices as Array<{ label: string }>).map(c => c.label)
    : Array.isArray(input.items)
      ? (input.items as Array<{ label: string }>).map(it => it.label)
      : Array.isArray(input.sliders)
        ? (input.sliders as Array<{ label: string }>).map(s => s.label)
        : []

  return {
    lessonName: patch?.lessonName ?? item.lessonName,
    headline: patch?.headline ?? getEditableHeadline(item.page),
    body: patch?.body ?? (typeof input.body === 'string' ? input.body : ''),
    labels: patch?.labels ? [...patch.labels] : baseLabels,
  }
}

/** Applies a structured PageDraftPatch cleanly onto a PageDoc without mutating the original. */
export function applyPagePatch(page: PageDoc, patch?: PageDraftPatch): PageDoc {
  if (!patch) return page
  const input = { ...(page.input as Record<string, unknown>) }
  if (patch.headline !== undefined) {
    if (typeof input.prompt === 'string') input.prompt = patch.headline
    else if (typeof input.title === 'string') input.title = patch.headline
  }
  if (patch.body !== undefined && typeof input.body === 'string') {
    input.body = patch.body
  }
  if (patch.labels && patch.labels.length > 0) {
    if (Array.isArray(input.choices)) {
      input.choices = (input.choices as Array<{ id: string; label: string }>).map((c, i) => ({
        ...c,
        label: patch.labels![i] ?? c.label,
      }))
    } else if (Array.isArray(input.items)) {
      input.items = (input.items as Array<{ id: string; label: string }>).map((it, i) => ({
        ...it,
        label: patch.labels![i] ?? it.label,
      }))
    } else if (Array.isArray(input.sliders)) {
      input.sliders = (input.sliders as Array<{ name: string; label: string }>).map((s, i) => ({
        ...s,
        label: patch.labels![i] ?? s.label,
      }))
    }
  }
  return { ...page, input } as PageDoc
}

/** Backwards-compatible helper for simple headline-only edits. */
export function applyHeadlineEdit(page: PageDoc, edited: string | undefined): PageDoc {
  return edited === undefined ? page : applyPagePatch(page, { headline: edited })
}
