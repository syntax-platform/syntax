// Syntax's own artwork for the Triangles intro's icons beat, adapted from Syntax's GitHub header banner
// (syntax-platform/.github assets/banners/c-sentence.json) in pure black and white, reading "SEE IT ; LEARN IT"
// with Sema as the semicolon. Drawn as crisp vector pixel rectangles so scaling 1x -> 2x -> 4x never blurs.

const CAPS: Record<string, readonly string[]> = {
  S: [
    '.kkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkk......',
    'kkk......',
    'kkkkkkkk.',
    'kkkkkkkkk',
    '.kkkkkkkk',
    '......kkk',
    '......kkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkk.',
  ],
  E: [
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkk......',
    'kkk......',
    'kkkkkkk..',
    'kkkkkkk..',
    'kkkkkkk..',
    'kkk......',
    'kkk......',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
  ],
  I: [
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
  ],
  T: [
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
    '...kkk...',
  ],
  L: [
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkk......',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
  ],
  A: [
    '..kkkkk..',
    '.kkkkkkk.',
    'kkkkkkkkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkk...kkk',
  ],
  R: [
    'kkkkkkkk.',
    'kkkkkkkkk',
    'kkkkkkkkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkkkkkkkk',
    'kkkkkkkk.',
    'kkkkkkk..',
    'kkk.kkk..',
    'kkk..kkk.',
    'kkk..kkk.',
    'kkk...kkk',
    'kkk...kkk',
  ],
  N: [
    'kkk...kkk',
    'kkkk..kkk',
    'kkkk..kkk',
    'kkkkk.kkk',
    'kkkkk.kkk',
    'kkkkkkkkk',
    'kkk.kkkkk',
    'kkk.kkkkk',
    'kkk..kkkk',
    'kkk..kkkk',
    'kkk...kkk',
    'kkk...kkk',
    'kkk...kkk',
  ],
}

const SEMA_HEAD: readonly string[] = [
  '....vvvvvv....',
  '..vvvvvvvvvv..',
  '.vvllvvvvvvvv.',
  '.vlvvvvvvvvvv.',
  'vvvvvvvvvvvvvv',
  'vvveevvvveevvv',
  'vvveevvvveevvv',
  'vvveevvvveevvd',
  'vppvvmvvmvppvd',
  '.vvvvvmmvvvdd.',
  '.vvvvvvvvvddd.',
  '..vvvvvvdddd..',
  '....dddddd....',
]

const SEMA_TAIL: readonly string[] = [
  '..vvvvv..',
  '.vvvvvvd.',
  '.vvvvvvd.',
  '.vvvvvvd.',
  '..vvvvvd.',
  '....vvvd.',
  '....vvd..',
  '...vvd...',
  '..vv.....',
]

/** Pure monochrome palette for the black-and-white intro. */
const MONO_PALETTE: Record<string, string> = {
  k: '#ffffff',
  v: '#ffffff',
  l: '#ffffff',
  d: '#b0b0b0',
  e: '#000000',
  m: '#000000',
  p: '#d4d4d4',
}

interface PixelRun {
  x: number
  y: number
  w: number
  color: string
}

interface BannerPiece {
  /** Width in grid cells. */
  width: number
  /** Horizontal pixel runs centred vertically around y = 0. */
  runs: PixelRun[]
}

function collectSprite(rows: readonly string[], offsetX: number, offsetY: number, out: PixelRun[]): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y]
    let x = 0
    while (x < row.length) {
      const ch = row[x]
      const color = MONO_PALETTE[ch]
      if (!color) {
        x++
        continue
      }
      let end = x + 1
      while (end < row.length && row[end] === ch) end++
      out.push({ x: offsetX + x, y: offsetY + y, w: end - x, color })
      x = end
    }
  }
}

function buildWordsPiece(words: readonly string[]): BannerPiece {
  const runs: PixelRun[] = []
  let cursor = 0
  const glyphWidth = 9
  const letterGap = 2
  const wordGap = 7
  const offsetY = -6.5
  words.forEach((word, wi) => {
    if (wi > 0) cursor += wordGap
    for (let i = 0; i < word.length; i++) {
      const glyph = CAPS[word[i]]
      if (glyph) collectSprite(glyph, cursor, offsetY, runs)
      cursor += glyphWidth + (i < word.length - 1 ? letterGap : 0)
    }
  })
  return { width: cursor, runs }
}

function buildSemaPiece(): BannerPiece {
  const runs: PixelRun[] = []
  // Head is 14x13 at y = -12..0, tail is 9x9 at x = 3, y = 3..11 (matching c-sentence.json's y=-6 / y=9).
  collectSprite(SEMA_HEAD, 0, -12, runs)
  collectSprite(SEMA_TAIL, 3, 3, runs)
  return { width: 14, runs }
}

const PIECES: readonly BannerPiece[] = [
  buildWordsPiece(['SEE', 'IT']),
  buildSemaPiece(),
  buildWordsPiece(['LEARN', 'IT']),
]

/** One grid cell in osu!'s 1024x768 layout units (Sema stands 24 units tall, matching osu!'s 30-unit icon row). */
const CELL = 1

const PIECES_WIDTH = PIECES.reduce((sum, piece) => sum + piece.width * CELL, 0)

/**
 * Draws "SEE IT ; LEARN IT" centred at the canvas origin, with `spacing` layout units between the three pieces,
 * scaled by `scale` and clamped softly on narrow portrait screens so the 4x beat never clips off-screen.
 */
export function drawSyntaxBannerBeat(
  ctx: CanvasRenderingContext2D,
  scale: number,
  spacing: number,
  alpha: number,
  maxWidth: number,
): void {
  const flowWidth = PIECES_WIDTH + (PIECES.length - 1) * spacing
  const fit = flowWidth * scale > maxWidth ? maxWidth / (flowWidth * scale) : 1
  const finalScale = scale * fit

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.scale(finalScale, finalScale)

  let x = -flowWidth / 2
  for (const piece of PIECES) {
    for (const run of piece.runs) {
      ctx.fillStyle = run.color
      // Slight 0.04 cell overlap prevents hairline seams at fractional scales.
      ctx.fillRect(x + run.x * CELL, run.y * CELL, run.w * CELL + 0.04, CELL + 0.04)
    }
    x += piece.width * CELL + spacing
  }

  ctx.restore()
}
