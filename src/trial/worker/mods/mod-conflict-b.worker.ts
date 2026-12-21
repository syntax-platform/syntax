import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.conflict-b',
  name: 'Cover Beta',
  replace: {
    'library.card.cover@1': ({ course }) =>
      ui.cover({
        testId: 'mod-conflict-b-cover',
        heading: `Beta: ${course.name}`,
        background: '#fde9ee',
        color: '#ca2a56',
      }),
  },
})
