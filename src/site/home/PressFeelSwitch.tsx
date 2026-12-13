import { useSyncExternalStore } from 'react'
import { PRESS_FEELS, onPressFeel, pressFeel, setPressFeel } from '../ui/key/pressFeel'
import './pressFeelSwitch.css'

/** TRIAL ONLY: the owner picks how the tiles answer the pointer (ui/key/pressFeel.ts). */
export function PressFeelSwitch() {
  const feel = useSyncExternalStore(onPressFeel, pressFeel, pressFeel)
  const chosen = PRESS_FEELS.find(item => item.feel === feel)
  return (
    <fieldset className="sx-press-feel-switch">
      <legend>How the Tiles Press</legend>
      {PRESS_FEELS.map(item => (
        <label key={item.feel}>
          <input type="radio" name="press-feel" checked={item.feel === feel} onChange={() => setPressFeel(item.feel)} />
          {item.label}
        </label>
      ))}
      <p>{chosen?.line}</p>
    </fieldset>
  )
}
