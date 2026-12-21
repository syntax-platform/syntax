import { defineTreeModule, overrideExtension } from './foundation'

export default defineTreeModule({
  id: 'cold.mod2',
  name: 'Custom Course Cover',
  extensions: [
    overrideExtension({
      target: 'library.card.cover@1',
      factory: ctx => {
        const { course } = ctx
        const initial = (course.name?.[0] ?? '').toUpperCase()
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
      },
    }),
  ],
})
