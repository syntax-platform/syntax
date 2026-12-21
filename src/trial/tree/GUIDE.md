# Syntax UI Mod Guide: Declarative Extension Tree

Import helpers from `./foundation`:

```ts
import {
  attachExtension,
  defineTreeModule,
  disableExtension,
  overrideExtension,
  overrideTokens,
  wrapExtension,
} from './foundation'
```

Every mod exports one `defineTreeModule({ id, name, extensions })` object. Syntax assembles and validates the full node tree before rendering, and wraps every extension in its own error boundary.

## Extension blueprints

- `attachExtension({ target, order?, factory: (ctx) => JSX })` attaches to a `many` input.
- `overrideExtension({ target, factory: (ctx) => JSX })` replaces a `one` node.
- `wrapExtension({ target, order?, factory: (ctx, original) => JSX })` wraps a `one` node; call `original()` inside your JSX to render the wrapped node.
- `disableExtension({ target })` hides an optional `one` node.
- `overrideTokens({ target, tokens: { '--sx-...': value } })` applies scoped `--sx-*` CSS tokens to a tokenable node.

## Library tree nodes

| Node ID | Cardinality | Allowed blueprints | Context (`ctx`) fields |
|---|---|---|---|
| `library.add-button@1` | one (optional) | override, wrap, disable | `{ onNavigate: (path: string) => void }` |
| `library.strip@1` | one (optional, tokenable) | override, wrap, disable, tokens | `{ states, activeState, onSelect }` |
| `library.before-grid@1` | many | attach | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.grid@1` | one | override, wrap | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.card.cover@1` | one | override, wrap | `{ course, isOffline, justAdded }` |
| `library.card.badge@1` | many | attach | `{ course }` |

`course` fields: `{ id, name, subject, author, completedLessons, totalLessons, hasOpenedLesson, hue, art, disabled, needsConnection, loadFailed }`.

## Short example

```tsx
import { attachExtension, defineTreeModule } from './foundation'

export default defineTreeModule({
  id: 'example.note',
  name: 'Library Note',
  extensions: [
    attachExtension({
      target: 'library.before-grid@1',
      factory: ctx => <p>Showing {ctx.count} of {ctx.total} courses</p>,
    }),
  ],
})
```
