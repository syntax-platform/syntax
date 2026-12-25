import type { SiteAccount } from '../account'
import { InitialPicture } from './InitialPicture'
import { useShownPicture } from './profilePicture'

/** You, as small as a button: your photo, or the first letter of your name. */
export function YourPicture({ account }: { account: SiteAccount }) {
  const picture = useShownPicture(account)
  return picture.kind === 'photo' ? <img src={picture.url} alt="" className="sx-profile-avatar" /> : <InitialPicture name={account.displayName ?? 'Syntax'} />
}
