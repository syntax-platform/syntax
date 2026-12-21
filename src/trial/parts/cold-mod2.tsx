import { defineMod, replace } from './foundation'

export default defineMod({
  id: 'cold.mod2',
  name: 'Custom Course Cover',
  contributions: [
    replace('library.card.cover@1', ({ course }) => {
      const initial = (course.name[0] ?? '').toUpperCase()
      const percent =
        course.totalLessons > 0
          ? Math.round((course.completedLessons / course.totalLessons) * 100)
          : 0

      return (
        <div data-testid="cold-cover">
          <span>{initial}</span>
          <span>{percent}%</span>
        </div>
      )
    }),
  ],
})
