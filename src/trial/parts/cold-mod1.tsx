import { add, defineMod } from './foundation'

export default defineMod({
  id: 'cold.mod1',
  name: 'Course Subject Badge',
  contributions: [
    add('library.card.badge@1', ({ course }) => (
      <span data-testid="cold-badge">{course.subject ?? 'Course'}</span>
    )),
  ],
})
