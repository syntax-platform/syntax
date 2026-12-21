# Syntax UI Mod Guide: Worker-Isolated UI Islands

Each mod runs inside a Web Worker and returns serializable UI trees built with `ui` helpers from `./workerSdk`. Syntax renders every node on the main thread with its own controls and terminates any worker that stalls.

```ts
import { defineWorkerMod, ui } from './workerSdk'
```

Every mod calls `defineWorkerMod({ id, name, add?, replace?, wrap?, hide?, tokens? })`.

## Operations

- `add: { [slotTarget]: (model) => UiNode | null }` appends UI to a slot.
- `replace: { [partTarget]: (model) => UiNode | null }` replaces a part's default UI.
- `wrap: { [partTarget]: (model) => UiNode }` wraps a part; you MUST include `ui.outlet()` inside the returned tree where the original part should render.
- `hide: ['library.add-button@1']` hides optional parts.
- `tokens: { 'library.strip@1': { '--sx-...': value } }` overrides `--sx-*` CSS tokens scoped to that part.

## UI primitives (`ui`)

- `ui.badge(text, { testId?, tone?: 'neutral' | 'accent' })`
- `ui.banner(text, { testId? })`
- `ui.cover({ heading, subtext?, background?, color?, testId? })`
- `ui.box({ testId?, className?, style? }, ...children)`
- `ui.stack({ testId?, style? }, ...children)`
- `ui.row({ testId?, style? }, ...children)`
- `ui.text(text, { testId?, style? })`
- `ui.outlet()` (required inside `wrap`)

## Library targets and models

| Target ID | Kind | Allowed ops | Model fields |
|---|---|---|---|
| `library.add-button@1` | part | replace, wrap, hide | `{}` |
| `library.strip@1` | part | replace, wrap, hide, tokens | `{ states, activeState }` |
| `library.before-grid@1` | slot | add | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.grid@1` | part | replace, wrap | `{ count, total, activeState, activeSubject, searchValue }` |
| `library.card.cover@1` | part | replace, wrap | `{ course, isOffline, justAdded }` |
| `library.card.badge@1` | slot | add | `{ course }` |

`course` fields: `{ id, name, subject, author, completedLessons, totalLessons, hasOpenedLesson, hue, art, disabled, needsConnection, loadFailed }`.

## Short example

```ts
import { defineWorkerMod, ui } from './workerSdk'

export default defineWorkerMod({
  id: 'example.note',
  name: 'Library Note',
  add: {
    'library.before-grid@1': ({ count, total }) =>
      ui.banner(`Showing ${count} of ${total} courses`),
  },
})
```
