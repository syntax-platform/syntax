import type { CourseCoverCourse } from '../components/CourseCover'
import type { SiteExtensionRecord } from '../courses'
import type { RouteState } from '../frame/routeState'
import type { LibraryCourse, LibraryStripState } from '../library/libraryModel'
import type { PlanetCategory } from '../ui/planet/categories'

export interface HomeIslandModel {
  courseCount: number
  inProgressCount: number
  signedIn: boolean
  firstName: string | null
  offline: boolean
  isLoading: boolean
  onNavigate: (path: string) => void
}

export interface HomeTargetModels {
  'home.welcome@1': HomeIslandModel
  'home.lead@1': HomeIslandModel
  'home.islands@1': HomeIslandModel
  'home.after-lead@1': Record<string, never>
  'home.activity@1': { courseCount: number; offline: boolean; isLoading: boolean }
  'home.end@1': Record<string, never>
}

export interface LibraryTargetModels {
  'library.add-button@1': { onNavigate: (path: string) => void }
  'library.strip@1': {
    states: readonly LibraryStripState[]
    /** Added 12-08 (additive): the subjects. Since 12-09 they are chosen in the filter menu, not on the strip. */
    subjects?: readonly string[]
    activeState: LibraryStripState
    activeSubject?: string | null
    onSelect: (next: LibraryStripState) => void
  }
  'library.before-grid@1': {
    count: number
    total: number
    activeState: LibraryStripState
    activeSubject: string | null
    searchValue: string
  }
  'library.grid@1': {
    count: number
    total: number
    activeState: LibraryStripState
    activeSubject: string | null
    searchValue: string
  }
  'library.card.cover@1': { course: LibraryCourse; isOffline: boolean; justAdded: boolean }
  'library.card.badge@1': { course: CourseCoverCourse }
}

export interface FrameTargetModels {
  'frame.nav@1': { route: RouteState; onNavigate: (path: string) => void; isPhone: boolean }
  'frame.phone-nav@1': { route: RouteState; onNavigate: (path: string) => void; isPhone: boolean }
  'frame.phone-nav.end@1': Record<string, never>
  'frame.bar.end@1': Record<string, never>
}

export interface OtherScreenTargetModels {
  'settings.end@1': Record<string, never>
  'extensions.row.actions@1': { record: SiteExtensionRecord; isBroken: boolean }
  'add.end@1': Record<string, never>
  'welcome.end@1': Record<string, never>
  'search.results.end@1': { query: string }
  'ui.sheet@1': { open: boolean; title: string; isPhone: boolean }
  'ui.dialog@1': { open: boolean; title: string }
}

export interface UiTargetModels {
  'ui.island@1': {
    variant: 'plain' | 'notched'
    interactive: boolean
  }
  'ui.count-mark@1': {
    value: string | number
  }
  'ui.planet@1': {
    category: PlanetCategory
    size: number
    lessons?: number
    highlighted: boolean
    ring: boolean
    paused: boolean
  }
  'ui.action@1': {
    kind: 'button' | 'icon-button' | 'switch' | 'input'
    variant?: string
    checked?: boolean
  }
  'ui.menu@1': {
    open: boolean
    align: 'start' | 'end'
  }
  'ui.card@1': {
    courseId: string
    disabled: boolean
  }
  'ui.state@1': {
    kind: string
    compact: boolean
  }
  'ui.lane@1': {
    size: 'default' | 'compact'
  }
}

export type TargetModels = HomeTargetModels &
  LibraryTargetModels &
  FrameTargetModels &
  OtherScreenTargetModels &
  UiTargetModels

export type TargetId = keyof TargetModels
export type TargetScreen = 'home' | 'library' | 'frame' | 'settings' | 'welcome' | 'search' | 'ui'

interface TargetMeta {
  screen: TargetScreen
  kind: 'part' | 'slot'
  label: string
  allowHide?: boolean
  allowTokens?: boolean
}

export interface TargetSpec {
  id: TargetId
  screen: TargetScreen
  kind: 'part' | 'slot'
  label: string
  allowHide: boolean
  allowTokens: boolean
}

/** Every target ID must follow <screen>.<part>@<major>. */
export const TARGET_ID_PATTERN = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+@[1-9]\d*$/

