// The drawings around the landing page's hero and its blue band, in Syntax blue line art: a ringed
// planet, a paper plane that flies in on its dotted trail and loops when pointed at, and sparkles.
import { useState } from 'react'
import { SkyDot, SkyPlane, SkyPlanet, SkySpark } from '../shared/SkyArt'

/** The planet, sparkles and dust behind the hero. The plane is placed with the hero's words. */
export function HeroSky() {
  return (
    <div className="lp-sky lp-hero-sky" aria-hidden="true">
      <SkyPlanet className="lp-sky-planet" />
      <SkySpark className="lp-spark lp-spark-1" />
      <SkySpark className="lp-spark lp-spark-2" />
      <SkySpark className="lp-spark lp-spark-3" />
      <SkySpark className="lp-spark lp-spark-4" />
      <SkyDot className="lp-dust lp-dust-1" />
      <SkyDot className="lp-dust lp-dust-2" />
      <SkyDot className="lp-dust lp-dust-3" />
    </div>
  )
}

/** The paper plane under the hero's buttons. Pointing at it, or tapping it, sends it round a loop. */
export function HeroPlane() {
  const [looping, setLooping] = useState(false)
  return (
    <span
      className="lp-plane"
      aria-hidden="true"
      data-looping={looping || undefined}
      onPointerEnter={() => setLooping(true)}
      onClick={() => setLooping(true)}
      onAnimationEnd={event => {
        if ((event.target as Element).classList?.contains('lp-sky-plane-loop')) setLooping(false)
      }}
    >
      <SkyPlane className="lp-plane-art" />
    </span>
  )
}

/** The blue band's sky: one wide dotted orbit behind the question, a planet and sparkles, in white. */
export function BandSky() {
  return (
    <div className="lp-sky lp-band-sky" aria-hidden="true">
      <svg className="lp-band-orbit" viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" fill="none">
        <ellipse cx="820" cy="560" rx="920" ry="240" transform="rotate(-9 820 560)" />
        <ellipse cx="820" cy="560" rx="660" ry="160" transform="rotate(-9 820 560)" opacity="0.6" />
      </svg>
      <SkyPlanet className="lp-band-planet" />
      <SkySpark className="lp-spark lp-spark-5" />
      <SkySpark className="lp-spark lp-spark-6" />
      <SkySpark className="lp-spark lp-spark-7" />
      <SkyDot className="lp-dust lp-dust-4" />
      <SkyDot className="lp-dust lp-dust-5" />
    </div>
  )
}
