import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.conflict-a',
  name: 'Cover Alpha',
  replace: {
    'library.card.cover@1': ({ course }) =>
      ui.cover({
        testId: 'mod-conflict-a-cover',
        heading: `Alpha: ${course.name}`,
        background: '#e8efff',
        color: '#1d55ee',
      }),
  },
})