const TARGET_DEFS = {
  'home.welcome@1': { screen: 'home', kind: 'part', label: 'Home welcome header' },
  'home.lead@1': { screen: 'home', kind: 'part', label: 'Home lead card' },
  'home.islands@1': { screen: 'home', kind: 'slot', label: 'Home islands' },
  'home.after-lead@1': { screen: 'home', kind: 'slot', label: 'Area below the Home lead' },
  'home.activity@1': { screen: 'home', kind: 'part', label: 'Home activity timeline', allowHide: true },
  'home.end@1': { screen: 'home', kind: 'slot', label: 'End of Home' },

  'library.add-button@1': { screen: 'library', kind: 'part', label: 'Add a course button', allowHide: true },
  'library.strip@1': { screen: 'library', kind: 'part', label: 'Library filter strip', allowHide: true, allowTokens: true },
  'library.before-grid@1': { screen: 'library', kind: 'slot', label: 'Area above the course grid' },
  'library.grid@1': { screen: 'library', kind: 'part', label: 'Course grid' },
  'library.card.cover@1': { screen: 'library', kind: 'part', label: 'Course cover' },
  'library.card.badge@1': { screen: 'library', kind: 'slot', label: 'Course card badge' },

  'frame.nav@1': { screen: 'frame', kind: 'part', label: 'Desktop navigation', allowTokens: true },
  'frame.phone-nav@1': { screen: 'frame', kind: 'part', label: 'Phone navigation', allowTokens: true },
  'frame.phone-nav.end@1': { screen: 'frame', kind: 'slot', label: 'Beside the phone tabs' },
  'frame.bar.end@1': { screen: 'frame', kind: 'slot', label: 'Top bar actions' },

  'settings.end@1': { screen: 'settings', kind: 'slot', label: 'End of Settings' },
  'extensions.row.actions@1': { screen: 'settings', kind: 'slot', label: 'Course and tool row actions' },
  'add.end@1': { screen: 'settings', kind: 'slot', label: 'End of Add' },
  'welcome.end@1': { screen: 'welcome', kind: 'slot', label: 'End of Welcome' },
  'search.results.end@1': { screen: 'search', kind: 'slot', label: 'End of search results' },

  'ui.island@1': { screen: 'ui', kind: 'part', label: 'Thick tab (Island)', allowTokens: true },
  'ui.count-mark@1': { screen: 'ui', kind: 'part', label: 'Count mark', allowTokens: true },
  'ui.sheet@1': { screen: 'ui', kind: 'part', label: 'Bottom sheet', allowTokens: true },
  'ui.dialog@1': { screen: 'ui', kind: 'part', label: 'Confirm dialog', allowTokens: true },
  'ui.planet@1': { screen: 'ui', kind: 'part', label: 'Category planet sphere', allowTokens: true },
  'ui.action@1': { screen: 'ui', kind: 'part', label: 'Action buttons, switch, and input', allowTokens: true },
  'ui.menu@1': { screen: 'ui', kind: 'part', label: 'Dropdown menu shell', allowTokens: true },
  'ui.card@1': { screen: 'ui', kind: 'part', label: 'Course card', allowTokens: true },
  'ui.state@1': { screen: 'ui', kind: 'part', label: 'Centered state block', allowTokens: true },
  'ui.lane@1': { screen: 'ui', kind: 'part', label: 'Sideways course Lane', allowTokens: true },
} as const satisfies Record<TargetId, TargetMeta>

type TargetCatalog = typeof TARGET_DEFS

export type SlotTargetId = {
  [K in TargetId]: TargetCatalog[K]['kind'] extends 'slot' ? K : never
}[TargetId]

export type PartTargetId = {
  [K in TargetId]: TargetCatalog[K]['kind'] extends 'part' ? K : never
}[TargetId]

export type HideableTargetId = {
  [K in TargetId]: TargetCatalog[K] extends { allowHide: true } ? K : never
}[TargetId]

export type TokenTargetId = {
  [K in TargetId]: TargetCatalog[K] extends { allowTokens: true } ? K : never
}[TargetId]

/** Single source of truth for all moddable targets across Syntax. */
export const TARGETS: Record<TargetId, TargetSpec> = Object.fromEntries(
  (Object.entries(TARGET_DEFS) as Array<[TargetId, TargetMeta]>).map(([id, meta]) => [
    id,
    Object.freeze({
      id,
      screen: meta.screen,
      kind: meta.kind,
      label: meta.label,
      allowHide: Boolean(meta.allowHide),
      allowTokens: Boolean(meta.allowTokens),
    }),
  ]),
) as Record<TargetId, TargetSpec>

/** Generated target list from the single typed map in code. */
export function listTargets(screen?: TargetScreen): readonly TargetSpec[] {
  const all = Object.values(TARGETS)
  return screen ? all.filter(spec => spec.screen === screen) : all
}
