import { useEffect, type MouseEvent } from 'react'
import { whenIdle } from '../core/whenIdle'
import { addressOf, loadMakerWindow, nameOf, openPerson, type Person } from './person'
import './makerName.css'

/**
 * The name of someone who made something, wherever one is shown. A press opens their profile over the page; with a key
 * held, or a middle press, it is a link like any other.
 */
export function MakerName({ person }: { person: Person }) {
  const outside = person.kind === 'builder'
  useEffect(() => whenIdle(() => void loadMakerWindow()), [])
  const ask = () => { if (person.kind === 'maker') void loadMakerWindow().then(({ askAbout }) => askAbout(person.id)) }
  return (
    <a
      className="sx-maker-name"
      href={addressOf(person)}
      target={outside ? '_blank' : undefined}
      rel={outside ? 'noreferrer' : undefined}
      aria-haspopup="dialog"
      data-testid="maker-name"
      onPointerEnter={ask}
      onFocus={ask}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        openPerson(person)
      }}
    >
      <span>{nameOf(person)}</span>
    </a>
  )
}
