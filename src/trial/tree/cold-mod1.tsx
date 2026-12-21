import { attachExtension, defineTreeModule } from './foundation'

export default defineTreeModule({
  id: 'cold.mod1',
  name: 'Course Subject Badge',
  extensions: [
    attachExtension({
      target: 'library.card.badge@1',
      factory: ctx => (
        <span data-testid="cold-badge">{ctx.course.subject ?? 'Course'}</span>
      ),
    }),
  ],
})
