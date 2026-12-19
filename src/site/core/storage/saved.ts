// Every key Syntax saves in the browser, named once with what kind of thing it holds. The demo and
// Delete Everything work out their lists from here. A test fails on a key that is missing.
// Never take a learning key out: leaving the demo refuses a copy that names a key it does not know.

/**
 * - learning: what the learner did or made. The demo puts it aside and back; Delete Everything, and a
 *   different person signing in on this device, remove it.
 * - settings: the person's preferences. Carried through the demo.
 * - screen: a screen's memory of this person. Delete Everything removes it; the demo leaves it.
 * - device: belongs to this device or this build, not to a person. Nothing here removes it.
 */
export type SavedGroup = 'learning' | 'settings' | 'screen' | 'device'

interface Saved {
  key: string
  group: SavedGroup
  /** The key is the start of many keys. */
  family?: true
}

export const SAVED: readonly Saved[] = [
  { key: 'syntax.site.extensions.v1', group: 'learning' },
  { key: 'syntax.site.progress.v1', group: 'learning' },
  { key: 'syntax.lesson.loop.v1', group: 'learning' },
  { key: 'syntax.lesson-activity.v1', group: 'learning' },
  { key: 'syntax.home.recency.v1', group: 'learning' },
  { key: 'syntax.site.library-left.v1', group: 'learning' },
  { key: 'syntax.installed.order.v1', group: 'learning' },
  { key: 'syntax.create.drafts.v1', group: 'learning' },
  { key: 'syntax.library.order.v1', group: 'learning' },
  { key: 'syntax.library.community-order.v1', group: 'learning' },
  { key: 'syntax.library.last-count.v1', group: 'learning' },
  { key: 'syntax.search.recent.v1', group: 'learning' },
  { key: 'syntax.profile.v1', group: 'learning' },
  { key: 'syntax.site.had-course.v1', group: 'learning' },
  { key: 'syntax.v3.aiPreviewed.v1', group: 'learning' },
  { key: 'syntax.v3.aiFeedback.v1', group: 'learning' },
  { key: 'syntax-flow-added:', group: 'learning', family: true },
  // Older builds kept extensions under this start; Delete Everything always removed them.
  { key: 'syntax.extensions', group: 'learning', family: true },

  { key: 'syntax.site.prefs.v1', group: 'settings' },
  { key: 'syntax.site.sound.v1', group: 'settings' },
  { key: 'syntax.color-mode.v1', group: 'settings' },
  { key: 'syntax.home.layout.v1', group: 'settings' },

  { key: 'syntax.welcome.entry.v1', group: 'screen' },
  { key: 'syntax.welcome.return.v1', group: 'screen' },

  { key: 'syntax.account.v3', group: 'device' },
  { key: 'syntax.account.age.v1', group: 'device' },
  { key: 'syntax.device.owner.v1', group: 'device' },
  { key: 'syntax.auth.signed-out.v1', group: 'device' },
  { key: 'syntax.demo.active.v1', group: 'device' },
  { key: 'syntax.demo.left.v1', group: 'device' },
  { key: 'syntax.demo.device-backup.v1', group: 'device' },
  { key: 'syntax.whats-new.seen.v1', group: 'device' },
  { key: 'syntax.reload-for-new-version.v1', group: 'device' },
  { key: 'syntax.create.handoff', group: 'device' },
  { key: 'syntax.create.teased.v1', group: 'device' },
  { key: 'syntax.home.school-invite-hidden.v1', group: 'device' },
  { key: 'syntax.library.visit.v1', group: 'device' },
  { key: 'syntax.school.last-class.v1', group: 'device' },
  { key: 'syntax.v3.student.v1', group: 'device' },
  { key: 'syntax.v3.accolades.seenCount.v1', group: 'device' },
  { key: 'syntax.v3.friend-after-lesson.v1', group: 'device' },
  { key: 'syntax.welcome.tab.v1', group: 'device' },
  { key: 'syntax.search.preview-mode', group: 'device' },
  { key: 'syntax.settings.preview-mode', group: 'device' },
  { key: 'syntax.mods.inflight.v1', group: 'device' },
  { key: 'syntax.mods.quarantine.v1', group: 'device' },
  { key: 'syntax.mods.safe-mode.v1', group: 'device' },
  { key: 'syntax.dev.accolades-open.v1', group: 'device' },
  { key: 'syntax.dev.active-state.v1', group: 'device' },
  { key: 'syntax.dev.ai-demo.v1', group: 'device' },
  { key: 'syntax.dev.custom-states.v1', group: 'device' },
  { key: 'syntax.dev.empty-courses.v1', group: 'device' },
  { key: 'syntax.dev.pending-state.v1', group: 'device' },
  { key: 'syntax.problem.v1.', group: 'device', family: true },
]

/** The group of a key, of the family it starts with, or of the key an `.unreadable` copy was made from. */
export function groupOf(key: string): SavedGroup | null {
  const original = key.replace(/\.unreadable(\.\d+)?$/, '')
  const found = SAVED.find(item => (item.family ? original.startsWith(item.key) : original === item.key))
  return found?.group ?? null
}

/** The single keys of a group, in list order. */
export function keysOf(group: SavedGroup): string[] {
  return SAVED.filter(item => item.group === group && !item.family).map(item => item.key)
}

/** The single keys of a group, and every key in this browser's storage that belongs to one of its families. */
export function storedKeysOf(group: SavedGroup): string[] {
  const keys = keysOf(group)
  const families = SAVED.filter(item => item.group === group && item.family).map(item => item.key)
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && families.some(start => key.startsWith(start))) keys.push(key)
    }
  } catch {
    // Site data is blocked: there is nothing stored to find.
  }
  return keys
}
