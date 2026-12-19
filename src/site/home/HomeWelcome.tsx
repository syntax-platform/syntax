import { useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import { IconButton } from '../ui/action'
import { Island } from '../ui/island'
import { HomeSema } from './HomeSema'

const SEMA = 56
/** Sema is drawn again at each size, so it grows in steps and not with every pixel of a pull. */
const SEMA_STEP = 8

/**
 * The greeting. It is as tall as its words until the learner gives it more room (homeLayout, welcomeFills); then Sema
 * and the words grow to fill the card, side by side in a wide one and one over the other in a tall one.
 */
export function HomeWelcome({ greeting, line, showSema, waiting, fills, onEdit }: {
  greeting: string
  line: string
  showSema: boolean
  /** Nothing to continue yet, so Sema looks at what there is to press. */
  waiting: boolean
  fills: boolean
  /** Opens Edit Home. Left out while there is no Board to edit. */
  onEdit?: () => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [sema, setSema] = useState(SEMA)
  const [tall, setTall] = useState(false)

  useEffect(() => {
    const box = boxRef.current
    if (!fills || !box || typeof ResizeObserver === 'undefined') {
      setSema(SEMA)
      setTall(false)
      return
    }
    const watch = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      // Hidden behind another page, it keeps the size it had.
      if (width === 0 || height === 0) return
      setTall(height > width)
      const room = width > height ? Math.min(width * 0.3, height * 0.66) : Math.min(width * 0.5, height * 0.34)
      setSema(Math.min(168, Math.max(SEMA, Math.floor(room / SEMA_STEP) * SEMA_STEP)))
    })
    watch.observe(box)
    return () => watch.disconnect()
  }, [fills])

  return (
    <Island className="sx-home-welcome" aria-label="Welcome">
      <div ref={boxRef} className="sx-home-welcome-box" data-fills={fills || undefined} data-tall={tall || undefined}>
        {showSema && <HomeSema size={sema} lookingAtStateButton={waiting} />}
        <div className="sx-home-welcome-words">
          <h1 className="sx-home-welcome-title" data-testid="home-greeting">{greeting}</h1>
          <p className="sx-home-welcome-sub" data-testid="home-quiet-line">{line}</p>
        </div>
      </div>
      {onEdit && (
        <IconButton className="sx-home-edit-open" aria-label="Edit Home" title="Edit Home" data-testid="home-edit" onClick={onEdit}>
          <Pencil size={16} strokeWidth={2} aria-hidden="true" />
        </IconButton>
      )}
    </Island>
  )
}
