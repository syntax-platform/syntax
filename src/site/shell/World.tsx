import { memo, useEffect, useState, type CSSProperties } from 'react'
import { SCENES, type Layer, type Scene } from './space/scenes'
import './world.css'

/** Tomorrow has another scene, also for someone who never closes Syntax. It changes when they come back to it. */
function useToday() {
  const [day, setDay] = useState(() => new Date().getDay())
  useEffect(() => {
    const look = () => !document.hidden && setDay(new Date().getDay())
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  return SCENES[day]!
}

const px = (n: number) => `calc(${n} * var(--px))`

const layerStyle = ({ url, x, y, w, h, every = 0, since = 0 }: Layer) => ({
  '--w': px(w), '--h': px(h), '--at': px(x), top: px(y), backgroundImage: `url("${url}")`, animationDuration: `${every}s`, animationDelay: `${-since}s`,
}) as CSSProperties

function Space({ scene, className }: { scene: Scene; className: string }) {
  const [x, y] = scene.middle, [handX, handY] = scene.inHand
  const size = { '--across': scene.w, '--down': scene.h, '--x': x, '--y': y, '--hand-x': handX, '--hand-y': handY, background: scene.back } as CSSProperties
  return (
    <div className={className} style={size} aria-hidden="true">
      <div className="sx-world-scene">
        {scene.layers.map((layer, i) => <i key={i} data-move={layer.move} style={layerStyle(layer)} />)}
      </div>
    </div>
  )
}

/**
 * The one picture every page of Syntax stands in, another one each day. Home looks out on it, and every other page lies
 * over it up to the bar, where the same picture is seen in the same place (sheet.css).
 */
export const World = memo(function World() {
  const today = useToday()
  return (
    <>
      <Space scene={today} className="sx-world" />
      <Space scene={today} className="sx-world sx-world-strip" />
    </>
  )
})

/** The same picture in the same place, for the welcome that plays over the page (welcome/intro). */
export function OpenSky() {
  return <Space scene={useToday()} className="sx-world" />
}

/** The same picture inside a frame of its own, which it fills. */
export function FramedWorld() {
  return <Space scene={useToday()} className="sx-world sx-world-framed" />
}
