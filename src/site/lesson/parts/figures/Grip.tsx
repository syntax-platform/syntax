import './hand.css'

const ARROWS = {
  x: 'M8 7l-4 5 4 5M16 7l4 5-4 5',
  y: 'M7 8l5-4 5 4M7 16l5 4 5-4',
  both: 'M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
}

/** What a learner takes hold of, the same in every picture. It stands inside whatever listens to the finger and the keys. */
export function Grip({ way, held, locked }: { way: keyof typeof ARROWS; held?: boolean; locked?: boolean }) {
  return <span className="sx-grip" data-held={held || undefined} data-locked={locked || undefined} aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d={ARROWS[way]} /></svg></i></span>
}
