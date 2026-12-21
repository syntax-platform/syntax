import { Pencil } from 'lucide-react'
import { setHomeEditing } from './homeEditing'

/**
 * Edit Home, on no card, so putting any card away never takes it away (plan/blueprints/home-board.md). On a desk it
 * stands in the window's bottom-left corner; on a phone it ends the page, under the last card. Hidden while editing,
 * when the edit bar's Done ends it.
 */
export function HomeEditButton({ hidden }: { hidden: boolean }) {
  return (
    <button
      type="button"
      className="sx-home-edit-open"
      aria-label="Edit Home"
      title="Edit Home"
      data-testid="home-edit"
      hidden={hidden}
      onClick={() => setHomeEditing(true, 'home')}
    >
      <Pencil size={16} strokeWidth={2.2} aria-hidden="true" />
      <span className="sx-home-edit-open-word">Edit Home</span>
    </button>
  )
}
