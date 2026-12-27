import type { CSSProperties } from 'react'
import { bannerOf, isBig, type Versioned } from './choose'
import { pictureOfPlace, ROCKS } from './picture'
import './banner.css'

export interface Screen {
  src: string
  /** Taken in the shape of a phone. */
  phone?: boolean
  className?: string
}

export interface BannerProps {
  of: Versioned
  large?: boolean
  /** Something else is written on it, in the place of its word. */
  titled?: boolean
  screens?: readonly Screen[]
}

/** About how wide a word is, in the size of its letters. */
const wideOf = (word: string) => [...word].reduce((sum, letter) => sum + (letter === '.' || letter === ' ' ? 0.26 : /[\p{Lu}mw]/u.test(letter) ? 0.76 : 0.58), 0)

/**
 * The picture of one version (choose.ts): a place, and on a large one a word that stands in it, asteroids
 * before it and the real app. It says nothing, so it is never read out: the words beside it are the text.
 */
export function Banner({ of, large = isBig(of), titled = false, screens = [] }: BannerProps) {
  const { place, word, mood } = bannerOf(of)
  const { look, back, front } = pictureOfPlace(place)
  const standing = { ...look, '--wide': Math.max(1.6, wideOf(word)).toFixed(2) } as CSSProperties
  return (
    <span className="sx-banner" data-large={large || undefined} style={standing} aria-hidden="true">
      <span className="sx-banner-place">
        <i style={back} />
        {large && !titled && word && <b>{word}</b>}
        {front && <i style={front} />}
        {screens.map(screen => (
          <img key={screen.src} className={screen.className} data-phone={screen.phone || undefined} src={screen.src} alt="" loading="lazy" decoding="async" />
        ))}
      </span>
      {large && mood === 'rocks' && ROCKS.map((rock, i) => <i key={i} className="sx-banner-rock" style={rock} />)}
    </span>
  )
}
