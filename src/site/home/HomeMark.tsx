import type { Ref } from 'react'
import { Places } from '../shell/Places'
import { TheS } from '../shell/TheS'
import './homeMark.css'

export interface HomeMarkProps {
  ref?: Ref<HTMLButtonElement>
  apart: boolean
  onTurn: (apart: boolean) => void
  onNavigate: (path: string) => void
}

/** The S on Home. Pressed, it comes apart and the ground under it stretches into the notch its places stand on. */
export function HomeMark({ ref, apart, onTurn, onNavigate }: HomeMarkProps) {
  return (
    <>
      <Places path="/" home inert={!apart} onNavigate={onNavigate} />
      <button
        ref={ref}
        type="button"
        className="sx-home-mark"
        aria-label={apart ? 'Close Home' : 'Open Home'}
        aria-expanded={apart}
        data-testid="home-mark"
        onClick={() => onTurn(!apart)}
      >
        <TheS grows />
      </button>
    </>
  )
}
