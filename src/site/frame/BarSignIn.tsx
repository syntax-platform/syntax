import { LogIn } from 'lucide-react'
import { Button } from '../ui/action'

/**
 * Sign in, in the exact centre of the top bar (owner, 2026-12-08 night: "in
 * the center of the top nav bar"). It shows only when the person is signed
 * out and sign-in is ready, so it never flashes in and out while the account
 * loads; it fades in once. Signed in, the centre stays empty: the profile
 * button keeps its place at the right.
 */
export interface BarSignInModel {
  /** True when signed out and sign-in can open. */
  show: boolean
  onOpen: () => void
}

export function BarSignIn({ model, placement }: { model?: BarSignInModel; placement: 'desk' | 'phone' }) {
  if (!model?.show) return null
  return (
    <div className={`sx-bar-sign-in is-${placement}`} data-testid={`${placement}-bar-sign-in-slot`}>
      <Button
        variant="primary"
        size="compact"
        className="sx-bar-sign-in-btn"
        data-testid={placement === 'desk' ? 'bar-sign-in' : 'phone-bar-sign-in'}
        onClick={model.onOpen}
      >
        {placement === 'desk' && <LogIn size={15} strokeWidth={2} aria-hidden="true" />}
        <span>Sign in</span>
      </Button>
    </div>
  )
}
