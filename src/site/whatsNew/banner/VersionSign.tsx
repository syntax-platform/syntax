import { useEffect, useRef, useState } from 'react'
import { bannerOf, numberOf, shortLabelOf, type Versioned } from './choose'
import { pictureOfPlace } from './picture'
import './banner.css'

/** A version in a list: its own place, small, with its number on it. Its picture is asked for once it is nearly in sight. */
export function VersionSign({ of }: { of: Versioned }) {
  const sign = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (near) return
    const watch = new IntersectionObserver(seen => { if (seen.at(-1)!.isIntersecting) setNear(true) }, { rootMargin: '400px' })
    watch.observe(sign.current!)
    return () => watch.disconnect()
  }, [near])
  const { look, back, front } = pictureOfPlace(bannerOf(of).place, true)
  const number = numberOf(of)
  return (
    <span ref={sign} className="sx-banner sx-sign" style={look} role={number ? 'img' : undefined} aria-label={number ? shortLabelOf(of) : undefined} aria-hidden={number ? undefined : true} data-testid="version-sign">
      <span className="sx-banner-place">
        {near && <i style={back} />}
        {near && front && <i style={front} />}
      </span>
      {number && <b data-long={number.length > 3 || undefined}>{number}</b>}
    </span>
  )
}
