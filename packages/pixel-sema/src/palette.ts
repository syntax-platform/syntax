/**
 * Color slots for pixel Sema. A frame stores one slot index per pixel, and a
 * theme palette turns slots into colors only when the frame is drawn, so the
 * frame logic stays theme free and the banner script can reuse it.
 *
 * The palette follows how pixel artists keep characters cute: a soft indigo
 * outline instead of black, a lighter outline on the lit side, lavender
 * shading on white, a two tone blush and a blue glow in the lower iris.
 */
export const C = {
  none: 0,
  outline: 1,
  outlineLit: 2,
  faceHi: 3,
  face: 4,
  faceShade: 5,
  faceDeep: 6,
  eye: 7,
  eyeLow: 8,
  shine: 9,
  blush: 10,
  blushSoft: 11,
  mouth: 12,
  tongue: 13,
  comma: 14,
  commaHi: 15,
  depthNear: 16,
  depthFar: 17,
  ink: 18,
  notif: 19,
  check: 20,
  gold: 21,
  pink: 22,
  shadow: 23,
  white: 24,
} as const

export type ColorSlot = (typeof C)[keyof typeof C]

export type PixelTheme = 'light' | 'dark'

/** Number of slots. Every palette has exactly this many entries. */
export const SLOT_COUNT = 25

/** Hex colors per slot, `#rrggbb` or `#rrggbbaa`. Slot 0 is always transparent. */
export const PALETTES: Record<PixelTheme, readonly string[]> = {
  light: [
    '#00000000', // none
    '#2b2e4f', // outline
    '#6a6f9e', // outlineLit
    '#ffffff', // faceHi
    '#f7f6fd', // face
    '#e4e2f5', // faceShade
    '#cbc8e8', // faceDeep
    '#24284a', // eye
    '#4f6df0', // eyeLow
    '#ffffff', // shine
    '#ff8fb1', // blush
    '#ffc6d6', // blushSoft
    '#2b2e4f', // mouth
    '#ff6f8e', // tongue
    '#1d2140', // comma
    '#3f4677', // commaHi
    '#456dff', // depthNear
    '#1fb15c', // depthFar
    '#2b2e4f', // ink
    '#2496e8', // notif
    '#1fb15c', // check
    '#ffc23d', // gold
    '#ff7fae', // pink
    '#2b2e4f22', // shadow
    '#ffffff', // white
  ],
  dark: [
    '#00000000',
    '#2b2e4f',
    '#8a90c4',
    '#ffffff',
    '#f7f6fd',
    '#e0def3',
    '#c3c0e4',
    '#24284a',
    '#5a78ff',
    '#ffffff',
    '#ff8fb1',
    '#ffc6d6',
    '#2b2e4f',
    '#ff6f8e',
    '#f4f5fc',
    '#ffffff',
    '#6f8cff',
    '#2fd273',
    '#e6e8f6',
    '#3aa6f5',
    '#2fd273',
    '#ffcb47',
    '#ff8fba',
    '#00000055',
    '#ffffff',
  ],
}

/** Parses `#rrggbb` or `#rrggbbaa` into [r, g, b, a] with 0..255 channels. */
export function parseHex(hex: string): [number, number, number, number] {
  const h = hex.startsWith('#') ? hex.slice(1) : hex
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255]
}
