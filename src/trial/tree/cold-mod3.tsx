import { defineTreeModule, wrapExtension } from './foundation'

export default defineTreeModule({
  id: 'cold.mod3',
  name: 'Course Grid Banner',
  extensions: [
    wrapExtension({
      target: 'library.grid@1',
      factory: (ctx, original) => (
        <>
          <div data-testid="cold-banner">
            Showing {ctx.count} of {ctx.total} courses
          </div>
          {original()}
        </>
      ),
    }),
  ],
})
