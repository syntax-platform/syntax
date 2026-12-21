# Syntax UI Mod Guide: Typed Parts and Slots

Import helpers from `./foundation`:

```ts
import { add, defineMod, hide, replace, tokens, wrap } from './foundation'
```

Every mod exports one `defineMod({ id, name, contributions })` object. You never register error boundaries or check for conflicts yourself; Syntax wraps every contribution automatically.

## Operations

- `add(slotTarget, (model) => JSX, { order? })` appends UI to a slot.
- `replace(partTarget, (model) => JSX)` replaces a part's default UI.
- `wrap(partTarget, ({ model, children }) => JSX, { order? })` wraps a part while keeping `{children}` rendered inside.
- `hide(partTarget)` hides an optional part.
- `tokens(partTarget, { '--sx-...': value })` overrides `--sx-*` CSS custom properties scoped to that part.

## Library targets and models

| Target ID | Kind | Allowed ops | Model fields |
|---|---|---|---|
| `library.add-button@1` | part | replace, wrap, hide | `{ onNavigate: (path: string) => void }` |
| `library.strip@1` | part | replace, wrap, hide, tokens | `{ states, activeState, onSelect }` |
| `library.before-grid@1` | slot | add | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.grid@1` | part | replace, wrap | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.card.cover@1` | part | replace, wrap | `{ course, isOffline, justAdded }` |
| `library.card.badge@1` | slot | add | `{ course }` |

`course` fields: `{ id, name, subject, author, completedLessons, totalLessons, hasOpenedLesson, hue, art, disabled, needsConnection, loadFailed }`.

## Short example

```tsx
import { add, defineMod } from './foundation'

export default defineMod({
  id: 'example.note',
  name: 'Library Note',
  contributions: [
    add('library.before-grid@1', ({ count, total }) => (
      <p>Showing {count} of {total} courses</p>
    )),
  ],
})
```
