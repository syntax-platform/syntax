import generatedReleases from './generatedReleases.json'

/**
 * Syntax's own changelog, newest first. Published GitHub Releases synced by
 * scripts/sync-whats-new.mjs appear first automatically, followed by the
 * curated foundation releases (starting from Version 0, v0.0).
 * Each entry's `id` is what "seen" is measured by, so a new id shows
 * What's New once to everyone who was here before.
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
}

export interface Change {
  id: string
  /** Release version label shown beside the date, such as "v0.1" or "v0.0". */
  version?: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  parts: ReadonlyArray<{ title: string; points: readonly ChangePoint[] }>
}

const CURATED_CHANGES: readonly Change[] = [
  {
    id: '2026-12-21-v0-1',
    version: 'v0.1',
    date: '2026-12-21',
    parts: [
      {
        title: 'Library',
        points: [
          { lead: 'Just Made and Last Played.', text: 'New AI-made courses appear first at the top, and your most recently played course carries a clear Last Played badge.', to: '/library' },
        ],
      },
      {
        title: 'Home and Community',
        points: [
          { lead: 'Flexible Home edit mode.', text: 'Edit Home stays accessible off the cards, and every section can be hidden or restored while keeping full card styling.', to: '/' },
          { lead: 'Adaptive Discover.', text: 'Community Discover automatically hides courses and bundles you have already added to your Library.', to: '/community' },
        ],
      },
      {
        title: 'Create and Sync',
        points: [
          { lead: 'Canvas Workspace and Connect.', text: 'Edit courses visually in the full-screen Canvas Workspace and connect AI tools with a cleaner sign-in handoff.', to: '/create' },
          { lead: 'Cloud progress sync.', text: 'Your lessons, preferences, and Home layout now sync directly to Syntax servers across devices.' },
        ],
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
