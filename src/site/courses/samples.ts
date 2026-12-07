import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { formatUtcDayKey, parseLocalDayKey, type LessonFinishRecord } from './activityStore'
import type { SiteCourse } from './types'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

interface SampleCourseBlueprint {
  id: string
  name: string
  subject: string
  author: string
  quietLine: string
  hue: CourseCoverHue
  art: CourseArtKind
  coverDescription: string
  lessons: ReadonlyArray<{ id: string; name: string }>
  inSampleLibrary: boolean
  completedCount: number
  lastOpenedOffsetMs: number | null
  addedOffsetMs: number
}

const SAMPLE_BASE_NOW = 1_765_000_000_000

/**
 * Six invented sample courses used only when VITE_SYNTAX_SAMPLES=1 is set
 * (or in explicit test fixtures). Every course is marked isSample: true and
 * uses original names and geometric SVG covers drawn by CourseCover.
 */
const SAMPLE_BLUEPRINTS: readonly SampleCourseBlueprint[] = [
  {
    id: 'sample-curves-and-motion',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Trace speed, slope, and bending paths visually.',
    hue: 'blue',
    art: 'arc',
    coverDescription: 'Parabolic arc with motion arrow on a blue grid',
    lessons: [
      { id: 'cm-1', name: 'Distance over time' },
      { id: 'cm-2', name: 'Average speed' },
      { id: 'cm-3', name: 'Steeper curves' },
      { id: 'cm-4', name: 'Turning points' },
      { id: 'cm-5', name: 'Area under a path' },
      { id: 'cm-6', name: 'Acceleration' },
      { id: 'cm-7', name: 'Curved trajectories' },
      { id: 'cm-8', name: 'Putting motion together' },
    ],
    inSampleLibrary: true,
    completedCount: 3,
    lastOpenedOffsetMs: 3_600_000,
    addedOffsetMs: 5 * 86_400_000,
  },
  {
    id: 'sample-patterns-in-sound',
    name: 'Patterns in Sound',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'See how waves mix, echo, and form harmonies.',
    hue: 'teal',
    art: 'wave',
    coverDescription: 'Layered teal sine waves with bright peaks',
    lessons: [
      { id: 'ps-1', name: 'Vibrations and pitch' },
      { id: 'ps-2', name: 'Loudness and height' },
      { id: 'ps-3', name: 'Adding two waves' },
      { id: 'ps-4', name: 'Standing rhythms' },
      { id: 'ps-5', name: 'Overtones' },
      { id: 'ps-6', name: 'Echoes in a room' },
    ],
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 12 * 3_600_000,
    addedOffsetMs: 4 * 86_400_000,
  },
  {
    id: 'sample-fair-games',
    name: 'Fair Games',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Weigh odds, payoffs, and surprises by hand.',
    hue: 'amber',
    art: 'dice',
    coverDescription: 'Two tilted amber dice showing pip counts',
    lessons: [
      { id: 'fg-1', name: 'Counting outcomes' },
      { id: 'fg-2', name: 'Expected value' },
      { id: 'fg-3', name: 'Streaks and luck' },
      { id: 'fg-4', name: 'Conditional draws' },
      { id: 'fg-5', name: 'Splitting a pot' },
      { id: 'fg-6', name: 'Testing a claim' },
    ],
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 2 * 86_400_000,
  },
  {
    id: 'sample-small-machines',
    name: 'Small Machines',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Build state machines, memory, and simple rules.',
    hue: 'violet',
    art: 'gate',
    coverDescription: 'Violet signal gate with two inputs and one output',
    lessons: [
      { id: 'sm-1', name: 'States and transitions' },
      { id: 'sm-2', name: 'Binary switches' },
      { id: 'sm-3', name: 'Remembering a bit' },
      { id: 'sm-4', name: 'Counting clocks' },
      { id: 'sm-5', name: 'A tiny calculator' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
  {
    id: 'sample-graphs-and-routes',
    name: 'Graphs and Routes',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Find short walks, trees, and hidden bottlenecks.',
    hue: 'emerald',
    art: 'tree',
    coverDescription: 'Branching emerald node tree with a highlighted route',
    lessons: [
      { id: 'gr-1', name: 'Nodes and links' },
      { id: 'gr-2', name: 'Euler walks' },
      { id: 'gr-3', name: 'Shortest paths' },
      { id: 'gr-4', name: 'Spanning trees' },
      { id: 'gr-5', name: 'Coloring maps' },
      { id: 'gr-6', name: 'Flow through pipes' },
      { id: 'gr-7', name: 'Matching pairs' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
  {
    id: 'sample-light-and-lenses',
    name: 'Light and Lenses',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'Bend rays through glass, mirrors, and focal points.',
    hue: 'orange',
    art: 'orbit',
    coverDescription: 'Concentric orange rings around a bright focus point',
    lessons: [
      { id: 'll-1', name: 'Shadows and rays' },
      { id: 'll-2', name: 'Bouncing off mirrors' },
      { id: 'll-3', name: 'Bending in water' },
      { id: 'll-4', name: 'Focal length' },
      { id: 'll-5', name: 'Building a telescope' },
      { id: 'll-6', name: 'Splitting white light' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
]

function blueprintToSiteCourse(bp: SampleCourseBlueprint): SiteCourse {
  const completedLessonIds = bp.lessons.slice(0, bp.completedCount).map(l => l.id)
  const nextLesson = bp.lessons[bp.completedCount] ?? bp.lessons[0] ?? null
  const lastOpenedAt = bp.lastOpenedOffsetMs !== null ? SAMPLE_BASE_NOW - bp.lastOpenedOffsetMs : null
  const finishedAt =
    bp.completedCount >= bp.lessons.length && bp.lessons.length > 0 ? lastOpenedAt : null

  return {
    id: bp.id,
    name: bp.name,
    subject: bp.subject,
    author: bp.author,
    quietLine: bp.quietLine,
    cover: {
      hue: bp.hue,
      art: bp.art,
      description: bp.coverDescription,
    },
    lessons: bp.lessons,
    progress: {
      completedLessonIds,
      lastOpenedLessonId: bp.completedCount > 0 ? (nextLesson?.id ?? null) : null,
      lastOpenedAt,
      finishedAt,
    },
    addedAt: bp.addedOffsetMs > 0 ? SAMPLE_BASE_NOW - bp.addedOffsetMs : 0,
    enabled: true,
    isSample: true,
    needsConnection: false,
  }
}

export function getSampleCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.map(blueprintToSiteCourse)
}

export function getSampleLibraryCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.filter(bp => bp.inSampleLibrary).map(blueprintToSiteCourse)
}

export function getSampleAvailableCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.filter(bp => !bp.inSampleLibrary).map(blueprintToSiteCourse)
}

export const SAMPLE_ACTIVITY_COURSE_IDS = [
  'sample-curves-and-motion',
  'sample-patterns-in-sound',
  'sample-fair-games',
] as const

export function buildSampleActivityRecords(
  todayKey: string = FIXED_PREVIEW_TODAY,
): LessonFinishRecord[] {
  const parsed = parseLocalDayKey(todayKey)
  if (!parsed) return []
  const dayMs = 86_400_000
  const todayUtc = parsed.utcMs
  const todayWeekday = new Date(todayUtc).getUTCDay()
  const startUtc = todayUtc - (364 + todayWeekday) * dayMs
  const totalDays = Math.round((todayUtc - startUtc) / dayMs)

  const out: LessonFinishRecord[] = []
  const pushCounts = (utcMs: number, counts: [number, number, number]) => {
    const localDay = formatUtcDayKey(utcMs)
    counts.forEach((count, courseIdx) => {
      const courseId = SAMPLE_ACTIVITY_COURSE_IDS[courseIdx]!
      for (let k = 1; k <= count; k += 1) {
        out.push({ courseId, lessonId: `sample-${courseIdx}-${localDay}-${k}`, localDay })
      }
    })
  }

  for (let i = 0; i <= totalDays; i += 1) {
    const utcMs = startUtc + i * dayMs
    if (utcMs >= todayUtc - 2 * dayMs) continue
    const raw = Math.sin(i * 113.23 + 43.8) * 2007
    const fraction = raw - Math.floor(raw)
    const odds = 0.39 + (0.24 * (Math.sin(i / 13) + 1)) / 2
    if (fraction >= odds) continue
    const counts: [number, number, number] = [0, 0, 0]
    const primary = i % 3
    counts[primary] = 1 + Math.floor(((odds - fraction) / odds) ** 2.1 * 6)
    if (i % 5 === 0) counts[(i + 1) % 3] = 2
    pushCounts(utcMs, counts)
  }

  pushCounts(todayUtc, [3, 2, 1])
  pushCounts(todayUtc - dayMs, [2, 0, 1])
  return out
}

const HUE_CYCLE: readonly CourseCoverHue[] = [
  'blue',
  'teal',
  'amber',
  'violet',
  'emerald',
  'orange',
  'rose',
  'indigo',
  'sky',
  'green',
  'coral',
  'plum',
]

const ART_CYCLE: readonly CourseArtKind[] = [
  'arc',
  'wave',
  'dice',
  'gate',
  'tree',
  'orbit',
  'slope',
  'path',
  'dots',
  'bars',
  'angle',
  'sort',
]

/**
 * Generates deterministic invented sample courses for stress tests (up to 400
 * cards in Library tests) without referencing any legacy course catalogue.
 */
export function buildSampleSiteCourses(count: number): SiteCourse[] {
  const base = getSampleCourses()
  const out: SiteCourse[] = []
  for (let i = 0; i < count; i += 1) {
    const seed = base[i % base.length]!
    const copyIndex = Math.floor(i / base.length)
    const id = copyIndex === 0 ? seed.id : `${seed.id}-${copyIndex + 1}`
    const name = copyIndex === 0 ? seed.name : `${seed.name} ${copyIndex + 1}`
    const total = seed.lessons.length

    let completedCount = 0
    let lastOpenedAt: number | null = null
    let finishedAt: number | null = null

    if (i < Math.min(6, Math.max(1, Math.floor(count * 0.25)))) {
      completedCount = Math.max(1, Math.min(total - 1, (i % 3) + 1))
      lastOpenedAt = SAMPLE_BASE_NOW - i * 3_600_000
    } else if (i < Math.min(10, Math.floor(count * 0.4))) {
      completedCount = total
      lastOpenedAt = SAMPLE_BASE_NOW - i * 7_200_000
      finishedAt = SAMPLE_BASE_NOW - i * 7_200_000
    }

    const completedLessonIds = seed.lessons.slice(0, completedCount).map(l => l.id)
    out.push({
      id,
      name,
      subject: seed.subject,
      author: seed.author,
      quietLine: seed.quietLine,
      cover: {
        hue: HUE_CYCLE[i % HUE_CYCLE.length]!,
        art: ART_CYCLE[i % ART_CYCLE.length]!,
        description: seed.cover.description,
      },
      lessons: seed.lessons,
      progress: {
        completedLessonIds,
        lastOpenedLessonId: completedCount > 0 ? (seed.lessons[completedCount]?.id ?? seed.lessons[0]?.id ?? null) : null,
        lastOpenedAt,
        finishedAt,
      },
      addedAt: SAMPLE_BASE_NOW - i * 86_400_000,
      enabled: true,
      isSample: true,
      needsConnection: false,
    })
  }
  return out
}
