import generatedReleases from './generatedReleases.json'
import type { SyntaxChannel } from '../core/channel'

/**
 * Syntax's own changelog, newest first. Published GitHub Releases synced by
 * scripts/sync-whats-new.mjs appear first automatically, followed by the
 * curated foundation releases (starting from Version 0, v0.0).
 * Each entry's `id` is what "seen" is measured by, so a new id shows
 * What's New once to everyone who was here before on that channel. An
 * update marked `channel: 'beta'` is on Beta and not yet on Stable.
 */
export interface ChangePoint {
  /** The thing that changed, in a word or three. It reads as the start of the line. */
  lead: string
  /** One plain sentence on what the learner can do now. */
  text: string
  /** Where to see it. Makes the lead a link. */
  to?: string
  /** Optional GitHub contributor handles credited on this change. */
  authors?: readonly string[]
  /** An experiment, switched on in Settings, Labs. */
  labs?: boolean
}

export interface Change {
  id: string
  /** 'beta' while the update is on Beta only. Leave it out once it is on Stable. */
  channel?: 'beta'
  /** Release version label shown beside the date, such as "v0.1" or "v0.0". */
  version?: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  parts: ReadonlyArray<{ title: string; points: readonly ChangePoint[] }>
}

const CURATED_CHANGES: readonly Change[] = [
  {
    id: '2026-12-21-beta-settings-labs',
    channel: 'beta',
    date: '2026-12-21',
    parts: [
      {
        title: 'Settings',
        points: [
          { lead: 'Three tabs.', text: 'General, Labs and About each have a page of their own.', to: '/settings' },
          { lead: 'About.', text: 'See which version you are on, and move between Stable and Beta.', to: '/settings/about' },
          { lead: 'Labs.', text: 'Try experiments before they are finished, and turn them off again.', to: '/settings/labs' },
          { lead: 'Pictures above pages.', text: 'The pixel pictures at the top of each page are now an experiment, off unless you turn them on.', to: '/settings/labs', labs: true },
        ],
      },
      {
        title: 'Everywhere',
        points: [
          { lead: 'Pages fit your screen.', text: 'The Library and Sign In fit the window when they can, and scroll only when they cannot.' },
          { lead: 'AI stays connected.', text: 'ChatGPT and Claude stay connected across Stable and Beta, and no longer lose their way in after an hour.' },
          { lead: 'Cleaner addresses.', text: 'Page addresses no longer have #/ in them. Old links still work.' },
        ],
      },
    ],
  },
  {
    id: '2026-12-21-v0-1',
    version: 'v0.1',
    date: '2026-12-21',
    parts: [
      {
        title: 'Library',
        points: [
          { lead: 'Newest first.', text: 'A course you just made sits at the top, and the one you played last says so.', to: '/library' },
        ],
      },
      {
        title: 'Home',
        points: [{ lead: 'Edit Home.', text: 'Hide any section or bring it back, without the button getting in the way.', to: '/' }],
      },
      {
        title: 'Community',
        points: [
          { lead: 'Only what is new to you.', text: 'Discover leaves out courses and bundles already in your Library.', to: '/community' },
        ],
      },
      {
        title: 'Create',
        points: [
          { lead: 'Canvas Workspace.', text: 'Edit a course by sight on a full screen, and connect an AI tool with a simpler sign-in.', to: '/create' },
        ],
      },
      {
        title: 'Everywhere',
        points: [{ lead: 'Your progress follows you.', text: 'Lessons, settings and your Home stay the same on every device you sign in on.' }],
      },
    ],
  },
  {
    id: '2026-12-19-lesson-buttons',
    version: 'v0.0',
    date: '2026-12-19',
    parts: [
      {
        title: 'Library',
        points: [
          { lead: 'Lesson buttons.', text: 'Every lesson is a pixel button you press, with the ones you are doing first and largest.', to: '/library' },
        ],
      },
      {
        title: 'Community',
        points: [
          { lead: 'Every lesson once.', text: 'Switch between All, To Add and Added to see what you have already.' },
        ],
      },
      {
        title: 'Profile',
        points: [{ lead: 'One row.', text: 'Overview, Statistics, Edit Profile and Account sit together and stay in view.', to: '/profile' }],
      },
      {
        title: 'Everywhere',
        points: [
          { lead: 'Smoother starts.', text: 'Pages wait in their own shape and settle into place instead of snapping in.' },
          { lead: 'Menus.', text: 'They open from their button, and are easier to use on a phone.' },
          { lead: 'This page.', text: 'Every update, newest first.', to: '/whats-new' },
        ],
      },
    ],
  },
  {
    id: '2026-12-19-own-pages',
    date: '2026-12-19',
    parts: [
      {
        title: 'Community',
        points: [
          { lead: 'A site of its own.', text: 'Discover, Courses, Bundles and Makers each have a page.', to: '/community' },
          { lead: 'Pages for everything.', text: 'Open a course, a bundle or a maker to see what is inside before you add it.', to: '/community/courses' },
        ],
      },
      {
        title: 'Home',
        points: [
          { lead: 'Yours to arrange.', text: 'Press Edit Home to move cards, make them larger or smaller, or put some away.', to: '/' },
          { lead: 'No scrolling.', text: 'Everything fits your window, with your lessons along the bottom.' },
        ],
      },
      {
        title: 'Profile',
        points: [
          { lead: 'A new look.', text: 'Your name, your picture and your numbers, under a banner with a planet for each subject.', to: '/profile' },
          { lead: 'Edit Profile.', text: 'Write a line about yourself and choose the colour of your banner.' },
        ],
      },
      {
        title: 'Library',
        points: [
          { lead: 'Quick filters.', text: 'See what is in progress, not started or finished in one press.', to: '/library' },
          { lead: 'Browse All.', text: 'The way to more lessons, at the top of your Library.' },
        ],
      },
      {
        title: 'On Your Phone',
        points: [{ lead: 'Swipe to close.', text: 'Every pop-up closes when you swipe it down.' }],
      },
    ],
  },
  {
    id: '2026-12-18-unit-circle',
    date: '2026-12-18',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'The Unit Circle.', text: 'Read sine and cosine straight off a circle.', to: '/community/course/sample-unit-circle' }],
      },
    ],
  },
  {
    id: '2026-12-15-charts',
    date: '2026-12-15',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'Charts That Fool You.', text: 'Spot a chart that hides something.', to: '/community/course/sample-charts-that-tell-truth' }],
      },
    ],
  },
  {
    id: '2026-12-12-clocks',
    date: '2026-12-12',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'Clocks and Leftovers.', text: 'Add hours on a clock and name a day weeks from now.', to: '/community/course/sample-modular-clocks' }],
      },
    ],
  },
]

function mergeChanges(generated: readonly Change[], curated: readonly Change[]): readonly Change[] {
  const seen = new Set<string>()
  const merged: Change[] = []
  for (const item of [...generated, ...curated]) {
    if (!item?.id || seen.has(item.id)) continue
    seen.add(item.id)
    merged.push(item)
  }
  return merged
}

export const CHANGES: readonly Change[] = mergeChanges(
  generatedReleases as readonly Change[],
  CURATED_CHANGES,
)

export function isBetaChange(change: Change): boolean {
  return change.channel === 'beta'
}

/** The updates a channel shows: Stable leaves out what is only on Beta so far. */
export function changesForChannel(channel: SyntaxChannel): readonly Change[] {
  return channel === 'stable' ? CHANGES.filter(change => !isBetaChange(change)) : CHANGES
}

/** The newest update a channel shows: what the pop-up opens with and "seen" is measured by. */
export function latestChangeForChannel(channel: SyntaxChannel): Change | undefined {
  return changesForChannel(channel)[0]
}
