import generatedReleases from './generatedReleases.json'
import type { SyntaxChannel } from '../core/channel'

/**
 * Syntax's own changelog, newest first. Published GitHub Releases synced by
 * scripts/sync-whats-new.mjs appear first automatically, followed by the
 * curated releases (starting from Version 0, v0.0).
 * Each entry's `id` is what "seen" is measured by, so a new id shows
 * What's New once to everyone who was here before on that channel.
 */
export type ChangeTag = 'new' | 'labs' | 'improved' | 'fixed'
export type ReleaseBanner = 'channels' | 'library' | 'buttons' | 'community'

export interface ChangePoint {
  /** The thing that changed, in a word or three. It reads as the start of the line. */
  lead: string
  /** One plain sentence on what the learner can do now. */
  text: string
  /** Where to see it. Makes the lead a link. */
  to?: string
  /** Optional quick-scan semantic chip beside the item. */
  tag?: ChangeTag
  /** Optional GitHub contributor handles credited on this change. */
  authors?: readonly string[]
}

export interface Change {
  id: string
  /** Whether this update is currently ahead on Beta or already live on Stable. Defaults to 'stable'. */
  channel?: 'stable' | 'beta'
  /** Release version label shown beside the date, such as "v0.1" or "v0.0". */
  version?: string
  /** Short headline that summarizes the release at a glance. */
  title?: string
  /** One plain sentence describing the theme of the update. */
  summary?: string
  /** Optional visual vignette rendered across the top of the release card. */
  banner?: ReleaseBanner
  /** Highlight tags shown on the release header. */
  tags?: readonly ChangeTag[]
  /** ISO date, shown as "19 December 2026". */
  date: string
  parts: ReadonlyArray<{ title: string; points: readonly ChangePoint[] }>
}

