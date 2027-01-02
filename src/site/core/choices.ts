// The one list of what in Syntax can be chosen. Something new that only some people or some versions get, and every setting,
// is written here first, and code asks for it by name: `hasPart` (channel.ts), `useLab` (labs.ts), or the settings
// (settingsModel.ts). Code never asks which version it is to decide what to show.
//
// `npm run dev` prints this list as it starts, and all of it can be chosen for one checkout with `npm run dev:set`
// (scripts/dev-setup.mjs). So this file runs in plain Node and imports nothing but types.
import type { SitePrefs } from '../settings/settingsModel'
import type { SyntaxChannel } from './channelRule'

interface Choice {
  readonly title: string
  readonly description: string
}

/** What belongs to some versions of Syntax only. Nobody turns it on or off, except a builder in Dev. */
interface Part extends Choice {
  /** The versions that have it. One that Dev is not in starts turned off there. */
  readonly on: readonly Exclude<SyntaxChannel, 'local'>[]
}

export const PARTS = {
  versionSwitch: {
    title: 'Version Switch',
    description: 'The (i) on the About banner, which opens Alpha and leaves it.',
    on: ['alpha', 'beta', 'stable'],
  },
  lessonLinksAsk: {
    title: 'Lesson Links Ask First',
    description: 'A link to a lesson asks before it adds the course, and waits for the lessons before it. Without this it just opens.',
    on: ['alpha', 'beta', 'stable'],
  },
  logs: {
    title: 'Logs',
    description: 'What Syntax noted down while it ran, at the foot of the menu. Dev always has it on its own page.',
    on: ['alpha', 'beta'],
  },
  reportButton: {
    title: 'Report Button',
    description: 'Report, at the foot of the menu.',
    on: ['dev'],
  },
  errorDetails: {
    title: 'Error Details',
    description: 'A screen that broke also says where, for whoever fixes it.',
    on: ['dev', 'alpha', 'beta'],
  },
} as const satisfies Record<string, Part>

/**
 * One rollout stage per lab: the single source of truth for which channel gets it by default:
 * - 'opt-in':  Off by default everywhere (Dev, Beta, Stable). Learners opt in under Settings -> Labs.
 * - 'beta':    On by default on Alpha, Beta and in Dev, off by default on Stable.
 *              Beta users can still turn it off in Labs; Stable users can still preview it early.
 * - 'default': On by default everywhere, kept briefly in Labs as a safe opt-out before removing the flag.
 */
export type LabRollout = 'opt-in' | 'beta' | 'default'

interface Lab extends Choice {
  readonly rollout: LabRollout
}

/** Every experimental or rolling-out feature. It moves `'opt-in' -> 'beta' -> 'default'` in one line. */
export const LABS = {
  welcomeIntro: {
    id: 'welcomeIntro',
    title: 'Welcome Intro',
    description:
      'The first time Syntax opens, the S opens and says welcome.',
    rollout: 'beta',
  },
  oneRunButton: {
    id: 'oneRunButton',
    title: 'New Code Screen',
    description: 'Where you write code there is one button, Run, and one place that shows what you got. Code you put together from pieces runs too.',
    rollout: 'beta',
  },
  planProblems: {
    id: 'planProblems',
    title: 'Problems With a Plan',
    description: 'Maths problems on a graph with a numbered plan: first solved for you, then a line at a time, then on your own.',
    rollout: 'opt-in',
  },
  coursePictures: {
    id: 'coursePictures',
    title: 'Course Pictures',
    description: 'A course an AI makes gets its own pixel picture of what it is about. Open Syntax again after changing this.',
    rollout: 'opt-in',
  },
  assignments: {
    id: 'assignments',
    title: 'Assignments',
    description: "Do a teacher's own question by hand, with paper beside it to type and draw on. It opens from the menu, and is kept on this device only.",
    rollout: 'opt-in',
  },
  readAloud: {
    id: 'readAloud',
    title: 'The Robot',
    description: 'A robot stands in each lesson. It reads the explanations to you, points at what they speak of, and says what comes of your answer.',
    rollout: 'opt-in',
  },
  fullLessons: {
    id: 'fullLessons',
    title: 'Full Lessons',
    description: 'A whole question to work out by hand, with Draw Mode for paper beside it. It needs a computer, and Problems With a Plan turned on.',
    rollout: 'opt-in',
  },
} as const satisfies Record<string, Lab & { readonly id: string }>

export type Value = boolean | string

interface Setting {
  readonly title: string
  /** What it can be. Without any it is on or off. */
  readonly options?: readonly string[]
  /** What it is until somebody chooses. */
  readonly start: Value
}

/** Sema's own settings are on no screen while it is switched off (semaSwitch.tsx), so they are not in the list. */
type SemaPref = 'showSema' | `sema${string}`

/** Every setting a person has. A test holds that settingsModel.ts starts each of them the same way. */
export const SETTINGS = {
  theme: { title: 'Theme', options: ['system', 'light', 'dark'], start: 'system' },
  sounds: { title: 'Sounds', start: true },
  questionSide: { title: 'Question Side', options: ['left', 'top', 'right'], start: 'left' },
  drawMode: { title: 'Draw Mode', start: false },
  working: { title: 'Solve Questions', options: ['paper', 'typed'], start: 'paper' },
  showPlan: { title: 'Show Plan', start: false },
  showHints: { title: 'Show Hints', start: false },
  robot: { title: 'Robot', options: ['talks', 'quiet', 'away'], start: 'talks' },
  pace: { title: 'Robot Speed', options: ['0.8', '1', '1.25', '1.5'], start: '1' },
  logoClickTarget: { title: 'Logo Opens', options: ['home', 'library'], start: 'home' },
} as const satisfies Record<'theme' | 'sounds' | Exclude<keyof SitePrefs, SemaPref>, Setting>

export type PartId = keyof typeof PARTS
export type LabId = keyof typeof LABS
export type SettingId = keyof typeof SETTINGS
export type ChoiceId = PartId | LabId | SettingId
/** What was chosen for one checkout. What is not in it is as it starts. */
export type Chosen = Partial<Record<ChoiceId, Value>>

const has = <T extends object>(list: T, id: string): id is Extract<keyof T, string> => Object.hasOwn(list, id)
export const isPart = (id: string): id is PartId => has(PARTS, id)
export const isLab = (id: string): id is LabId => has(LABS, id)
export const isChoice = (id: string): id is ChoiceId => isPart(id) || isLab(id) || has(SETTINGS, id)

/** How something is in Dev before anybody chooses. */
export function startOf(id: ChoiceId): Value {
  if (isPart(id)) return (PARTS[id].on as readonly string[]).includes('dev')
  return isLab(id) ? LABS[id].rollout !== 'opt-in' : SETTINGS[id].start
}

/** What it can be, in the words a person types. */
export function optionsOf(id: ChoiceId): readonly string[] {
  const setting: Setting | undefined = isPart(id) || isLab(id) ? undefined : SETTINGS[id]
  return setting?.options ?? ['on', 'off']
}

/** A value as it is typed and printed, and back again: undefined when it cannot be that. */
export const inWords = (value: Value): string => (typeof value === 'string' ? value : value ? 'on' : 'off')
export function fromWords(id: ChoiceId, words: unknown): Value | undefined {
  if (typeof words !== 'string' || !optionsOf(id).includes(words)) return undefined
  return typeof startOf(id) === 'string' ? words : words === 'on'
}
