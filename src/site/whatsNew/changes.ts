/**
 * Syntax's own changelog, newest first. Add an entry at the top for each update a learner would notice;
 * its `id` is what "seen" is measured by, so a new id shows What's New once to everyone who was here before.
 */
export interface Change {
  id: string
  /** ISO date, shown as "19 December 2026". */
  date: string
  title: string
  points: readonly string[]
}

export const CHANGES: readonly Change[] = [
  {
    id: '2026-12-19-community',
    date: '2026-12-19',
    title: 'Community Moves to Settings',
    points: [
      'Your Library now shows only your lessons. Browse All opens Community.',
      'Community has search as you type, subject chips, Made By and Sort.',
      'Open Full Window shows Community in a tab of its own.',
    ],
  },
  {
    id: '2026-12-19-home',
    date: '2026-12-19',
    title: 'Home Is Yours to Arrange',
    points: [
      'Home fits your window and never scrolls.',
      'Your lessons sit along the bottom, with a way to add more.',
      'Edit Home lets you swap cards by dragging them, or put some away.',
    ],
  },
  {
    id: '2026-12-19-simpler',
    date: '2026-12-19',
    title: 'A Simpler Start',
    points: [
      'Two tabs, Home and Library.',
      'Getting started is three short screens, then your first lesson.',
    ],
  },
]
