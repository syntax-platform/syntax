import { defineWorkerMod, ui } from './workerSdk'

export default defineWorkerMod({
  id: 'cold.mod1',
  name: 'Course Subject Badge',
  add: {
    'library.card.badge@1': ({ course }) =>
      ui.badge(course.subject ?? 'Course', { testId: 'cold-badge' }),
  },
})
