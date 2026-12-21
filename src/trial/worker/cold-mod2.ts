import { defineWorkerMod, ui } from './workerSdk'

export default defineWorkerMod({
  id: 'cold.mod2',
  name: 'Custom Course Cover',
  replace: {
    'library.card.cover@1': ({ course }) => {
      const percent =
        course.totalLessons > 0
          ? Math.round((course.completedLessons / course.totalLessons) * 100)
          : 0

      return ui.cover({
        heading: course.name.charAt(0).toUpperCase(),
        subtext: `${percent}%`,
        testId: 'cold-cover',
      })
    },
  },
})
