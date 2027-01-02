import type { CSSProperties } from 'react'
import { SCENES, type Layer, type Scene } from '../../shell/space/scenes'
import { PLACES, type Place, type SceneName } from './choose'

const [sea, star, green, rings, desert, gold, ice] = SCENES
/**
 * Each picture, how many of its layers stand behind the word, how far it may leave the left edge, in art pixels, so that a
 * planet begins after the words, and how far what stands before the word is let down, so that it covers a letter's foot and
 * never a whole letter. Only a picture whose ground goes on there by itself may leave the edge.
 */
const OF: Record<SceneName, readonly [Scene, behind: number, spare: number, down?: number]> = {
  sea: [sea, 4, 0], star: [star, 2, 70], green: [green, 1, 64], rings: [rings, 3, 70, 54], desert: [desert, 2, 0], gold: [gold, 1, 64], ice: [ice, 1, 64],
}

const px = (n: number) => `calc(${n} * var(--px))`

/** Emcee Flesher's asteroids, a small and a tiny one. */
export const ROCKS = [54, 30].map(wide => {
  const { url, w, h } = green.layers.find(layer => layer.w === wide)!
  return { backgroundImage: `url("${url}")`, width: px(w), height: px(h) } as CSSProperties
})

/** A sky goes on to the side of its picture, where a planet would be there twice. */
const SKIES = [star.layers[0], star.layers[1], ...rings.layers.slice(0, 3)]

/** Several layers as the backgrounds of one element, the top one first. Nothing in a banner drifts, so they need no more. */
function painted(layers: readonly Layer[], down = 0): CSSProperties {
  const top = [...layers].reverse()
  return {
    backgroundImage: top.map(({ url }) => `url("${url}")`).join(),
    backgroundSize: top.map(({ w, h }) => `${px(w)} ${px(h)}`).join(),
    backgroundPosition: top.map(({ x, y }) => `calc(var(--at-x) + ${px(x)}) calc(var(--at-y) + ${px(y + down)})`).join(),
    backgroundRepeat: top.map(layer => (SKIES.includes(layer) ? 'repeat-x' : 'no-repeat')).join(),
  }
}

/** What a place is drawn from: its ground, and what stands before the word in it. */
export function pictureOfPlace(place: Place, sign = false) {
  const [name, banner, small] = PLACES[place]
  const [x, y] = sign ? small : banner
  const [scene, behind, spare, down] = OF[name]
  const still = scene.layers.filter(layer => layer.move !== 'pass')
  return {
    look: { '--across': scene.w, '--down': scene.h, '--x': x, '--y': y, '--spare': spare, backgroundColor: scene.back } as CSSProperties,
    back: painted(still.slice(0, behind)),
    front: still.length > behind ? painted(still.slice(behind), down) : undefined,
  }
}
