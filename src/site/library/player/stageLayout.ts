import { STAGE_H, STAGE_W } from '../../pixelCards/stage'
import type { WorldView } from './worldArt'

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value))

export interface StageLayout extends WorldView {
  /** A phone, held either way: there is a finger and no pointer, and no room for arrows. */
  tight: boolean
  /** A phone on its side: the card stands beside the world, not under it. */
  short: boolean
  /** From one world to the next, and how far a world drops as it leaves. */
  apart: number
  sink: number
  /** The row of courses at the top: its middle, its height, one tile, the room from one to the next, and how far
   *  it runs to each side. */
  row: { y: number; height: number; tile: number; spacing: number; half: number }
  object: { width: number; height: number }
  /** A lesson's key, how far under the rim its middle is, and the room from one to the next. */
  key: number
  keyDepth: number
  spacing: number
}

/** Where everything stands for a screen of this size, in CSS pixels. */
export function layOutStage(width: number, height: number): StageLayout {
  const short = height < 480
  const small = width < 600
  const tight = small || short
  const tile = Math.round(short ? 52 : small ? between(76, height * 0.112, 100) : between(84, height * 0.108, 112))
  const y = short ? 38 : (small ? 60 : 66) + tile / 2
  const key = Math.round(short ? 44 : small ? between(54, height * 0.076, 68) : between(64, height * 0.084, 84))
  const keyDepth = Math.round(key * (short ? 0.74 : 0.92))
  // The card at the foot, and the ground it leaves to the keys.
  const foot = short ? 86 : small ? 172 : 140
  const rim = Math.round(height - foot - key * (short ? 1.3 : small ? 1.86 : 2.05))

  // The course's thing is drawn in whole or half squares, so it stays sharp. Its picture has air above it to spare.
  const free = rim - (y + tile / 2) + (short ? 24 : 4)
  const square = between(1.5, Math.floor(Math.min(free / STAGE_H, (width * 1.03) / STAGE_W) * 2) / 2, 6)
  return {
    tight,
    short,
    width,
    height,
    rim,
    radius: small ? width * 1.9 : Math.max(1150, width * 1.05),
    apart: Math.min(width, 1100),
    sink: height - rim + 150,
    row: { y, height: short ? 70 : y + tile / 2 + 14, tile, spacing: Math.round(tile * (tight ? 1.1 : 1.2)), half: short ? width / 2 - 200 : width / 2 + tile },
    object: { width: STAGE_W * square, height: STAGE_H * square },
    key,
    keyDepth,
    spacing: Math.round(key * (tight ? 1.5 : 1.7)),
  }
}
