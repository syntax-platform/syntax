import { useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown } from 'lucide-react'
import { PRESS_FEELS, onPressFeel, pressFeel, setPressFeel } from '../ui/key/pressFeel'
import './pressFeelSwitch.css'

/**
 * TRIAL ONLY: the owner picks how the tiles answer the pointer (ui/key/pressFeel.ts). A small pill in the middle of the
 * top bar, where nothing else is, so it covers no tile; it opens a short list on click.
 */
export function PressFeelSwitch() {
  const feel = useSyncExternalStore(onPressFeel, pressFeel, pressFeel)
  const [open, setOpen] = useState(false)
  const chosen = PRESS_FEELS.find(item => item.feel === feel)
  // On the page itself, so it stands above the top bar.
  return createPortal(
    <div className="sx-press-feel-switch" onKeyDown={event => event.key === 'Escape' && setOpen(false)}>
      <button type="button" className="sx-press-feel-pill" aria-expanded={open} onClick={() => setOpen(!open)}>
        Press: {chosen?.short}
        <ChevronDown size={14} strokeWidth={2.25} aria-hidden="true" />
      </button>
      {open && (
        <fieldset className="sx-press-feel-list">
          <legend>How the Tiles Press</legend>
          {PRESS_FEELS.map(item => (
            <label key={item.feel}>
              <input
                type="radio"
                name="press-feel"
                checked={item.feel === feel}
                onChange={() => {
                  setPressFeel(item.feel)
                  setOpen(false)
                }}
              />
              <span>
                <strong>{item.label}</strong>
                {item.line}
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </div>,
    document.body,
  )
}
