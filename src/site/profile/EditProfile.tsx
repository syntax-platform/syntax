import { useEffect, useId, useState } from 'react'
import { Check, User } from 'lucide-react'
import { usePageVisible } from '../frame/pageVisibility'
import { InitialPicture } from './InitialPicture'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { BANNER_COLOURS, BIO_LIMIT, saveProfileCard, tryOnProfileCard, useProfileCard, type ProfileCard } from './profileCard'

/**
 * Edit Profile: your picture (your initial or your account's photo), a line about yourself and the colour of your
 * banner. Each change shows on the profile behind it at once, and leaving without Save puts everything back. The name and the photo itself belong to the account.
 */
export function EditProfile({
  open,
  onClose,
  name,
  photoUrl,
  onEditAccount,
  onNotice,
}: {
  open: boolean
  onClose: () => void
  /** Your name, whose first letter is your picture without a photo. */
  name: string
  /** The photo on the account, if it has one. */
  photoUrl: string | null
  /** Opens the account's own page for the name and the picture. Left out where there is no account to change. */
  onEditAccount?: () => void
  onNotice?: (message: string) => void
}) {
  const card = useProfileCard()
  const [failed, setFailed] = useState(false)
  const bioId = useId()
  const pageShown = usePageVisible()
  const change = (part: Partial<ProfileCard>) => tryOnProfileCard({ ...card, ...part })

  // However it closes, what was not saved is taken off again.
  useEffect(() => {
    if (!open) return
    setFailed(false)
    return () => tryOnProfileCard(null)
  }, [open])

  // Going to another page leaves it too: the profile it changes is no longer behind it.
  useEffect(() => {
    if (open && !pageShown) onClose()
  }, [open, pageShown, onClose])

  const save = () => {
    if (!saveProfileCard(card)) {
      setFailed(true)
      return
    }
    onNotice?.('Profile saved')
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Edit Profile"
      testId="edit-profile"
      aside
      footer={
        <>
          <Key size="small" width="words" tone="quiet" onClick={onClose}>
            Cancel
          </Key>
          <Key size="small" width="words" data-testid="edit-profile-save" onClick={save}>
            Save
          </Key>
        </>
      }
    >
      <div className="sx-edit-profile">
        <fieldset className="sx-edit-profile-field">
          <legend className="sx-edit-profile-label">Picture</legend>
          <div className="sx-edit-profile-pictures">
            <label className="sx-edit-profile-picture" data-testid="edit-profile-picture-sema">
              <input
                type="radio"
                name="picture"
                checked={card.picture === 'sema'}
                onChange={() => change({ picture: 'sema' })}
              />
              <span className="sx-edit-profile-picture-face" aria-hidden="true">
                <InitialPicture name={name} colour={card.banner} />
              </span>
              Your Initial
            </label>
            <label className="sx-edit-profile-picture" data-testid="edit-profile-picture-photo" data-disabled={!photoUrl || undefined}>
              <input
                type="radio"
                name="picture"
                disabled={!photoUrl}
                checked={card.picture === 'photo' && Boolean(photoUrl)}
                onChange={() => change({ picture: 'photo' })}
              />
              <span className="sx-edit-profile-picture-face" aria-hidden="true">
                {photoUrl ? <img src={photoUrl} alt="" /> : <User size={22} strokeWidth={1.85} />}
              </span>
              <span>
                Your Photo
                {!photoUrl && <small>Sign In First</small>}
              </span>
            </label>
          </div>
        </fieldset>
        <div className="sx-edit-profile-field">
          <span className="sx-edit-profile-label">
            <label htmlFor={bioId}>About You</label>
            <small>{BIO_LIMIT - card.bio.length} left</small>
          </span>
          <textarea
            id={bioId}
            rows={2}
            maxLength={BIO_LIMIT}
            placeholder="What are you learning, and why?"
            value={card.bio}
            data-testid="edit-profile-bio"
            onChange={event => change({ bio: event.target.value })}
          />
        </div>
        <fieldset className="sx-edit-profile-field">
          <legend className="sx-edit-profile-label">Banner</legend>
          <div className="sx-edit-profile-colours">
            {BANNER_COLOURS.map(colour => (
              <label key={colour.id} className={`sx-edit-profile-colour sx-lib-hue-${colour.id}`} title={colour.label}>
                <input
                  type="radio"
                  name="banner"
                  aria-label={colour.label}
                  checked={card.banner === colour.id}
                  onChange={() => change({ banner: colour.id })}
                />
                <Check size={18} strokeWidth={2.5} aria-hidden="true" />
              </label>
            ))}
          </div>
        </fieldset>
        {onEditAccount && (
          <p className="sx-edit-profile-note">
            Your name and photo come from your account.{' '}
            <button type="button" onClick={onEditAccount}>Change Them</button>
          </p>
        )}
        {failed && (
          <p className="sx-edit-profile-note" role="alert">
            This browser would not keep the change. Free some space, or turn off private browsing, then press Save again.
          </p>
        )}
      </div>
    </Sheet>
  )
}
