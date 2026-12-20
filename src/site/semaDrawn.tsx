import type { ComponentProps } from 'react'
import { SEMA_EXPRESSIONS, SEMA_SHAPES, SEMA_TAILS } from './sema/bloub'
import { Sema } from './sema/Sema'
import { SemaLookProvider, SYNTAX_SEMA } from './sema/semaLook'
import { loadSitePrefs } from './settings/settingsModel'

const known = <T extends string>(list: readonly { id: T }[], name: string, fallback: T): T => list.find(item => item.id === name)?.id ?? fallback

/** Loaded only while Sema is on (semaSwitch.tsx): Sema in the look chosen in Settings. */
export default function SemaDrawn(props: ComponentProps<typeof Sema>) {
  const { semaShape, semaTail, semaExpression } = loadSitePrefs()
  return (
    <SemaLookProvider
      shape={known(SEMA_SHAPES, semaShape, SYNTAX_SEMA.shape)}
      tail={known(SEMA_TAILS, semaTail, SYNTAX_SEMA.tail)}
      expression={known(SEMA_EXPRESSIONS, semaExpression, SYNTAX_SEMA.expression)}
    >
      <Sema {...props} />
    </SemaLookProvider>
  )
}
