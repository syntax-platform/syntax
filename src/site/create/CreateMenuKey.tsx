import '@fontsource-variable/bricolage-grotesque/wght.css'
import { Sparkles } from 'lucide-react'
import { Key } from '../ui/key'
import { AI_CHOICES } from './ai'
import './create.css'

/**
 * The way into Create on a phone: the first thing in the menu, and the only raised one there. The word on the left, the
 * three AIs it works with on the right.
 */
export function CreateMenuKey({ onOpen }: { onOpen: () => void }) {
  return (
    <Key
      tone="quiet"
      width="full"
      size="small"
      role="menuitem"
      className="sx-create-menu-key"
      aria-label="Create a course with your AI"
      data-testid="menu-create"
      onClick={onOpen}
    >
      <span className="sx-create-menu-word">
        <Sparkles size={16} strokeWidth={2} aria-hidden="true" />
        Create
      </span>
      <span className="sx-create-menu-ais" aria-hidden="true">
        {AI_CHOICES.map(choice => (
          <img key={choice.id} src={choice.mark} alt="" width={24} height={24} draggable={false} />
        ))}
      </span>
    </Key>
  )
}
