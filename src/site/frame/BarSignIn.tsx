import { SignInButton } from '../account/SignInButton'
import type { AccountMode } from '../account/accountState'

/**
 * The top bar's centre (owner, 2026-12-08 night: "in the center of the top
 * nav bar"), by account state:
 *   signed-out  Sign in, once the account has finished loading, so it never
 *               flashes for someone who turns out to be signed in. It fades
 *               in once; the slot is centred absolutely, so nothing moves.
 *   signed-in   empty: the profile button keeps its place at the right.
 *   demo        a dashed capsule, "Demo account", with Leave beside it.
 */
export interface BarSignInModel {
  mode: AccountMode
  /** Signed out and sign-in has an answer (ready, or a problem to explain). */
  show: boolean
  onOpen: () => void
  onLeaveDemo: () => void
}

export function BarSignIn({ model, placement }: { model?: BarSignInModel; placement: 'desk' | 'phone' }) {
  if (!model) return null
  if (model.mode === 'demo') {
    return (
      <div className={`sx-bar-sign-in sx-bar-account is-${placement}`} data-testid={`${placement}-bar-demo-slot`}>
        <span className="sx-demo-capsule" data-testid={placement === 'desk' ? 'bar-demo' : 'phone-bar-demo'}>
          <span className="sx-demo-capsule-label">
            {placement === 'desk' ? (
              <>
                <strong>Demo account</strong>
                <span>Nothing is kept</span>
              </>
            ) : (
              <strong>Demo</strong>
            )}
          </span>
          <button
            type="button"
            className="sx-demo-capsule-leave"
            data-testid={placement === 'desk' ? 'bar-leave-demo' : 'phone-bar-leave-demo'}
            onClick={model.onLeaveDemo}
          >
            Leave
          </button>
        </span>
      </div>
    )
  }
  if (model.mode !== 'signed-out' || !model.show) return null
  return (
    <div className={`sx-bar-sign-in sx-bar-account is-${placement}`} data-testid={`${placement}-bar-sign-in-slot`}>
      <SignInButton
        size={placement === 'desk' ? 'bar' : 'phone'}
        testId={placement === 'desk' ? 'bar-sign-in' : 'phone-bar-sign-in'}
        onPress={model.onOpen}
      />
    </div>
  )
}
