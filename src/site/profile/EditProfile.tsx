import { useEffect, useId, useState } from 'react'
import { Check, User } from 'lucide-react'
import type { SemaExpressionName, SemaShapeName } from '../sema/bloub'
import { Sema } from '../sema/Sema'
import { Key } from '../ui/key'
import { Sheet } from '../ui/sheet'
import { BANNER_COLOURS, BIO_LIMIT, saveProfileCard, useProfileCard, type ProfileCard } from './profileCard'

/**
 * Edit Profile: your picture (your Sema or your account's photo), a line about yourself and the colour of your
 * banner. The name and the photo itself belong to the account.
 */
export function EditProfile({
  open,
  onClose,
  photoUrl,
  semaShape,
  semaExpression,
  onEditAccount,
  onNotice,
}: {
  open: boolean
  onClose: () => void
  /** The photo on the account, if it has one. */
  photoUrl: string | null
  semaShape: SemaShapeName
  semaExpression: SemaExpressionName
  /** Opens the account's own page for the name and the picture. Left out where there is no account to change. */
  onEditAccount?: () => void
  onNotice?: (message: string) => void
}) {
  const saved = useProfileCard()
  const [draft, setDraft] = useState<ProfileCard>(saved)
  const [failed, setFailed] = useState(false)
  const bioId = useId()
  // Each opening starts from what is saved. A change made elsewhere never wipes what is being typed.
  useEffect(() => {
    if (!open) return
    setDraft(saved)
    setFailed(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const save = () => {
    if (!saveProfileCard(draft)) {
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
                checked={draft.picture === 'sema'}
                onChange={() => setDraft({ ...draft, picture: 'sema' })}
              />
              <span className="sx-edit-profile-picture-face" aria-hidden="true">
                <Sema variant="face" size={48} edge="smooth" shape={semaShape} expression={semaExpression} interactive={false} followCursor={false} decorative animationPaused />
              </span>
              Sema
            </label>
            <label className="sx-edit-profile-picture" data-testid="edit-profile-picture-photo" data-disabled={!photoUrl || undefined}>
              <input
                type="radio"
                name="picture"
                disabled={!photoUrl}
                checked={draft.picture === 'photo' && Boolean(photoUrl)}
                onChange={() => setDraft({ ...draft, picture: 'photo' })}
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
            <small>{BIO_LIMIT - draft.bio.length} left</small>
          </span>
          <textarea
            id={bioId}
            rows={3}
            maxLength={BIO_LIMIT}
            placeholder="What are you learning, and why?"
            value={draft.bio}
            data-testid="edit-profile-bio"
            onChange={event => setDraft({ ...draft, bio: event.target.value })}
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
                  checked={draft.banner === colour.id}
                  onChange={() => setDraft({ ...draft, banner: colour.id })}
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
