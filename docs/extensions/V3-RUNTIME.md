# Mod runtime v3

A `.syntax` file is a ZIP archive with a root `manifest.json`, an ES module entry, and any bundled code, styles, and assets. `syntaxMod()` emits the final manifest from the project file `syntax.mod.json`.

```json
{
  "manifestVersion": 3,
  "id": "classroom.perpendicular-lines",
  "name": "Perpendicular Lines",
  "version": "1.0.0",
  "kind": "course",
  "syntaxApi": "^3.0.0"
}
```

The build fills in `entry` and `styles`. `requires` lists the IDs of mods that must be active before activation. Bundle images under package-relative paths or import them from code with Vite.

## Register a screen

```tsx
import { defineMod } from '@syntax/sdk'
import { LessonScreen } from './LessonScreen'

export default defineMod({
  activate(ctx) {
    ctx.registerScreen({
      id: 'lesson',
      title: 'Perpendicular Lines',
      kind: 'course',
      component: LessonScreen,
    })
    ctx.registerCommand({
      id: 'open',
      title: 'Open Perpendicular Lines',
      run: () => ctx.openScreen('lesson'),
    })
  },
})
```

- Use `ctx.storage` for data owned by this mod. Use `ctx.progress` for the course progress shown in Library.
- Use `ctx.assetUrl('assets/diagram.svg')` for files copied into the package. Vite imports resolve against the current package automatically.
- Register listeners and timers with `ctx.registerEvent`, `ctx.registerInterval`, and `ctx.registerTimeout`. Use `ctx.onDispose` for other cleanup and `ctx.signal` to cancel pending work.
- Use `ctx.registerSlot` with `STANDARD_SLOTS` to contribute controls. Use `ctx.registerService` and `useService` to share a versioned API.

Syntax provides React, Framer Motion, `@syntax/sdk`, `@syntax/ui`, `@syntax/ui/math`, and `@syntax/draw` as shared host modules. Load optional drawing features with `import('@syntax/draw')` when the learner opens them.

The service worker streams package files from IndexedDB, including byte ranges for video. When service workers are unavailable, Syntax loads the same archive through Blob URLs. Use Vite-managed imports and `ctx.assetUrl()` for portable assets.
