// Trial. Where One at a Time's picked picture stands in a stage of a given size. The page uses it to
// fit itself, and the opening to fly the picture to that place before the page exists.

/** The ring's top and scale in a stage this tall: the stand and picture take what the words leave. */
export function stageFit(height: number, phone: boolean): { top: number; scale: number } {
  const [high, words] = phone ? [350, 90] : [500, 282]
  const room = height - words - 20
  const scale = Math.min(phone ? 1.12 : 1.16, room / high)
  return { top: 16 + room / 2 + 20 * scale, scale }
}

/**
 * The picked picture's box, in the same terms as the stage's box. Matches `.cj-turn .cj-art` in
 * trial.css: on a desk a 370 picture whose top is 206 above the ring, on a phone 284 and 167.
 */
export function stagePicture(stage: DOMRect, phone: boolean): DOMRect {
  const { top, scale } = stageFit(stage.height, phone)
  const [size, above] = phone ? [284, 167] : [370, 206]
  const x = stage.left + stage.width / 2
  const y = stage.top + top
  return new DOMRect(x - (size / 2) * scale, y - above * scale, size * scale, size * scale)
}
