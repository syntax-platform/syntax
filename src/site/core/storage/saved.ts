// Every key Syntax saves in the browser, named once with what kind of thing it holds. Delete Everything and backups
// work out their lists from here. A test fails on a key that is missing. Never take a learning key out: an older
// browser may still hold it.

/**
 * - learning: what the learner did or made. Delete Everything, and a different person signing in on this device,
 *   remove it.
 * - settings: the person's preferences.
 * - screen: a screen's memory of this person. Delete Everything removes it.
 * - device: belongs to this device or this build, not to a person. Nothing here removes it.
 */
export type SavedGroup = 'learning' | 'settings' | 'screen' | 'device'

interface Saved {
  key: string
  group: SavedGroup
  /** The key is the start of many keys. */
  family?: true
}

/** Left out of backups: it belongs to someone other than the person using this device. */
export const UNSENT_WORK = 'syntax.unsent-work.v1:'
export const CHANNEL_PREFERENCE_KEY = 'syntax.channel-preference.v1'
export const CHANNEL_REDIRECT_AT_KEY = 'syntax.channel-redirect-at'

export const SAVED: readonly Saved[] = [
  { key: 'syntax.site.extensions.v1', group: 'learning' },
  { key: 'syntax.course.state.v1', group: 'learning' },
  // The four keys the one above replaced on 2026-12-20. Nothing reads them; they stay learning, so Delete Everything
  // and a backup still carry them.
  { key: 'syntax.site.progress.v1', group: 'learning' },
  { key: 'syntax.lesson.loop.v1', group: 'learning' },
  { key: 'syntax.lesson-activity.v1', group: 'learning' },
  { key: 'syntax.home.recency.v1', group: 'learning' },
  { key: 'syntax.account.confirmed.v1', group: 'learning' },
  { key: 'syntax.site.library-left.v1', group: 'learning' },
  { key: 'syntax.installed.order.v1', group: 'learning' },
  { key: 'syntax.create.drafts.v1', group: 'learning' },
  // Nothing reads these three now. A learning key is never removed.
  { key: 'syntax.library.order.v1', group: 'learning' },
  { key: 'syntax.library.community-order.v1', group: 'learning' },
  { key: 'syntax.library.last-count.v1', group: 'learning' },
  { key: 'syntax.search.recent.v1', group: 'learning' },
  { key: 'syntax.profile.v1', group: 'learning' },
  { key: 'syntax.site.had-course.v1', group: 'learning' },
  { key: 'syntax.v3.aiPreviewed.v1', group: 'learning' },
  { key: 'syntax.v3.aiFeedback.v1', group: 'learning' },
  { key: 'syntax-flow-added:', group: 'learning', family: true },
  { key: 'syntax.aiWindow.edits.v1:', group: 'learning', family: true },
  // Older builds kept extensions under this start; Delete Everything always removed them.
  { key: 'syntax.extensions', group: 'learning', family: true },

  { key: 'syntax.site.prefs.v1', group: 'settings' },
  { key: 'syntax.site.sound.v1', group: 'settings' },
  { key: 'syntax.color-mode.v1', group: 'settings' },
  { key: 'syntax.home.layout.v1', group: 'settings' },
  // Show All Courses in the Library (library/view.ts).
  { key: 'syntax.library.shows-all.v1', group: 'settings' },
  { key: 'syntax.prefs.updated-at.v1', group: 'settings' },
  { key: 'syntax.labs.v1', group: 'settings' },
  // Where the two lines of a workspace were left (workspace/split.ts).
  { key: 'syntax.workspace.split.v3', group: 'settings' },
  // The file, the cursor and the last result in the workspaces used last (workspace/kept.ts).
  { key: 'syntax.workspace.kept.v1', group: 'learning' },
  // A database, not a key of localStorage: the questions of assignments and the work on them (assignments/store.ts).
  // Each says whose it is, so Delete Everything takes away that person's (forgetAssignments).
  { key: 'syntax.assignments.v1', group: 'learning' },
  // Databases, not keys of localStorage: the papers drawn on in lessons (papers.ts, forgetPapers).
  { key: 'syntax.paper.v1:', group: 'learning', family: true },
  // How much of the window the question has beside the paper, and the tools last used on it (assignments/tools.ts).
  { key: 'syntax.assignments.tools.v1', group: 'settings' },
  // How many times a question was opened to be typed, and whether to ask about it again (solution/MakeDefault.tsx).
  { key: 'syntax.solve-digitally.v1', group: 'settings' },

  { key: 'syntax.welcome.entry.v1', group: 'screen' },
  { key: 'syntax.welcome.return.v1', group: 'screen' },
  // Words begun about a problem and not added yet (logReportSend.ts).
  { key: 'syntax.report.words.v1', group: 'screen' },
  // Whether this person makes courses already, so Create opens on the right one of its two pages (useMakes.ts).
  { key: 'syntax.create.makes.v1', group: 'screen' },

  { key: 'syntax.account.v3', group: 'device' },
  { key: 'syntax.account.age.v1', group: 'device' },
  { key: 'syntax.device.owner.v1', group: 'device' },
  // Work of an account that signed out before it was all sent, by account id (deviceOwner.ts).
  { key: UNSENT_WORK, group: 'device', family: true },
  { key: 'syntax.auth.signed-out.v1', group: 'device' },
  // The schools and classes of before (DECISIONS N144), kept and never read.
  { key: 'syntax.v3.student.v1', group: 'device' },
  // This tab only: the page as it was left, for the first frame of a refresh, and what was open on it.
  { key: 'syntax.still.v1', group: 'device' },
  { key: 'syntax.boot.again.v1', group: 'device' },
  { key: 'syntax.kept.v1', group: 'device' },
  { key: 'syntax.whats-new.seen.v1', group: 'device' },
  // Problem reports that could not be sent yet. They hold nothing personal.
  { key: 'syntax.report.waiting.v1', group: 'device' },
  { key: 'syntax.intro.welcome-seen.v1', group: 'device' },
  { key: 'syntax.intro.played-session.v1', group: 'device' },
  { key: CHANNEL_PREFERENCE_KEY, group: 'device' },
  { key: CHANNEL_REDIRECT_AT_KEY, group: 'device' },
  // Only while app.syntax1.one is turned off (scripts/app-site, carry.ts). There: which time it was turned off that Beta has
  // everything of, and the slice Beta is handed next. Here: a database with the slices that came so far.
  { key: 'syntax.carried.v1', group: 'device' },
  { key: 'syntax.parcel.v1', group: 'device' },
  { key: 'syntax.carry.v1', group: 'device' },
  { key: 'syntax.labs.warning-accepted.v1', group: 'device' },
  { key: 'syntax.reload-for-new-version.v1', group: 'device' },
  { key: 'syntax.create.handoff', group: 'device' },
  { key: 'syntax.create.teased.v1', group: 'device' },
  // In the course card inside Claude: its age warning was answered (AgeWarning.tsx).
  // Don't Show Again in the pop-up before a very long course.
  { key: 'syntax.long-course-sure.v1', group: 'device' },
  { key: 'syntax.claude-age-warning.v1', group: 'device' },
  { key: 'syntax.library.visit.v1', group: 'device' },
  { key: 'syntax.v3.accolades.seenCount.v1', group: 'device' },
  { key: 'syntax.welcome.tab.v1', group: 'device' },
  // Dev keeps all of these again for its own account, under `syntax-dev/` and the same names (devHomeScript.ts). The
  // next five are only ever there: signed out of the dev account, which dev account it is (core/auth/devAccount.tsx),
  // States' Offline, and, outside that home, a tab that chose a real account and the state it asked for.
  { key: 'syntax.dev.signed-out.v1', group: 'device' },
  { key: 'syntax.dev.account.v1', group: 'device' },
  { key: 'syntax.dev.offline.v1', group: 'device' },
  { key: 'syntax.dev.real-account.v1', group: 'device' },
  { key: 'syntax.dev.open-state.v1', group: 'device' },
  { key: 'syntax.dev.page.v1', group: 'device' },
  { key: 'syntax.dev.create.preset.v1', group: 'device' },
  { key: 'syntax.dev.create.courses.v1', group: 'device' },
  { key: 'syntax.dev.open-presses.v1', group: 'device' },
  { key: 'syntax.dev.taken-choices.v1', group: 'device' },
  { key: 'syntax.dev.taken-courses.v1', group: 'device' },
  { key: 'syntax.dev.skip-intro-once.v1', group: 'device' },
  { key: 'syntax.search.preview-mode', group: 'device' },
  { key: 'syntax.settings.preview-mode', group: 'device' },
  { key: 'syntax.mods.inflight.v1', group: 'device' },
  { key: 'syntax.mods.quarantine.v1', group: 'device' },
  { key: 'syntax.mods.safe-mode.v1', group: 'device' },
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

/** The single keys of a group, and every other key in this browser that belongs to it: its families, and copies set aside. */
export function storedKeysOf(group: SavedGroup): string[] {
  const keys = new Set(keysOf(group))
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && groupOf(key) === group) keys.add(key)
    }
  } catch {
    // Site data is blocked: there is nothing stored to find.
  }
  return [...keys]
}
