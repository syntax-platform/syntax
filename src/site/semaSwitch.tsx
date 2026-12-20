import { lazy, Suspense, type ComponentProps } from 'react'
import type { Sema as SemaDrawing } from './sema/Sema'

/**
 * Sema is put away for now (the owner, 2026-12-19: "not to show Sema right now"). This is the one switch (DECISIONS
 * N1xxC). Off, Sema is drawn nowhere and none of its code is in the build: every Sema in the site is the one below,
 * and the build drops the import of `sema/` when it sees the switch is off. `true` brings Sema back where it was, in
 * the look chosen in Settings; its code is kept as it was in `sema/`.
 */
export const SEMA_ON: boolean = false

const Drawn = SEMA_ON ? lazy(() => import('./semaDrawn')) : null
const Settings = SEMA_ON ? lazy(() => import('./settings/tabs/SemaSettings').then(module => ({ default: module.SemaSettings }))) : null
const DevPage = SEMA_ON ? lazy(() => import('./pages/DevSemaPage').then(module => ({ default: module.DevSemaPage }))) : null

export type { SemaExpressionName, SemaLookPoint, SemaState } from './sema/Sema'

export function Sema(props: ComponentProps<typeof SemaDrawing>) {
  if (!Drawn) return null
  return (
    <Suspense fallback={null}>
      <Drawn {...props} />
    </Suspense>
  )
}

/** Settings' Sema section: its look and the Show Sema switch. */
export function SemaSettingsSection(props: ComponentProps<typeof import('./settings/tabs/SemaSettings').SemaSettings>) {
  if (!Settings) return null
  return (
    <Suspense fallback={null}>
      <Settings {...props} />
    </Suspense>
  )
}

/** Every size of Sema, at #/dev/sema. */
export function DevSemaSizes(props: ComponentProps<typeof import('./pages/DevSemaPage').DevSemaPage>) {
  if (!DevPage) return null
  return (
    <Suspense fallback={null}>
      <DevPage {...props} />
    </Suspense>
  )
}
