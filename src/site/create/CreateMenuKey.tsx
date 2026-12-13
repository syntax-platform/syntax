import { useEffect, useState } from 'react'
import '@fontsource-variable/bricolage-grotesque/wght.css'
import { useReducedMotion } from 'framer-motion'
import { Key } from '../ui/key'
import { AI_CHOICES } from './ai'
import { markTeased, teasedThisVisit } from './tease'
import './create.css'

/**
 * The way into Create on a phone: the first thing in the menu, and the only raised one there. The word on the left, the
 * three AIs on the right. The first time the menu is opened in a visit, the rainbow streak crosses it once.
 */
export function CreateMenuKey({ onOpen }: { onOpen: () => void }) {
  const still = useReducedMotion()
  const [sweep] = useState(() => !still && !teasedThisVisit())
  useEffect(() => {
    if (sweep) markTeased()
  }, [sweep])

  return (
    <Key
      tone="quiet"
      width="full"
      role="menuitem"
      className="sx-create-menu-key"
      aria-label="Create a course with your AI"
      data-testid="menu-create"
      onClick={onOpen}
    >
      <span className="sx-create-menu-word">Create</span>
      <span className="sx-create-menu-ais" aria-hidden="true">
        {AI_CHOICES.map(choice => (
          <img key={choice.id} src={choice.mark} alt="" width={26} height={26} draggable={false} />
        ))}
      </span>
      {sweep && <span className="sx-create-menu-streak" aria-hidden="true" />}
    </Key>
  )
}