const CURATED_CHANGES: readonly Change[] = [
  {
    id: '2026-12-21-beta-settings-labs',
    channel: 'beta',
    version: 'v0.2-beta',
    title: 'Settings Sub-Tabs, Syntax Labs, and Channel Switching',
    summary: 'A calmer single-column Settings layout with dedicated Labs and About pages, tighter page headers, and reliable AI connections.',
    banner: 'channels',
    tags: ['new', 'labs', 'improved', 'fixed'],
    date: '2026-12-21',
    parts: [
      {
        title: 'Settings and Labs',
        points: [
          {
            lead: 'Settings sub-tabs.',
            text: 'General, Labs, and About now sit cleanly under Settings in a straight single-column layout.',
            to: '/settings',
            tag: 'improved',
          },
          {
            lead: 'Syntax Labs.',
            text: 'Try experimental features safely with a one-time notice. Pixel Page Banners now live in Labs and stay off by default for more room.',
            to: '/settings/labs',
            tag: 'labs',
          },
          {
            lead: 'About and Beta switching.',
            text: 'See your active channel and build commit, opt into automatic Beta redirects, and escape back to Stable directly from Beta error screens.',
            to: '/settings/about',
            tag: 'new',
          },
        ],
      },
      {
        title: 'AI and Top Bar',
        points: [
          {
            lead: 'Longer AI sessions.',
            text: 'Fixed the 16-session MCP cap so ChatGPT and Claude can build full courses without getting locked out.',
            tag: 'fixed',
          },
          {
            lead: 'Cleaner top bar.',
            text: 'Removed the AI activity icon from the top bar to keep navigation uncluttered.',
            tag: 'improved',
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-21-v0-1',
    channel: 'stable',
    version: 'v0.1',
    title: 'Library Polish, Canvas Workspace, and Cloud Sync',
    summary: 'Your courses, Home layout, and progress now sync across devices, paired with a full-screen Canvas editor and cleaner Library ordering.',
    banner: 'library',
    tags: ['new', 'improved'],
    date: '2026-12-21',
    parts: [
      {
        title: 'Library',
        points: [
          {
            lead: 'Just Made and Last Played.',
            text: 'New AI-made courses appear first at the top, and your most recently played course carries a clear Last Played badge.',
            to: '/library',
            tag: 'new',
          },
        ],
      },
      {
        title: 'Home and Community',
        points: [
          {
            lead: 'Flexible Home edit mode.',
            text: 'Edit Home stays accessible off the cards, and every section can be hidden or restored while keeping full card styling.',
            to: '/',
            tag: 'improved',
          },
          {
            lead: 'Adaptive Discover.',
            text: 'Community Discover automatically hides courses and bundles you have already added to your Library.',
            to: '/settings/community',
            tag: 'improved',
          },
        ],
      },
      {
        title: 'Create and Sync',
        points: [
          {
            lead: 'Canvas Workspace and Connect.',
            text: 'Edit courses visually in the full-screen Canvas Workspace and connect AI tools with a cleaner sign-in handoff.',
            to: '/create',
            tag: 'new',
          },
          {
            lead: 'Cloud progress sync.',
            text: 'Your lessons, preferences, and Home layout now sync directly to Syntax servers across devices.',
            tag: 'new',
          },
        ],
      },
    ],
  },
  {
    id: '2026-12-19-lesson-buttons',
    channel: 'stable',
    version: 'v0.0',
    title: 'Version 0: Tactile Lesson Buttons and Smoother Starts',
    summary: 'Syntax rebuild foundation with pressable pixel lesson buttons, unified Profile tabs, and shape-matched loading.',
    banner: 'buttons',
    tags: ['new', 'improved'],
    date: '2026-12-19',
    parts: [
      {
        title: 'Library',
        points: [
          {
            lead: 'Lesson buttons.',
            text: 'Every lesson is a pixel button you press, with the ones you are doing first and largest.',
            to: '/library',
            tag: 'new',
          },
        ],
      },
      {
        title: 'Community',
        points: [
          {
            lead: 'Every lesson once.',
            text: 'Switch between All, To Add and Added to see what you have already.',
            tag: 'improved',
          },
        ],
      },
      {
        title: 'Profile',
        points: [
          {
            lead: 'One row.',
            text: 'Overview, Statistics, Edit Profile and Account sit together and stay in view.',
            to: '/profile',
            tag: 'improved',
          },
        ],
      },
      {
        title: 'Everywhere',
        points: [
          { lead: 'Smoother starts.', text: 'Pages wait in their own shape and settle into place instead of snapping in.', tag: 'improved' },
          { lead: 'Menus.', text: 'They open from their button, and are easier to use on a phone.', tag: 'improved' },
          { lead: 'This page.', text: 'Every update, newest first.', to: '/whats-new', tag: 'new' },
        ],
      },
    ],
  },
  {
    id: '2026-12-19-own-pages',
    channel: 'stable',
    title: 'Community Pages, Editable Home, and Phone Swipe',
    summary: 'Dedicated pages for every course, bundle, and maker, plus drag-to-arrange Home cards and swipe-to-dismiss sheets on phones.',
    banner: 'community',
    tags: ['new'],
    date: '2026-12-19',
    parts: [
      {
        title: 'Community',
        points: [
          { lead: 'A site of its own.', text: 'Discover, Courses, Bundles and Makers each have a page.', to: '/settings/community', tag: 'new' },
          { lead: 'Pages for everything.', text: 'Open a course, a bundle or a maker to see what is inside before you add it.', to: '/settings/community/courses', tag: 'new' },
        ],
      },
      {
        title: 'Home',
        points: [
          { lead: 'Yours to arrange.', text: 'Press Edit Home to move cards, make them larger or smaller, or put some away.', to: '/', tag: 'new' },
          { lead: 'No scrolling.', text: 'Everything fits your window, with your lessons along the bottom.', tag: 'improved' },
        ],
      },
      {
        title: 'Profile',
        points: [
          { lead: 'A new look.', text: 'Your name, your picture and your numbers, under a banner with a planet for each subject.', to: '/profile', tag: 'improved' },
          { lead: 'Edit Profile.', text: 'Write a line about yourself and choose the colour of your banner.', tag: 'new' },
        ],
      },
      {
        title: 'Library',
        points: [
          { lead: 'Quick filters.', text: 'See what is in progress, not started or finished in one press.', to: '/library', tag: 'new' },
          { lead: 'Browse All.', text: 'The way to more lessons, at the top of your Library.', tag: 'improved' },
        ],
      },
      {
        title: 'On Your Phone',
        points: [{ lead: 'Swipe to close.', text: 'Every pop-up closes when you swipe it down.', tag: 'improved' }],
      },
    ],
  },
  {
    id: '2026-12-18-unit-circle',
    channel: 'stable',
    title: 'The Unit Circle',
    date: '2026-12-18',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'The Unit Circle.', text: 'Read sine and cosine straight off a circle.', to: '/settings/community/course/sample-unit-circle', tag: 'new' }],
      },
    ],
  },
  {
    id: '2026-12-15-charts',
    channel: 'stable',
    title: 'Charts That Fool You',
    date: '2026-12-15',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'Charts That Fool You.', text: 'Spot a chart that hides something.', to: '/settings/community/course/sample-charts-that-tell-truth', tag: 'new' }],
      },
    ],
  },
  {
    id: '2026-12-12-clocks',
    channel: 'stable',
    title: 'Clocks and Leftovers',
    date: '2026-12-12',
    parts: [
      {
        title: 'New Lessons',
        points: [{ lead: 'Clocks and Leftovers.', text: 'Add hours on a clock and name a day weeks from now.', to: '/settings/community/course/sample-modular-clocks', tag: 'new' }],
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

/** Returns releases visible for the given channel, optionally including unreleased Beta items on Stable. */
export function changesForChannel(channel: SyntaxChannel, includeBeta = channel !== 'stable'): readonly Change[] {
  if (includeBeta || channel !== 'stable') return CHANGES
  return CHANGES.filter(change => !isBetaChange(change))
}

/** The newest release relevant to the current channel (used by the What's New pop-up and seen tracker). */
export function latestChangeForChannel(channel: SyntaxChannel): Change | undefined {
  return changesForChannel(channel, channel !== 'stable')[0]
}
