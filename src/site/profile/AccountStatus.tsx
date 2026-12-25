import { useAccount } from '../account'
import { useCloudSync } from '../core/sync/syncState'
import { useLasting } from '../ui/loading'

/** Where this account stands, under the name and in the account window. */
export function AccountStatus({ testId }: { testId: string }) {
  const account = useAccount()
  const { status } = useCloudSync()
  // Every visit saves something, so the word is only there for a save that takes long.
  const saving = useLasting(status === 'syncing')
  const [words, tone] = !account
    ? ['On This Device', 'plain']
    : saving
      ? ['Saving', 'ok']
      : status === 'error'
        ? ['Not Saved Yet', 'note']
        : ['Saved to Your Account', 'ok']
  return (
    <p className="sx-profile-id-status sx-pt-who" data-tone={tone} data-testid={testId}>
      <span className="sx-profile-id-dot" aria-hidden="true" />
      <span>{words}</span>
    </p>
  )
}
