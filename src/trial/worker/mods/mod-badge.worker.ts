import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.badge',
  name: 'Subject Badge',
  add: {
    'library.card.badge@1': ({ course }) =>
      ui.badge(course.subject ?? 'Course', { testId: 'mod-card-badge' }),
  },
})
