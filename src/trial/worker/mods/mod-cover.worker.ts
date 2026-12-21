import { defineWorkerMod, ui } from '../workerSdk'

defineWorkerMod({
  id: 'mod.cover',
  name: 'Minimal Cover',
  replace: {
    'library.card.cover@1': ({ course }) => {
      const pct =
        course.totalLessons > 0
          ? Math.round((course.completedLessons / course.totalLessons) * 100)
          : 0
      return ui.cover({
        testId: 'mod-custom-cover',
        heading: course.name.charAt(0).toUpperCase(),
        subtext: `${pct}% done`,
      })
    },
  },
})
