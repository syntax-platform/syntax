import { defineMod, wrap } from './foundation'

export default defineMod({
  id: 'cold.mod3',
  name: 'Course Grid Banner',
  contributions: [
    wrap('library.grid@1', ({ model, children }) => (
      <div>
        <div data-testid="cold-banner">
          Showing {model.count} of {model.total} courses
        </div>
        {children}
      </div>
    )),
  ],
})
