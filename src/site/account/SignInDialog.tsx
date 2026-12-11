import { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, FlaskConical, RefreshCw, UserPlus, LogIn } from 'lucide-react'
import { Dialog } from '../ui/dialog'
import { logInfo } from '../log'
import { signInProblem, startDemo, type SignInAvailability } from './accountState'
import './account.css'

/**
 * The Sign in dialog. On the Dev site it holds three ways in: sign in, create
 * an account, and the demo account (owner, 2026-12-08: "a demo sign-in,
 * which is how the sample data is seen"). Elsewhere it opens only when
 * signing in cannot start (no account service, blocked, offline), to say so
 * with a next step; otherwise Sign in goes straight to the account service.
 */
export interface SignInDialogProps {
  open: boolean
  onClose: () => void
  signIn: SignInAvailability
  demoAvailable: boolean
  onSignIn: () => void
  onCreateAccount: () => void
  /** The demo started: the caller says so on screen. */
  onDemoStarted: () => void
}

export function SignInDialog({
  open,
  onClose,
  signIn,
  demoAvailable,
  onSignIn,
  onCreateAccount,
  onDemoStarted,
}: SignInDialogProps) {
  const [demoError, setDemoError] = useState<string | null>(null)
  const firstRef = useRef<HTMLButtonElement>(null)
  const problem = signInProblem(signIn)
  const accountsReady = signIn === 'ready'

  useEffect(() => {
    if (open) setDemoError(null)
  }, [open])

  const choose = (action: () => void) => {
    onClose()
    action()
  }

  return (
    <Dialog
      open={open}
      title="Sign In to Syntax"
      onClose={onClose}
      initialFocusRef={firstRef}
      testId="sign-in-dialog"
      motion="crt"
    >
      <p className="sx-sign-in-dialog-lead">Keep your progress on every device.</p>

      <div className="sx-sign-in-options">
        {problem ? (
          <div className="sx-sign-in-problem" data-testid="sign-in-problem" data-kind={signIn}>
            <p className="sx-sign-in-problem-title">{problem.title}</p>
            <p className="sx-sign-in-problem-body">{problem.body}</p>
            {signIn === 'unavailable' && (
              <button
                ref={firstRef}
                type="button"
                className="sx-sign-in-problem-retry sx-pressable"
                data-testid="sign-in-retry"
                onClick={() => {
                  logInfo('auth', 'auth.sign_in_retry', 'Reloading to try sign-in again.')
                  window.location.reload()
                }}
              >
                <RefreshCw size={15} strokeWidth={2} aria-hidden="true" />
                <span>Try Again</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <OptionRow
              ref={firstRef}
              icon={<LogIn size={18} strokeWidth={2} />}
              title="Sign In"
              detail="With the account you already have"
              disabled={!accountsReady}
              testId="sign-in-option-account"
              onPress={() => choose(onSignIn)}
            />
            <OptionRow
              icon={<UserPlus size={18} strokeWidth={2} />}
              title="Create an Account"
              detail="Free. Your progress here comes with you."
              disabled={!accountsReady}
              testId="sign-in-option-create"
              onPress={() => choose(onCreateAccount)}
            />
          </>
        )}

        {demoAvailable && (
          <>
            <div className="sx-sign-in-or" aria-hidden="true">
              <span>Dev Site</span>
            </div>
            <OptionRow
              ref={problem && signIn !== 'unavailable' ? firstRef : undefined}
              icon={<FlaskConical size={18} strokeWidth={2} />}
              title="Try the Demo Account"
              detail="Sample courses and progress. Nothing you do is kept."
              testId="sign-in-option-demo"
              tone="demo"
              onPress={() => {
                const result = startDemo('sign-in-dialog')
                if (result.ok) {
                  onClose()
                  onDemoStarted()
                  return
                }
                setDemoError(
                  result.reason === 'storage'
                    ? 'This browser would not save a copy of your progress, so the demo did not start. Nothing was changed.'
                    : result.reason === 'signed-in'
                      ? 'Sign out first to try the demo account.'
                      : 'The demo account is only on the Dev site.',
                )
              }}
            />
            {demoError && (
              <p className="sx-sign-in-demo-error" role="alert" data-testid="sign-in-demo-error">
                {demoError}
              </p>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}

interface OptionRowProps {
  icon: ReactNode
  title: string
  detail: string
  onPress: () => void
  disabled?: boolean
  testId: string
  tone?: 'demo'
}

const OptionRow = forwardRef<HTMLButtonElement, OptionRowProps>(function OptionRow(
  { icon, title, detail, onPress, disabled = false, testId, tone },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      className="sx-sign-in-option"
      data-tone={tone}
      disabled={disabled}
      data-testid={testId}
      onClick={onPress}
    >
      <span className="sx-sign-in-option-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="sx-sign-in-option-copy">
        <span className="sx-sign-in-option-title">{title}</span>
        <span className="sx-sign-in-option-detail">{detail}</span>
      </span>
      <ArrowRight className="sx-sign-in-option-arrow" size={16} strokeWidth={2} aria-hidden="true" />
    </button>
  )
})
