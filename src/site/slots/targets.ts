import type { CourseCoverCourse } from '../components/CourseCover'
import type { SiteExtensionRecord } from '../courses'
import type { RouteState } from '../frame/routeState'
import type { LibraryCourse, LibraryStripState } from '../library/libraryModel'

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
  'home.islands@1': HomeIslandModel
  'home.after-lead@1': Record<string, never>
  'home.end@1': Record<string, never>
}

export interface LibraryTargetModels {
  'library.add-button@1': { onNavigate: (path: string) => void }
  'library.strip@1': {
    states: readonly LibraryStripState[]
    activeState: LibraryStripState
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
  'library.card.cover@1': {
    course: LibraryCourse
    isOffline: boolean
    justAdded: boolean
  }
  'library.card.badge@1': {
    course: CourseCoverCourse
  }
}

export interface FrameTargetModels {
  'frame.nav@1': {
    route: RouteState
    onNavigate: (path: string) => void
    isPhone: boolean
  }
  'frame.phone-nav@1': {
    route: RouteState
    onNavigate: (path: string) => void
    isPhone: boolean
  }
  'frame.bar.end@1': Record<string, never>
}

export interface OtherScreenTargetModels {
  'settings.end@1': Record<string, never>
  'extensions.row.actions@1': {
    record: SiteExtensionRecord
    isBroken: boolean
  }
  'add.end@1': Record<string, never>
  'welcome.end@1': Record<string, never>
  'search.results.end@1': {
    query: string
  }
}

export type TargetModels = HomeTargetModels &
  LibraryTargetModels &
  FrameTargetModels &
  OtherScreenTargetModels

export type TargetId = keyof TargetModels

export type SlotTargetId =
  | 'home.islands@1'
  | 'home.after-lead@1'
  | 'home.end@1'
  | 'library.before-grid@1'
  | 'library.card.badge@1'
  | 'frame.bar.end@1'
  | 'settings.end@1'
  | 'extensions.row.actions@1'
  | 'add.end@1'
  | 'welcome.end@1'
  | 'search.results.end@1'

export type PartTargetId = Exclude<TargetId, SlotTargetId>

export type HideableTargetId = 'library.add-button@1' | 'library.strip@1'

export type TokenTargetId = 'library.strip@1' | 'frame.nav@1' | 'frame.phone-nav@1'

export interface TargetSpec {
  id: TargetId
  screen: 'home' | 'library' | 'frame' | 'settings' | 'welcome' | 'search'
  kind: 'part' | 'slot'
  label: string
  allowHide: boolean
  allowTokens: boolean
}

export const TARGETS: Record<TargetId, TargetSpec> = {
  // Home
  'home.islands@1': {
    id: 'home.islands@1',
    screen: 'home',
    kind: 'slot',
    label: 'Home islands',
    allowHide: false,
    allowTokens: false,
  },
  'home.after-lead@1': {
    id: 'home.after-lead@1',
    screen: 'home',
    kind: 'slot',
    label: 'Area below the Home lead',
    allowHide: false,
    allowTokens: false,
  },
  'home.end@1': {
    id: 'home.end@1',
    screen: 'home',
    kind: 'slot',
    label: 'End of Home',
    allowHide: false,
    allowTokens: false,
  },

  // Library
  'library.add-button@1': {
    id: 'library.add-button@1',
    screen: 'library',
    kind: 'part',
    label: 'Add a course button',
    allowHide: true,
    allowTokens: false,
  },
  'library.strip@1': {
    id: 'library.strip@1',
    screen: 'library',
    kind: 'part',
    label: 'Library filter strip',
    allowHide: true,
    allowTokens: true,
  },
  'library.before-grid@1': {
    id: 'library.before-grid@1',
    screen: 'library',
    kind: 'slot',
    label: 'Area above the course grid',
    allowHide: false,
    allowTokens: false,
  },
  'library.grid@1': {
    id: 'library.grid@1',
    screen: 'library',
    kind: 'part',
    label: 'Course grid',
    allowHide: false,
    allowTokens: false,
  },
  'library.card.cover@1': {
    id: 'library.card.cover@1',
    screen: 'library',
    kind: 'part',
    label: 'Course cover',
    allowHide: false,
    allowTokens: false,
  },
  'library.card.badge@1': {
    id: 'library.card.badge@1',
    screen: 'library',
    kind: 'slot',
    label: 'Course card badge',
    allowHide: false,
    allowTokens: false,
  },

  // Frame
  'frame.nav@1': {
    id: 'frame.nav@1',
    screen: 'frame',
    kind: 'part',
    label: 'Desktop navigation',
    allowHide: false,
    allowTokens: true,
  },
  'frame.phone-nav@1': {
    id: 'frame.phone-nav@1',
    screen: 'frame',
    kind: 'part',
    label: 'Phone navigation',
    allowHide: false,
    allowTokens: true,
  },
  'frame.bar.end@1': {
    id: 'frame.bar.end@1',
    screen: 'frame',
    kind: 'slot',
    label: 'Top bar actions',
    allowHide: false,
    allowTokens: false,
  },

  // Other screens
  'settings.end@1': {
    id: 'settings.end@1',
    screen: 'settings',
    kind: 'slot',
    label: 'End of Settings',
    allowHide: false,
    allowTokens: false,
  },
  'extensions.row.actions@1': {
    id: 'extensions.row.actions@1',
    screen: 'settings',
    kind: 'slot',
    label: 'Extension row actions',
    allowHide: false,
    allowTokens: false,
  },
  'add.end@1': {
    id: 'add.end@1',
    screen: 'settings',
    kind: 'slot',
    label: 'End of Add',
    allowHide: false,
    allowTokens: false,
  },
  'welcome.end@1': {
    id: 'welcome.end@1',
    screen: 'welcome',
    kind: 'slot',
    label: 'End of Welcome',
    allowHide: false,
    allowTokens: false,
  },
  'search.results.end@1': {
    id: 'search.results.end@1',
    screen: 'search',
    kind: 'slot',
    label: 'End of search results',
    allowHide: false,
    allowTokens: false,
  },
}
