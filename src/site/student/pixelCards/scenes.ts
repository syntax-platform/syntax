import { mixRgb, type PixelPalette, type RGB, type SyntaxHue } from './palette'
import { bayer, clamp, PixelStage } from './stage'

export type SceneId =
  | 'unit-circle'
  | 'lines-and-slope'
  | 'perpendicular-lines'
  | 'orbits-and-gravity'
  | 'patterns-in-sound'
  | 'boolean-circuits'
  | 'springs-and-pendulums'
  | 'counting-arrangements'
  | 'modular-clocks'
  | 'sorting-and-order'
  | 'charts-that-tell-truth'
  | 'light-and-prisms'
  | 'parabolas-and-curves'

export type CardEdition = 'holo' | 'cosmos' | 'gold'

export interface CardSkill {
  pips: 1 | 2
  name: string
  detail: string
  stat: string
}

export interface SceneMeta {
  id: SceneId
  title: string
  subject: 'Math' | 'Physics' | 'Computing' | 'Data'
  classTag: string
  school: string
  cardNo: string
  specimenTag: string
  blurb: string
  defaultHue: SyntaxHue
  unlocked: boolean
  edition: CardEdition
  masteryScore: string
  earnedDate: string
  facts?: readonly string[]
  skills: readonly [CardSkill, CardSkill]
}

export const ALL_SCENES: readonly SceneMeta[] = [
  {
    id: 'unit-circle',
    title: 'The Unit Circle',
    subject: 'Math',
    classTag: 'Math',
    school: 'The Study Academy',
    cardNo: '00',
    specimenTag: 'MATH  ·  TRIGONOMETRY',
    defaultHue: 'blue',
    blurb: 'Unit circle rim with teal cosine leg, orange sine leg, and glowing angle handle.',
    unlocked: true,
    edition: 'holo',
    masteryScore: '100',
    earnedDate: 'Earned Dec 2026',
    facts: [
      'Sine is the height of the point on the circle.',
      'At 30° and 150°, sine is exactly 1/2.',
      'Every point on the circle satisfies sin²θ + cos²θ = 1.',
    ],
    skills: [
      { pips: 1, name: 'Exact Angles', detail: 'Read sine and cosine directly at 30°, 45°, and 60°.', stat: '1/2' },
      { pips: 2, name: 'Twin Heights', detail: 'Spot both angles that share the same sine.', stat: '150°' },
    ],
  },
  {
    id: 'lines-and-slope',
    title: 'Lines and Slope',
    subject: 'Math',
    classTag: 'Math 9',
    school: 'The Study Academy',
    cardNo: '01',
    specimenTag: 'NO. 001  ·  MATH  ·  MATH 9',
    defaultHue: 'blue',
    blurb: 'Laser-straight 3:2 beveled rail, hatched rise-run shadow, gliding luminous bead.',
    unlocked: true,
    edition: 'holo',
    masteryScore: '94',
    earnedDate: 'Earned Nov 2026',
    skills: [
      { pips: 1, name: 'Rise Over Run', detail: 'Measure exact steepness between any two points.', stat: '3/2' },
      { pips: 2, name: 'Intercept Lock', detail: 'Place a straight line from one clear anchor.', stat: 'y=mx' },
    ],
  },
  {
    id: 'perpendicular-lines',
    title: 'Perpendicular Lines',
    subject: 'Math',
    classTag: 'Math 9',
    school: 'The Study Academy',
    cardNo: '02',
    specimenTag: 'NO. 002  ·  MATH  ·  MATH 9',
    defaultHue: 'sky',
    blurb: 'Exact orthogonal -1/2 and +2/1 3D beams meeting at a pulsing golden 90-degree lock.',
    unlocked: true,
    edition: 'cosmos',
    masteryScore: '98',
    earnedDate: 'Earned Dec 2026',
    skills: [
      { pips: 1, name: 'Opposite Reciprocal', detail: 'Flip the sign and ratio for a square corner.', stat: '-1/m' },
      { pips: 2, name: 'Right-Angle Lock', detail: 'Cross two tilted lines at an exact 90 degrees.', stat: '90°' },
    ],
  },
  {
    id: 'orbits-and-gravity',
    title: 'Orbits and Gravity',
    subject: 'Physics',
    classTag: 'Science 9',
    school: 'The Study Academy',
    cardNo: '03',
    specimenTag: 'NO. 003  ·  PHYSICS  ·  SCIENCE 9',
    defaultHue: 'teal',
    blurb: 'Tilted 3D planetary rings, rotating banded sphere, and an orbiting moon with true depth.',
    unlocked: true,
    edition: 'gold',
    masteryScore: '100',
    earnedDate: 'Mastered Dec 2026',
    skills: [
      { pips: 1, name: 'Orbital Pull', detail: 'Balance sideways speed against inward gravity.', stat: 'v²/r' },
      { pips: 2, name: 'Kepler Sweep', detail: 'Predict faster passes near the bright centre.', stat: '100' },
    ],
  },
  {
    id: 'patterns-in-sound',
    title: 'Patterns in Sound',
    subject: 'Physics',
    classTag: 'Science 9',
    school: 'The Study Academy',
    cardNo: '04',
    specimenTag: 'NO. 004  ·  PHYSICS  ·  SCIENCE 9',
    defaultHue: 'orange',
    blurb: '3D beveled acoustic speaker cabinet pumping concentric luminous wave arcs.',
    unlocked: false,
    edition: 'holo',
    masteryScore: '90',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Pitch Pulse', detail: 'Tighten or widen waves to shift every note.', stat: 'Hz' },
      { pips: 2, name: 'Harmonic Echo', detail: 'Layer matching waves to amplify clear tones.', stat: '2×' },
    ],
  },
  {
    id: 'boolean-circuits',
    title: 'Circuits That Decide',
    subject: 'Computing',
    classTag: 'Computing 10',
    school: 'The Study Academy',
    cardNo: '05',
    specimenTag: 'NO. 005  ·  COMPUTING  ·  COMP 10',
    defaultHue: 'indigo',
    blurb: 'Raised circuit board, copper traces, racing electric pulses lighting a 3D bulb.',
    unlocked: true,
    edition: 'holo',
    masteryScore: '96',
    earnedDate: 'Earned Dec 2026',
    skills: [
      { pips: 1, name: 'Gate Wire', detail: 'Route clean on-off signals through logic gates.', stat: '1/0' },
      { pips: 2, name: 'Truth Cascade', detail: 'Chain switches so the bulb lights on cue.', stat: '60' },
    ],
  },
  {
    id: 'springs-and-pendulums',
    title: 'Springs and Pendulums',
    subject: 'Physics',
    classTag: 'Physics 11',
    school: 'The Study Academy',
    cardNo: '06',
    specimenTag: 'NO. 006  ·  PHYSICS  ·  PHYSICS 11',
    defaultHue: 'emerald',
    blurb: '3D metallic crossbar, oscillating coil spring, swinging glossy sphere with cast shadow.',
    unlocked: true,
    edition: 'cosmos',
    masteryScore: '97',
    earnedDate: 'Earned Nov 2026',
    skills: [
      { pips: 1, name: 'Restoring Pull', detail: 'Stretch twice as far for twice the snap back.', stat: '-kx' },
      { pips: 2, name: 'Steady Beat', detail: 'Tune swing timing using cord length alone.', stat: '2π' },
    ],
  },
  {
    id: 'counting-arrangements',
    title: 'Counting Arrangements',
    subject: 'Math',
    classTag: 'Math 9',
    school: 'The Study Academy',
    cardNo: '07',
    specimenTag: 'NO. 007  ·  MATH  ·  MATH 9',
    defaultHue: 'violet',
    blurb: 'Levitating 3D beveled ivory and coral dice over soft cast shadows with stacked gold coins.',
    unlocked: false,
    edition: 'holo',
    masteryScore: '92',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Choice Tree', detail: 'Multiply independent picks without double-counting.', stat: 'n!' },
      { pips: 2, name: 'Fair Odds', detail: 'Spot which dice totals appear most often.', stat: '36' },
    ],
  },
  {
    id: 'modular-clocks',
    title: 'Clocks and Leftovers',
    subject: 'Math',
    classTag: 'Computing 10',
    school: 'The Study Academy',
    cardNo: '08',
    specimenTag: 'NO. 008  ·  MATH  ·  COMP 10',
    defaultHue: 'rose',
    blurb: '3D desk clock with twin golden bells, recessed shaded dial, and glowing modular ticks.',
    unlocked: false,
    edition: 'cosmos',
    masteryScore: '95',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Clock Wrap', detail: 'Jump hours ahead and land on the remainder.', stat: 'mod' },
      { pips: 2, name: 'Cycle Sync', detail: 'Find when spinning dials strike twelve together.', stat: '12' },
    ],
  },
  {
    id: 'sorting-and-order',
    title: 'Sorting and Order',
    subject: 'Computing',
    classTag: 'Computing 10',
    school: 'The Study Academy',
    cardNo: '09',
    specimenTag: 'NO. 009  ·  COMPUTING  ·  COMP 10',
    defaultHue: 'plum',
    blurb: '3D extruded columns on a lit pedestal swapping beneath a luminous golden comparison arc.',
    unlocked: false,
    edition: 'holo',
    masteryScore: '93',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Pair Swap', detail: 'Compare neighbours and slide order into place.', stat: 'O(n)' },
      { pips: 2, name: 'Split Merge', detail: 'Halve the stack to sort large lists fast.', stat: 'log' },
    ],
  },
  {
    id: 'charts-that-tell-truth',
    title: 'Charts That Fool You',
    subject: 'Data',
    classTag: 'Physics 11',
    school: 'The Study Academy',
    cardNo: '10',
    specimenTag: 'NO. 010  ·  DATA  ·  PHYSICS 11',
    defaultHue: 'green',
    blurb: '3D cylindrical pie disc standing on a lit floor with a breathing highlighted wedge.',
    unlocked: true,
    edition: 'gold',
    masteryScore: '100',
    earnedDate: 'Mastered Nov 2026',
    skills: [
      { pips: 1, name: 'Zero Baseline', detail: 'Catch cropped axes that exaggerate small gaps.', stat: '0%' },
      { pips: 2, name: 'True Wedge', detail: 'Check real area before trusting a flashy chart.', stat: '100' },
    ],
  },
  {
    id: 'light-and-prisms',
    title: 'Light and Prisms',
    subject: 'Physics',
    classTag: 'Science 9',
    school: 'The Study Academy',
    cardNo: '11',
    specimenTag: 'NO. 011  ·  PHYSICS  ·  SCIENCE 9',
    defaultHue: 'coral',
    blurb: 'Faceted crystal 3D prism refracting a white beam into five shimmering spectral rays.',
    unlocked: false,
    edition: 'cosmos',
    masteryScore: '96',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Glass Bend', detail: 'Slow a beam in crystal to steer its angle.', stat: 'n₁' },
      { pips: 2, name: 'Full Spectrum', detail: 'Split white light cleanly from red to violet.', stat: '7×' },
    ],
  },
  {
    id: 'parabolas-and-curves',
    title: 'Parabolas and Curves',
    subject: 'Math',
    classTag: 'Math 9',
    school: 'The Study Academy',
    cardNo: '12',
    specimenTag: 'NO. 012  ·  MATH  ·  MATH 9',
    defaultHue: 'amber',
    blurb: 'Sub-pixel smooth 3D parabolic rail with golden vertex jewel and symmetric reflection beads.',
    unlocked: false,
    edition: 'gold',
    masteryScore: '99',
    earnedDate: 'Complete to Unlock',
    skills: [
      { pips: 1, name: 'Vertex Shift', detail: 'Move the entire arch from one anchor point.', stat: '(h,k)' },
      { pips: 2, name: 'Mirror Beads', detail: 'Pair twin points evenly across the centre line.', stat: 'x²' },
    ],
  },
] as const

/**
 * Renders any of the 12 handcrafted 3D-shaded pixel scenes onto a PixelStage (96x72).
 */
export function renderPixelScene(
  stage: PixelStage,
  scene: SceneId,
  pal: PixelPalette,
  t: number,
  opts?: { finished?: boolean; pointerX?: number | null },
): void {
  stage.clear()
  // In full-bleed 96x134 portrait mode, place the hero 3D diorama cleanly in the upper-middle
  // focal zone (so both full cards AND French-fries pocket tops frame the subject perfectly!).
  stage.oy = stage.h > 90 ? 14 : 0

  switch (scene) {
    case 'unit-circle':
      drawUnitCircle(stage, pal, t)
      break
    case 'lines-and-slope':
      drawLinesAndSlope(stage, pal, t)
      break
    case 'perpendicular-lines':
      drawPerpendicularLines(stage, pal, t)
      break
    case 'orbits-and-gravity':
      drawOrbitsAndGravity(stage, pal, t)
      break
    case 'patterns-in-sound':
      drawPatternsInSound(stage, pal, t)
      break
    case 'boolean-circuits':
      drawBooleanCircuits(stage, pal, t)
      break
    case 'springs-and-pendulums':
      drawSpringsAndPendulums(stage, pal, t)
      break
    case 'counting-arrangements':
      drawCountingArrangements(stage, pal, t)
      break
    case 'modular-clocks':
      drawModularClocks(stage, pal, t)
      break
    case 'sorting-and-order':
      drawSortingAndOrder(stage, pal, t)
      break
    case 'charts-that-tell-truth':
      drawChartsThatTellTruth(stage, pal, t)
      break
    case 'light-and-prisms':
      drawLightAndPrisms(stage, pal, t)
      break
    case 'parabolas-and-curves':
      drawParabolasAndCurves(stage, pal, t)
      break
  }

  stage.applySelOut(pal)
  stage.oy = 0

  if (opts?.finished) {
    stage.applyFoilEffect(t, opts.pointerX ?? null)
  }
}

/* ==========================================================================
   ICONIC 3D-SHADED PIXEL-ART COLLECTOR CARD BACK (96x134 Full-Bleed!)
   Deep royal obsidian-sapphire (or velvet gold) enamel, sculpted 3D beveled
   metallic frame with golden corner clasps, rotating celestial astrolabe,
   crossed Z-buffered 3D golden rings, and a levitating faceted Syntax Crystal!
   ========================================================================== */
export function renderCardBackScene(
  s: PixelStage,
  pal: PixelPalette,
  t: number,
  edition: CardEdition = 'holo',
  pointerX: number | null = null,
): void {
  s.clear()
  s.oy = 0

  const cx = 48
  const cy = 67
  const isGold = edition === 'gold'

  // 1. Deep nocturnal celestial backdrop tracking live pointer light
  const bgLit: RGB = isGold ? [56, 42, 16] : [26, 38, 84]
  const bgMid: RGB = isGold ? [34, 25, 10] : [16, 23, 54]
  const bgDeep: RGB = isGold ? [18, 13, 6] : [9, 12, 30]
  const lx = cx + s.keyLight[0] * 22
  const ly = cy + s.keyLight[1] * 24

  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const dist = clamp(Math.hypot((x - lx) / 56, (y - ly) / 72))
      const b = bayer(x, y)
      let c: RGB
      if (dist < 0.35) c = bgLit
      else if (dist < 0.56) c = (dist - 0.35) / 0.21 > b ? bgMid : bgLit
      else if (dist < 0.8) c = bgMid
      else c = (dist - 0.8) / 0.2 > b ? bgDeep : bgMid
      s.setBgPixel(x, y, c)
    }
  }

  // 2. Subtle rotating radial energy rays + starry celestial field
  for (let y = 8; y < s.h - 8; y++) {
    for (let x = 8; x < s.w - 8; x++) {
      const dx = x - cx
      const dy = y - cy
      const r = Math.hypot(dx, dy)
      if (r < 12 || r > 52) continue
      const ang = Math.atan2(dy, dx) + t * 0.14
      const ray = Math.sin(ang * 12)
      if (ray > 0.72 && bayer(x, y) < 0.45) {
        const fade = clamp(1 - Math.abs(r - 30) / 24)
        s.blendBgPixel(x, y, isGold ? pal.gold[3] : [126, 198, 255], fade * 0.22, true)
      }
    }
  }

  // Concentric etched astrolabe rings (34px & 42px)
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2 + t * 0.18
    const r1 = 31
    s.blendBgPixel(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, pal.gold[3], k % 2 === 0 ? 0.52 : 0.18, true)
    if (k % 4 === 0) {
      const r2 = 38
      s.blendBgPixel(cx + Math.cos(-a) * r2, cy + Math.sin(-a) * r2, isGold ? pal.gold[4] : [164, 228, 255], 0.45, true)
    }
  }

  // 3. Sculpted 3D Beveled Metallic Collector Frame (outer + inner hairline)
  const frameRamp = pal.gold
  const drawFrameEdge = (x0: number, y0: number, x1: number, y1: number, rad: number, z: number) => {
    s.drawTubeLine(x0, y0, x1, y1, rad, frameRamp, z, { glossy: true, specColor: [255, 255, 255] })
  }
  drawFrameEdge(7, 7, 88, 7, 1.45, 10)
  drawFrameEdge(88, 7, 88, 126, 1.45, 10)
  drawFrameEdge(88, 126, 7, 126, 1.45, 10)
  drawFrameEdge(7, 126, 7, 7, 1.45, 10)

  // Inner chamfered filigree lines
  for (let x = 13; x <= 82; x++) {
    s.blendBgPixel(x, 12, pal.gold[3], 0.42, true)
    s.blendBgPixel(x, 121, pal.gold[3], 0.42, true)
  }
  for (let y = 13; y <= 120; y++) {
    s.blendBgPixel(12, y, pal.gold[3], 0.42, true)
    s.blendBgPixel(83, y, pal.gold[3], 0.42, true)
  }

  // 4 Ornate 3D Golden Corner Clasps
  const corners: [number, number][] = [
    [10, 10],
    [85, 10],
    [10, 123],
    [85, 123],
  ]
  for (const [kx, ky] of corners) {
    s.drawSphere3D(kx, ky, 14, 3.4, pal.gold, { glossy: true, specColor: [255, 255, 255] })
  }

  // Twin vertical axis crest jewels (top & bottom symmetry)
  s.drawGlow(cx, 23, 8, pal.gold[3], 0.45)
  s.drawGlow(cx, 111, 8, pal.gold[3], 0.45)
  s.drawSphere3D(cx, 23, 15, 3.2, isGold ? pal.ivory : pal.gold, { glossy: true })
  s.drawSphere3D(cx, 111, 15, 3.2, isGold ? pal.ivory : pal.gold, { glossy: true })
  s.drawTubeLine(cx, 27, cx, 35, 1.0, pal.gold, 12)
  s.drawTubeLine(cx, 99, cx, 107, 1.0, pal.gold, 12)

  // 4. Crossed 3D Z-Buffered Golden Orbital Rings wrapping the Syntax Crystal Core!
  const cz = 22
  s.drawGlow(cx, cy, 26, isGold ? pal.gold[3] : [92, 198, 255], 0.46)
  s.drawRing3D(cx, cy, cz, 19, 25.5, 0.36, -0.45 + Math.sin(t * 0.5) * 0.08, pal.gold, 2)
  s.drawRing3D(cx, cy, cz, 19, 25.5, 0.36, 0.45 - Math.sin(t * 0.5) * 0.08, isGold ? pal.ivory : pal.gold, 3)

  // 5. Central 3D Faceted Syntax Octahedron Crystal Core (breathing gently!)
  const bob = Math.sin(t * 1.6) * 1.4
  const cyCore = cy + bob
  const rx = 12.5
  const ry = 17.5
  const coreRamp: readonly RGB[] = isGold
    ? pal.gold
    : [
        [24, 58, 138],
        [44, 110, 214],
        [86, 174, 250],
        [164, 224, 255],
        [236, 250, 255],
      ]

  for (let y = Math.floor(cyCore - ry); y <= Math.ceil(cyCore + ry); y++) {
    const dy = (y - cyCore) / ry
    const span = (1 - Math.abs(dy)) * rx
    if (span <= 0) continue
    for (let x = Math.floor(cx - span); x <= Math.ceil(cx + span); x++) {
      const dx = (x - cx) / rx
      // 4 crisp beveled crystal facets meeting at the central ridge
      const nx = dx < 0 ? -0.58 : 0.58
      const ny = dy < 0 ? -0.46 : 0.46
      const nz = 0.68
      const depthH = (1 - Math.abs(dx) - Math.abs(dy)) * 12
      const isRidge = Math.abs(x - cx) < 0.7 || Math.abs(y - cyCore) < 0.7
      const { color, level } = s.shadeRamp(x, y, [nx, ny, nz], coreRamp, {
        ao: dy > 0 ? 0.14 : 0,
        glossy: true,
        specColor: [255, 255, 255],
        dither: 0.14,
      })
      const c = isRidge ? mixRgb(color, [255, 255, 255], 0.45) : color
      s.plot3D(x, y, cz + 4 + depthH, c, isRidge ? 7 : level, 1)
    }
  }

  // Sparkling starlight accents around the core
  if (Math.sin(t * 2.4) > 0.1) {
    s.drawSparkle(cx - 10, cyCore - 14, 2, [255, 255, 255], pal.gold[3])
  }
  if (Math.sin(t * 2.4 + 2.1) > 0.1) {
    s.drawSparkle(cx + 12, cyCore + 12, 2, [255, 255, 255], [164, 234, 255])
  }

  s.applySelOut(pal)
  s.applyFoilEffect(t, pointerX)
}

/* ==========================================================================
   0. THE UNIT CIRCLE
   Sculptural 3D tabletop brass-and-porcelain unit-circle instrument standing
   on a lit studio floor with cast shadow, recessed porcelain dial, etched axes,
   vivid teal cosine beam, glowing orange sine pillar, and LessonGraph handle bead!
   ========================================================================== */
function drawUnitCircle(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 59)

  const cx = 48
  const cy = 33
  const outerR = 23.2
  const innerR = 18.6
  const trackR = 15.8

  const cosRamp: readonly RGB[] = [
    [14, 78, 70],
    [24, 120, 108],
    [39, 155, 141],
    [97, 196, 184],
    [194, 244, 238],
  ]
  const sinRamp: readonly RGB[] = [
    [148, 56, 6],
    [198, 86, 12],
    [235, 122, 20],
    [255, 174, 84],
    [255, 234, 198],
  ]
  const navyRamp: readonly RGB[] = [
    [18, 28, 54],
    [34, 52, 92],
    [54, 84, 142],
    [98, 138, 204],
    [178, 206, 246],
  ]
  const brassRamp: readonly RGB[] = [
    [104, 58, 12],
    [168, 102, 20],
    [226, 160, 42],
    [252, 212, 98],
    [255, 246, 204],
  ]

  // Grounded studio cast shadow beneath the brass instrument & pedestal
  s.drawCastShadow(cx + 1.5, 61.5, 25, 5.2, pal, 0.84)

  // Sculpted 3D tabletop pedestal stand cradling the instrument
  s.drawBevelBox3D(29, 53, 38, 6, 3, -3, 8, brassRamp, { radius: 2, rimColor: [255, 250, 224] })
  s.drawSphere3D(cx - 13, 53, 9, 2.8, brassRamp, { glossy: true })
  s.drawSphere3D(cx + 13, 53, 9, 2.8, brassRamp, { glossy: true })

  // Thick 3D extruded cylindrical brass bezel (6 depth slices like Modular Clocks!)
  for (let d = 5; d >= 0; d--) {
    const ex = cx + d * 0.55
    const ey = cy - d * 0.32
    const zSlice = 14 - d * 0.65
    for (let y = Math.floor(ey - outerR - 1); y <= Math.ceil(ey + outerR + 1); y++) {
      for (let x = Math.floor(ex - outerR - 1); x <= Math.ceil(ex + outerR + 1); x++) {
        const dx = x - ex
        const dy = y - ey
        const dist = Math.hypot(dx, dy)
        if (dist > outerR) continue
        if (d === 0 && dist < innerR) continue
        const rimT = clamp((dist - innerR) / Math.max(0.1, outerR - innerR))
        const nx = d === 0 ? (dx / outerR) * 0.74 : 0.78
        const ny = d === 0 ? (dy / outerR) * 0.74 : -0.34
        const nz = d === 0 ? Math.sqrt(Math.max(0.18, 1 - rimT * rimT * 0.6)) : 0.46
        const { color, level } = s.shadeRamp(x, y, [nx, ny, nz], brassRamp, {
          ao: d === 0 ? 0.04 : 0.3,
          glossy: d === 0,
          specColor: [255, 255, 245],
          rimColor: [255, 244, 198],
          dither: 0.18,
        })
        s.plot3D(x, y, zSlice + (d === 0 ? nz * 1.4 : 0), color, level, 1)
      }
    }
  }

  // Smoothly breathe around 30 deg (30..52 deg) so both sine and cosine legs read unmistakably
  const deg = 30 + 22 * (0.5 - 0.5 * Math.cos(t * 0.85))
  const rad = (deg * Math.PI) / 180
  const px = cx + trackR * Math.cos(rad)
  const py = cy - trackR * Math.sin(rad)

  // Recessed porcelain-ivory dial face with top-left inner bezel cast shadow + subtle drafting grid
  for (let y = Math.floor(cy - innerR); y <= Math.ceil(cy + innerR); y++) {
    for (let x = Math.floor(cx - innerR); x <= Math.ceil(cx + innerR); x++) {
      const dx = x - cx
      const dy = y - cy
      const dist = Math.hypot(dx, dy)
      if (dist > innerR) continue
      const recessShadow = dist > innerR - 2.8 && dx * -0.5 + dy * -0.85 > 1.2 ? 0.44 : 0
      const nx = (dx / innerR) * 0.14
      const ny = (dy / innerR) * 0.14
      const { color, level } = s.shadeRamp(x, y, [nx, ny, 0.98], pal.ivory, {
        ao: recessShadow,
        glossy: false,
        dither: 0.14,
      })

      // Subtle drafting grid + axes etched into the porcelain face
      let faceColor: RGB = color
      const onGrid = (Math.abs(dx) % 8 === 0 || Math.abs(dy) % 8 === 0) && dist < innerR - 1.5
      if (onGrid) {
        faceColor = mixRgb(faceColor, pal.ramp[3], 0.14)
      }
      if ((Math.abs(dy) < 0.6 || Math.abs(dx) < 0.6) && dist < innerR - 1.2) {
        faceColor = mixRgb(faceColor, navyRamp[1]!, 0.58)
      }
      // Subtle translucent angle sector tint near center
      if (dist <= 7.5 && dx >= 0 && dy <= 0) {
        const a = Math.atan2(-dy, dx)
        if (a >= 0 && a <= rad) {
          faceColor = mixRgb(faceColor, pal.ramp[3], 0.36)
        }
      }
      // Soft tinted right-triangle fill inside the unit circle
      if (x >= cx && x <= Math.round(px) && y <= cy) {
        const u = Math.abs(px - cx) < 0.01 ? 0 : (x - cx) / (px - cx)
        const topY = cy - u * (cy - py)
        if (y >= topY && y <= cy) {
          faceColor = mixRgb(faceColor, sinRamp[3]!, 0.16)
        }
      }
      // Thin crisp dark circle track at trackR
      if (Math.abs(dist - trackR) < 0.58) {
        faceColor = mixRgb(faceColor, navyRamp[1]!, 0.72)
      }

      s.plot3D(x, y, 16.5, faceColor, level, 2)
    }
  }

  // 12 crisp 30-degree dial markers around the porcelain rim (30° and 150° highlighted in gold)
  for (let d = 0; d < 360; d += 30) {
    const a = (d * Math.PI) / 180
    const mx = cx + Math.cos(a) * trackR
    const my = cy - Math.sin(a) * trackR
    const isHighlight = d === 30 || d === 150
    if (isHighlight) {
      s.drawSphere3D(mx, my, 18.2, 1.4, brassRamp, { glossy: true })
    } else if (d % 90 === 0) {
      s.drawSphere3D(mx, my, 18, 1.15, navyRamp, { glossy: false })
    } else {
      s.plot3D(Math.round(mx), Math.round(my), 17.6, navyRamp[2]!, 3, 2)
    }
  }

  // Horizontal dotted projection from point to y-axis (teaching sine = vertical height)
  for (let x = Math.round(cx); x <= Math.round(px); x += 2) {
    s.plot3D(x, Math.round(py), 18.2, sinRamp[2]!, 4, 2)
  }
  s.drawSphere3D(cx, py, 19.2, 1.5, sinRamp, { glossy: true })

  // Bold 3D teal cosine beam along x-axis
  s.drawTubeLine(cx, cy, px, cy, 1.65, cosRamp, 19.5, { glossy: true })

  // Bold 3D vivid-orange sine vertical height pillar
  s.drawTubeLine(px, cy, px, py, 1.85, sinRamp, 20.5, { glossy: true })

  // Right-angle corner accent at (px, cy)
  s.plot3D(Math.round(px - 2), Math.round(cy - 2), 21, brassRamp[2]!, 5, 2)
  s.plot3D(Math.round(px - 2), Math.round(cy - 1), 21, brassRamp[2]!, 5, 2)
  s.plot3D(Math.round(px - 1), Math.round(cy - 2), 21, brassRamp[2]!, 5, 2)

  // Deep-navy 3D radius arm from center hub to the orbiting handle
  s.drawTubeLine(cx, cy, px, py, 1.35, navyRamp, 22, { glossy: true })

  // Gleaming golden center pivot hub
  s.drawSphere3D(cx, cy, 24, 2.5, brassRamp, { glossy: true, specColor: [255, 255, 255] })

  // Chunky LessonGraph-inspired 3D handle bead on the rim (porcelain membrane + cobalt nucleus!)
  s.drawGlow(px, py, 9, pal.ramp[5], 0.45)
  s.drawSphere3D(px, py, 25, 4.1, pal.ivory, { glossy: true, specColor: [255, 255, 255] })
  s.drawSphere3D(px, py, 27.5, 2.2, pal.ramp, { glossy: true, specColor: [255, 255, 255] })
}

/* ==========================================================================
   1. LINES AND SLOPE
   Laser-straight 3:2 beveled enamel rail, translucent rise/run triangle,
   cast shadows, 3D jewel endpoints, and gliding glowing bead!
   ========================================================================== */
function drawLinesAndSlope(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 72, { grid: true })

  // Exact harmonic 3:2 slope: (18, 56) -> (78, 16) (dx = 60, dy = -40)
  const ax = 30
  const ay = 48
  const bx = 66
  const by = 24

  // Hatched rise/run right-triangle fill (subtle translucent lit tint)
  for (let x = ax; x <= bx; x++) {
    const topY = ay + ((x - ax) / (bx - ax)) * (by - ay)
    for (let y = Math.ceil(topY); y <= ay; y++) {
      if ((x + y) % 2 === 0) {
        s.blendBgPixel(x, y, pal.ramp[6], 0.28)
      } else {
        s.blendBgPixel(x, y, pal.ramp[4], 0.14)
      }
    }
  }

  // Crisp dashed rise & run legs (horizontal & vertical = 100% straight!)
  for (let x = ax; x <= bx; x++) {
    if (((x - ax) >> 1) % 2 === 0) {
      s.plot3D(x, ay, 4, pal.ivory[3], 5, 2)
    }
  }
  for (let y = by; y <= ay; y++) {
    if (((y - by) >> 1) % 2 === 0) {
      s.plot3D(bx, y, 4, pal.ivory[3], 5, 2)
    }
  }

  // Subtle right-angle square inside rise/run corner
  for (let i = 0; i <= 5; i++) {
    s.plot3D(bx - 5 + i, ay - 5, 4.5, pal.gold[3], 6, 2)
    s.plot3D(bx - 5, ay - 5 + i, 4.5, pal.gold[3], 6, 2)
  }

  // Laser-straight 3D beveled main line rod with soft cast shadow
  s.drawTubeLine(15, 58, 81, 14, 2.35, pal.ivory, 10, {
    glossy: true,
    shadowPal: pal,
    shadowOffset: [2, 5],
  })

  // Anchor 3D jewel spheres at the rise/run vertices
  s.drawSphere3D(ax, ay, 14, 4.2, pal.ramp, { glossy: true, rimColor: pal.rim })
  s.drawSphere3D(bx, by, 14, 4.2, pal.ramp, { glossy: true, rimColor: pal.rim })

  // Smooth gliding luminous golden bead along the exact slope line
  const u = 0.5 + 0.42 * Math.sin(t * 1.15)
  const gx = 18 + u * 60
  const gy = 56 - u * 40
  s.drawGlow(gx, gy, 11, pal.gold[3], 0.65)
  s.drawSphere3D(gx, gy, 18, 3.6, pal.gold, { glossy: true, specColor: [255, 255, 255] })
  if (Math.sin(t * 3.5) > 0.2) {
    s.drawSparkle(gx - 2, gy - 2, 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   2. PERPENDICULAR LINES (Owner's specific callout - made laser-straight!)
   Exact orthogonal -1/2 and +2/1 3D beveled beams meeting at (48, 35)
   with a pulsing 3D golden right-angle lock square and traveling light pulses!
   ========================================================================== */
function drawPerpendicularLines(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 72, { grid: true })

  // Intersection at (48, 35)
  // Line A: slope -1/2 -> direction (2, -1) => (12, 53) to (84, 17)
  // Line B: slope +2/1 -> direction (1, 2)  => (34, 7)  to (62, 63)
  // Dot product: (2)(1) + (-1)(2) = 0 -> EXACT 90 DEGREES!
  const ix = 48
  const iy = 35

  // Soft golden ambient glow radiating from the 90-degree intersection
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4)
  s.drawGlow(ix + 6, iy + 2, 18 + pulse * 3, pal.gold[3], 0.45 + pulse * 0.16)

  // Draw the 3D golden orthogonal right-angle lock square aligned to exact unit-scaled vectors:
  // u = (2, -1) * 5 = (+10, -5), v = (1, 2) * 5 = (+5, +10)
  const p1x = ix + 10
  const p1y = iy - 5
  const p2x = ix + 15
  const p2y = iy + 5
  const p3x = ix + 5
  const p3y = iy + 10

  // Translucent golden fill inside the right-angle square
  for (let y = iy - 6; y <= iy + 11; y++) {
    for (let x = ix; x <= ix + 16; x++) {
      // Express (x-ix, y-iy) in orthogonal basis u=(10,-5), v=(5,10) (det = 125)
      const dx = x - ix
      const dy = y - iy
      const bu = (dx * 10 - dy * 5) / 125
      const bv = (dx * 5 + dy * 10) / 125
      if (bu >= 0 && bu <= 1 && bv >= 0 && bv <= 1) {
        s.blendBgPixel(x, y, pal.gold[3], 0.4 + pulse * 0.16)
      }
    }
  }

  // Crisp golden right-angle bracket edges (100% orthogonal 3D beveled tubes!)
  s.drawTubeLine(p1x, p1y, p2x, p2y, 1.7, pal.gold, 10, { glossy: true, specColor: [255, 255, 255] })
  s.drawTubeLine(p3x, p3y, p2x, p2y, 1.7, pal.gold, 10, { glossy: true, specColor: [255, 255, 255] })

  // Line B (accent 3D tube, slope +2/1) with cast shadow
  s.drawTubeLine(34, 7, 62, 63, 2.5, pal.accent, 12, {
    glossy: true,
    shadowPal: pal,
    shadowOffset: [3, 4],
  })

  // Line A (porcelain ivory 3D tube, slope -1/2) with cast shadow
  s.drawTubeLine(12, 53, 84, 17, 2.5, pal.ivory, 14, {
    glossy: true,
    shadowPal: pal,
    shadowOffset: [2, 5],
  })

  // Traveling energy pulses gliding along both beams and converging at the 90-degree intersection!
  const phase = (t * 0.52) % 1
  const aX = 14 + phase * 68
  const aY = 52 - phase * 34
  const bX = 35 + phase * 26
  const bY = 9 + phase * 52
  s.drawGlow(aX, aY, 7, [255, 255, 255], 0.65)
  s.drawGlow(bX, bY, 7, pal.gold[4], 0.65)

  // Expanding golden pixel resonance ring when the twin pulses cross the exact 90-degree lock!
  const crossDist = Math.abs(phase - 0.5)
  if (crossDist < 0.24) {
    const ringT = (0.24 - crossDist) / 0.24
    const rad = 5 + (1 - ringT) * 16
    for (let k = 0; k < 28; k++) {
      const ang = (k / 28) * Math.PI * 2
      const rx = ix + Math.cos(ang) * rad
      const ry = iy + Math.sin(ang) * rad
      s.blendBgPixel(rx, ry, pal.gold[4], ringT * 0.55, true)
    }
  }

  // Gleaming 3D golden jewel locking the intersection
  s.drawSphere3D(ix, iy, 19, 3.8, pal.gold, { glossy: true, specColor: [255, 255, 255] })
  if (pulse > 0.45) {
    s.drawSparkle(p2x + 1, p2y + 1, pulse > 0.8 ? 3 : 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   3. ORBITS AND GRAVITY (Rare Masterpiece Edition!)
   Shifting cosmic nebula glow, twinkling deep-space stars, rotating 3D banded
   planet with live sunlit atmospheric halo, Z-buffered tilted golden rings with
   moving glint, orbiting porcelain moon, and a luminous golden comet with tail!
   ========================================================================== */
function drawOrbitsAndGravity(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 72, { space: true })

  // Soft drifting cosmic nebula bands (reacts subtly to live key light!)
  const nebX = 48 + Math.sin(t * 0.35) * 10 + s.keyLight[0] * 14
  const nebY = 32 + Math.cos(t * 0.28) * 6 + s.keyLight[1] * 8
  s.drawGlow(nebX - 16, nebY - 6, 30, [110, 210, 255], 0.22)
  s.drawGlow(nebX + 18, nebY + 8, 28, [255, 168, 226], 0.18)
  s.drawGlow(nebX, nebY + 2, 24, pal.gold[3], 0.16)

  // Crisp twinkling deep-space stars & diamond lens-flares
  const stars: [number, number, number][] = [
    [11, 11, 0.2], [23, 21, 1.4], [79, 12, 2.1], [85, 25, 3.5],
    [14, 57, 4.1], [77, 59, 5.2], [35, 8, 1.9], [67, 8, 4.8],
    [8, 37, 2.9], [88, 47, 0.7], [28, 62, 1.1], [63, 64, 3.9],
  ]
  for (const [sx, sy, ph] of stars) {
    const glow = Math.sin(t * 2.1 + ph)
    if (glow > 0.62) {
      s.drawSparkle(sx, sy, glow > 0.9 ? 3 : 2, [255, 255, 255], pal.gold[3])
    } else {
      s.blendBgPixel(sx, sy, pal.ivory[3], 0.38 + 0.28 * glow)
    }
  }

  const cx = 48
  const cy = 37
  const cz = 20
  const tilt = -0.28
  const cosT = Math.cos(tilt)
  const sinT = Math.sin(tilt)

  // Atmospheric volumetric glow shifting around the sunlit crescent of the planet!
  s.drawGlow(cx + s.keyLight[0] * 11, cy + s.keyLight[1] * 11, 24, [156, 238, 255], 0.42)
  s.drawGlow(cx - s.keyLight[0] * 8, cy - s.keyLight[1] * 8, 22, pal.gold[3], 0.26)

  // True 3D Z-buffered tilted golden ring (wraps behind AND in front of the sphere!)
  s.drawRing3D(cx, cy, cz, 18.2, 28.8, 0.34, tilt, pal.gold, 2)

  // 3D spinning banded planet sphere
  s.drawSphere3D(cx, cy, cz, 14.5, pal.accent, {
    glossy: true,
    rimColor: [188, 246, 255],
    bandSpin: t * 0.62,
    bandFreq: 6.2,
  })

  // Glint light traveling cleanly along the front golden ring arc!
  const glintA = ((t * 0.85) % Math.PI)
  const glx = Math.cos(glintA) * 23.5
  const gly = Math.sin(glintA) * 23.5 * 0.34
  const gx = cx + glx * cosT - gly * sinT
  const gy = cy + glx * sinT + gly * cosT
  if (Math.sin(glintA) > 0.2) {
    s.drawGlow(gx, gy, 7, [255, 252, 214], 0.55)
    s.drawSparkle(gx, gy, 2, [255, 255, 255], pal.gold[4])
  }

  // Orbiting 3D porcelain moon with exact Z-depth occlusion behind/in-front of planet!
  const ma = t * 1.05
  const rx = 31.5
  const ry = 10.8
  const lx = Math.cos(ma) * rx
  const ly = Math.sin(ma) * ry
  const mx = cx + lx * cosT - ly * sinT
  const my = cy + lx * sinT + ly * cosT
  const mz = cz + Math.sin(ma) * 18

  if (mz > cz) {
    s.drawGlow(mx, my, 8, pal.ivory[4], 0.45)
  }
  s.drawSphere3D(mx, my, mz, 3.9, pal.ivory, { glossy: true, specColor: [255, 255, 255] })

  // Rare Golden Comet sweeping on a high opposite orbit with a fading luminous pixel tail!
  const ca = -t * 0.72 + 2.2
  const crx = 37
  const cry = 16
  const ctilt = 0.22
  for (let step = 7; step >= 0; step--) {
    const a = ca + step * 0.085
    const clx = Math.cos(a) * crx
    const cly = Math.sin(a) * cry
    const px = cx + clx * Math.cos(ctilt) - cly * Math.sin(ctilt)
    const py = cy + clx * Math.sin(ctilt) + cly * Math.cos(ctilt)
    const pz = cz + Math.sin(a) * 22
    const fade = 1 - step / 8
    if (step === 0) {
      if (pz > cz) s.drawGlow(px, py, 7, pal.gold[4], 0.7)
      s.drawSphere3D(px, py, pz, 2.0, pal.gold, { glossy: true, specColor: [255, 255, 255] })
    } else if (pz > cz || Math.hypot(px - cx, py - cy) > 15.5) {
      s.blendBgPixel(px, py, step < 3 ? [255, 252, 224] : pal.gold[3], fade * 0.65, true)
      if (step < 4) {
        s.blendBgPixel(px, py + 1, pal.gold[2], fade * 0.35, true)
      }
    }
  }
}

/* ==========================================================================
   4. PATTERNS IN SOUND
   3D beveled acoustic speaker cabinet pumping in rhythm + glowing soundwave arcs!
   ========================================================================== */
function drawPatternsInSound(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 56)

  const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 3.4), 2)
  const pump = beat * 1.4

  // Cast shadow on studio floor under speaker
  s.drawCastShadow(38, 59, 20, 5, pal, 0.78)

  // 3D Beveled Ivory Speaker Cabinet
  s.drawBevelBox3D(20, 16, 28, 40, 7, -5, 16, pal.ivory, { radius: 4, rimColor: [255, 255, 255] })

  // Recessed tweeter (top)
  s.drawSphere3D(34, 26, 17, 4.2, [pal.ramp[0], pal.ramp[1], pal.ramp[2]], { glossy: false })
  s.drawSphere3D(34, 26, 18.5, 2.0, pal.gold, { glossy: true })

  // Recessed woofer dish (bottom) + pumping glossy speaker dome!
  s.drawSphere3D(34, 42, 17, 8.8, [pal.ramp[0], pal.ramp[1], pal.ramp[2], pal.ramp[3]], { glossy: false })
  s.drawSphere3D(34, 42, 19.5, 4.6 + pump * 0.6, pal.accent, { glossy: true, rimColor: pal.gold[4] })

  // Concentric glowing 3D pixel soundwave arcs expanding outward to the right!
  const waveOriginX = 48
  const waveOriginY = 36
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.75 + i / 3) % 1
    const rad = 10 + phase * 26
    const fade = Math.sin(phase * Math.PI)
    const span = 0.68
    const steps = 18
    for (let k = 0; k < steps; k++) {
      const a0 = -span + (k / steps) * span * 2
      const a1 = -span + ((k + 1) / steps) * span * 2
      const x0 = waveOriginX + Math.cos(a0) * rad
      const y0 = waveOriginY + Math.sin(a0) * rad
      const x1 = waveOriginX + Math.cos(a1) * rad
      const y1 = waveOriginY + Math.sin(a1) * rad
      if (fade > 0.25) {
        s.drawTubeLine(x0, y0, x1, y1, 1.35 * fade + 0.5, pal.gold, 14, { glossy: true })
      }
    }
    if (fade > 0.4) {
      s.drawGlow(waveOriginX + rad, waveOriginY, 7, pal.gold[3], 0.4 * fade)
    }
  }
}

/* ==========================================================================
   5. BOOLEAN CIRCUITS
   Raised 3D slate board, golden copper traces, 3D switches, Logic IC chip,
   racing luminous signal pulses lighting a glowing 3D pixel bulb!
   ========================================================================== */
function drawBooleanCircuits(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  // Cast shadow under circuit board
  s.drawCastShadow(49, 59, 36, 5, pal, 0.75)

  // Raised 3D dark-enamel circuit slab
  const boardRamp: RGB[] = [pal.ramp[0], pal.ramp[1], pal.ramp[2], mixRgb(pal.ramp[1], pal.ramp[2], 0.5)]
  s.drawBevelBox3D(12, 18, 70, 38, 4, -4, 10, boardRamp, { radius: 4 })

  // Orthogonal copper traces (100% straight horizontal/vertical!)
  s.drawTubeLine(24, 29, 41, 29, 1.3, pal.gold, 12)
  s.drawTubeLine(24, 44, 41, 44, 1.3, pal.gold, 12)
  s.drawTubeLine(55, 36, 70, 36, 1.3, pal.gold, 12)

  // Two 3D toggle switches on left
  const swA = Math.sin(t * 1.4) > -0.35
  const swB = Math.sin(t * 1.4 - 0.9) > -0.35
  const outOn = swA && swB

  s.drawBevelBox3D(17, 25, 9, 8, 2, -2, 14, swA ? pal.gold : pal.ivory, { radius: 2 })
  s.drawBevelBox3D(17, 40, 9, 8, 2, -2, 14, swB ? pal.gold : pal.ivory, { radius: 2 })

  // Central 3D Logic Gate Chip (ivory beveled package with dark core)
  s.drawBevelBox3D(40, 25, 16, 22, 3, -3, 15, pal.ivory, { radius: 3 })
  s.drawSphere3D(48, 36, 18, 3.8, outOn ? pal.gold : pal.ramp, { glossy: true })

  // Racing electric signal pulses along active traces!
  const p = (t * 1.2) % 1
  if (swA) {
    const px = 26 + p * 14
    s.drawGlow(px, 29, 5, pal.gold[4], 0.8)
    s.plot3D(px, 29, 16, [255, 255, 255], 7)
  }
  if (swB) {
    const px = 26 + ((p + 0.25) % 1) * 14
    s.drawGlow(px, 44, 5, pal.gold[4], 0.8)
    s.plot3D(px, 44, 16, [255, 255, 255], 7)
  }
  if (outOn) {
    const px = 56 + p * 14
    s.drawGlow(px, 36, 6, pal.gold[4], 0.9)
    s.plot3D(px, 36, 16, [255, 255, 255], 7)
  }

  // Output 3D Pixel Bulb on right (glows brightly when gate fires!)
  if (outOn) {
    s.drawGlow(73, 34, 16, pal.gold[3], 0.82)
  }
  s.drawBevelBox3D(70, 39, 6, 5, 1, -1, 14, pal.ivory, { radius: 1 })
  s.drawSphere3D(73, 33, 17, 5.5, outOn ? pal.gold : pal.ivory, {
    glossy: true,
    specColor: [255, 255, 255],
  })
  if (outOn) {
    s.drawSparkle(73, 25, 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   6. SPRINGS AND PENDULUMS
   3D metallic crossbar frame, oscillating helix spring, swinging glossy 3D bob
   casting a moving shadow across the studio floor!
   ========================================================================== */
function drawSpringsAndPendulums(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  // Left & right frame pillar shadows
  s.drawCastShadow(19, 59, 7, 3, pal, 0.72)
  s.drawCastShadow(77, 59, 7, 3, pal, 0.72)

  // 3D studio gantry frame (pillars + top beam)
  s.drawBevelBox3D(16, 12, 6, 46, 2, -2, 10, pal.ivory, { radius: 1 })
  s.drawBevelBox3D(74, 12, 6, 46, 2, -2, 10, pal.ivory, { radius: 1 })
  s.drawBevelBox3D(14, 10, 68, 5, 2, -2, 13, pal.ivory, { radius: 2 })

  // Left: Oscillating 3D helical coil spring + weight block
  const stretch = Math.sin(t * 2.5) * 6.5
  const coilTop = 15
  const coilBot = 36 + stretch
  const coils = 5
  for (let i = 0; i < coils; i++) {
    const y0 = coilTop + (i / coils) * (coilBot - coilTop)
    const y1 = coilTop + ((i + 0.5) / coils) * (coilBot - coilTop)
    const y2 = coilTop + ((i + 1) / coils) * (coilBot - coilTop)
    s.drawTubeLine(30, y0, 38, y1, 1.15, pal.ivory, 12, { glossy: true })
    s.drawTubeLine(38, y1, 30, y2, 1.15, pal.ramp, 11)
  }
  s.drawCastShadow(34, 59, 8 - stretch * 0.18, 2.8, pal, 0.65)
  s.drawBevelBox3D(29, coilBot, 10, 9, 2, -2, 14, pal.ramp, { radius: 2 })

  // Right: Swinging glossy 3D pendulum sphere + dotted trajectory arc + moving floor shadow!
  const pivX = 58
  const pivY = 14
  const armLen = 30
  const ang = Math.sin(t * 2.0) * 0.52
  const bx = pivX + Math.sin(ang) * armLen
  const by = pivY + Math.cos(ang) * armLen

  // Faint dotted arc path
  for (let a = -0.55; a <= 0.55; a += 0.14) {
    s.blendBgPixel(pivX + Math.sin(a) * armLen, pivY + Math.cos(a) * armLen, pal.ivory[4], 0.45)
  }

  // Moving ground shadow synced to bob X position!
  s.drawCastShadow(bx, 59, 7.5, 2.8, pal, 0.72)

  // Straight cord + pivot jewel + glossy accent bob!
  s.drawTubeLine(pivX, pivY, bx, by, 1.1, pal.ivory, 12, { glossy: true })
  s.drawSphere3D(pivX, pivY, 15, 2.4, pal.gold, { glossy: true })
  s.drawGlow(bx, by, 10, pal.accent[3], 0.38)
  s.drawSphere3D(bx, by, 16, 6.2, pal.accent, { glossy: true, rimColor: pal.gold[4] })
}

/* ==========================================================================
   7. COUNTING ARRANGEMENTS
   Two levitating 3D beveled dice (ivory & coral) with crisp pips + stacked gold coins!
   ========================================================================== */
function drawCountingArrangements(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 55)

  const bobA = Math.sin(t * 1.9) * 2.4
  const bobB = Math.sin(t * 1.9 + 1.5) * 2.4

  // Soft cast shadows on studio floor
  s.drawCastShadow(34, 58, 15 - bobA * 0.4, 4.5, pal, 0.78)
  s.drawCastShadow(61, 59, 13 - bobB * 0.4, 4.2, pal, 0.78)
  s.drawCastShadow(78, 56, 7, 2.5, pal, 0.65)
  s.drawCastShadow(17, 56, 7, 2.5, pal, 0.65)

  // Stacked 3D golden coins on left & right
  s.drawBevelBox3D(12, 49, 10, 4, 0, -3, 10, pal.gold, { radius: 2 })
  s.drawBevelBox3D(73, 49, 10, 4, 0, -3, 10, pal.gold, { radius: 2 })
  s.drawBevelBox3D(73, 44, 10, 4, 0, -3, 12, pal.gold, { radius: 2 })

  // Left 3D Ivory Die (showing 5)
  const ax = 22
  const ay = Math.round(23 + bobA)
  s.drawBevelBox3D(ax, ay, 22, 22, 6, -5, 16, pal.ivory, { radius: 4, rimColor: [255, 255, 255] })
  const pipDark: RGB[] = [pal.ramp[0], pal.ramp[1], pal.ramp[2]]
  const pips5: [number, number][] = [[6, 6], [16, 6], [11, 11], [6, 16], [16, 16]]
  for (const [px, py] of pips5) {
    s.drawSphere3D(ax + px, ay + py, 18, 1.8, pipDark, { glossy: false })
  }

  // Right 3D Accent Die (showing 4)
  const bx = 49
  const by = Math.round(28 + bobB)
  s.drawBevelBox3D(bx, by, 21, 21, 6, -5, 18, pal.accent, { radius: 4, rimColor: pal.gold[4] })
  const pips4: [number, number][] = [[6, 6], [15, 6], [6, 15], [15, 15]]
  for (const [px, py] of pips4) {
    s.drawSphere3D(bx + px, by + py, 20, 1.8, pal.ivory, { glossy: true })
  }
}

/* ==========================================================================
   8. MODULAR CLOCKS
   3D beveled desk clock with twin golden bells, recessed shaded face,
   laser-straight ticking hands, and glowing modular step around the dial!
   ========================================================================== */
function drawModularClocks(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  const cx = 48
  const cy = 38

  // Cast shadow on studio floor
  s.drawCastShadow(cx + 1, 59, 19, 4.8, pal, 0.8)

  // Twin little clock feet
  s.drawSphere3D(cx - 12, 55, 8, 3.2, pal.gold, { glossy: true })
  s.drawSphere3D(cx + 12, 55, 8, 3.2, pal.gold, { glossy: true })

  // Twin gleaming 3D golden bells + top striker hammer!
  s.drawTubeLine(cx - 14, 19, cx - 9, 25, 1.3, pal.gold, 9)
  s.drawTubeLine(cx + 14, 19, cx + 9, 25, 1.3, pal.gold, 9)
  s.drawSphere3D(cx - 14, 19, 10, 6.2, pal.gold, { glossy: true, rimColor: [255, 255, 255] })
  s.drawSphere3D(cx + 14, 19, 10, 6.2, pal.gold, { glossy: true, rimColor: [255, 255, 255] })
  s.drawSphere3D(cx, 16, 11, 2.3, pal.gold, { glossy: true })

  // Extruded 3D cylindrical clock case (back rim + beveled front bezel, max Z = 15.5)
  const outerR = 19.2
  const innerR = 14.8
  for (let d = 5; d >= 0; d--) {
    const ex = cx + d * 0.55
    const ey = cy - d * 0.35
    const zSlice = 14 - d * 0.6
    for (let y = Math.floor(ey - outerR - 1); y <= Math.ceil(ey + outerR + 1); y++) {
      for (let x = Math.floor(ex - outerR - 1); x <= Math.ceil(ex + outerR + 1); x++) {
        const dx = x - ex
        const dy = y - ey
        const dist = Math.hypot(dx, dy)
        if (dist > outerR) continue
        if (d === 0 && dist < innerR) continue
        const rimT = clamp((dist - innerR) / Math.max(0.1, outerR - innerR))
        const nx = d === 0 ? (dx / outerR) * 0.72 : 0.78
        const ny = d === 0 ? (dy / outerR) * 0.72 : -0.35
        const nz = d === 0 ? Math.sqrt(Math.max(0.15, 1 - rimT * rimT * 0.65)) : 0.45
        const { color, level } = s.shadeRamp(x, y, [nx, ny, nz], pal.ramp, {
          ao: d === 0 ? 0.04 : 0.28,
          glossy: d === 0,
          rimColor: pal.rim,
          dither: 0.2,
        })
        s.plot3D(x, y, zSlice + (d === 0 ? nz * 1.4 : 0), color, level, 1)
      }
    }
  }

  // Recessed porcelain dial face with soft top inner-bezel shadow (Z = 16.5..17)
  for (let y = Math.floor(cy - innerR); y <= Math.ceil(cy + innerR); y++) {
    for (let x = Math.floor(cx - innerR); x <= Math.ceil(cx + innerR); x++) {
      const dx = x - cx
      const dy = y - cy
      const dist = Math.hypot(dx, dy)
      if (dist > innerR) continue
      // Top-left recessed bevel shadow cast by the outer bezel onto the porcelain face!
      const recessShadow = dist > innerR - 2.6 && dx * -0.5 + dy * -0.85 > 1.2 ? 0.42 : 0
      const nx = (dx / innerR) * 0.14
      const ny = (dy / innerR) * 0.14
      const { color, level } = s.shadeRamp(x, y, [nx, ny, 0.98], pal.ivory, {
        ao: recessShadow,
        glossy: false,
        dither: 0.16,
      })
      s.plot3D(x, y, 16.5, color, level, 2)
    }
  }

  // 12 crisp hour ticks + animated glowing modular step!
  const activeTick = Math.floor(t * 2.2) % 12
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    const tx = cx + Math.cos(a) * 11.6
    const ty = cy + Math.sin(a) * 11.6
    if (i === activeTick) {
      s.drawGlow(tx, ty, 5.5, pal.gold[3], 0.85)
      s.drawSphere3D(tx, ty, 20, 1.9, pal.accent, { glossy: true })
    } else if (i % 3 === 0) {
      s.drawSphere3D(tx, ty, 19, 1.35, [pal.ramp[0], pal.ramp[1], pal.ramp[2]], { glossy: false })
    } else {
      s.plot3D(Math.round(tx), Math.round(ty), 19, pal.ivory[0], 2, 2)
    }
  }

  // Smooth ticking minute & hour hands (laser-straight beveled tubes cleanly in front of dial!)
  const minA = (activeTick / 12) * Math.PI * 2 - Math.PI / 2
  const hrA = minA * 0.25 + 0.65
  const darkHands: RGB[] = [pal.ramp[0], pal.ramp[1], pal.ramp[2]]
  s.drawTubeLine(cx, cy, cx + Math.cos(hrA) * 7.2, cy + Math.sin(hrA) * 7.2, 1.45, darkHands, 21)
  s.drawTubeLine(cx, cy, cx + Math.cos(minA) * 10.2, cy + Math.sin(minA) * 10.2, 1.2, pal.accent, 23, {
    glossy: true,
  })
  s.drawSphere3D(cx, cy, 26, 2.4, pal.gold, { glossy: true, specColor: [255, 255, 255] })
}

/* ==========================================================================
   9. SORTING AND ORDER
   5 extruded 3D columns on a lit pedestal, smoothly swapping pair under
   a luminous golden comparison arc!
   ========================================================================== */
function drawSortingAndOrder(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  // Cast shadow & 3D studio pedestal base
  s.drawCastShadow(49, 60, 34, 4.5, pal, 0.78)
  s.drawBevelBox3D(16, 52, 64, 6, 4, -3, 10, pal.ivory, { radius: 2 })

  // Smooth periodic swap between columns 1 and 2
  const cycle = (t * 0.55) % 2
  const swapT = cycle < 1 ? clamp((cycle - 0.15) / 0.7) : 1 - clamp((cycle - 1.15) / 0.7)
  const ease = swapT * swapT * (3 - 2 * swapT)

  const baseHeights = [14, 28, 20, 34, 24]
  const xs = [21, 33, 45, 57, 69]

  const x1 = xs[1]! + (xs[2]! - xs[1]!) * ease
  const x2 = xs[2]! + (xs[1]! - xs[2]!) * ease
  const lift1 = Math.sin(ease * Math.PI) * 5
  const lift2 = -Math.sin(ease * Math.PI) * 2

  const bars = [
    { x: xs[0]!, h: baseHeights[0]!, ramp: pal.ramp, lift: 0, z: 14 },
    { x: x1, h: baseHeights[1]!, ramp: pal.accent, lift: lift1, z: 18 },
    { x: x2, h: baseHeights[2]!, ramp: pal.gold, lift: lift2, z: 16 },
    { x: xs[3]!, h: baseHeights[3]!, ramp: pal.ramp, lift: 0, z: 14 },
    { x: xs[4]!, h: baseHeights[4]!, ramp: pal.ramp, lift: 0, z: 14 },
  ]

  for (const bar of bars) {
    const topY = Math.round(52 - bar.h - bar.lift)
    s.drawBevelBox3D(bar.x, topY, 9, bar.h, 3, -3, bar.z, bar.ramp, { radius: 2 })
  }

  // Glowing golden comparison arc bridging above the two swapping columns!
  const arcGlow = 0.5 + 0.5 * Math.sin(t * 2.5)
  for (let i = 0; i < 12; i++) {
    const u0 = i / 12
    const u1 = (i + 1) / 12
    const ax0 = 37 + u0 * 13
    const ay0 = 17 - Math.sin(u0 * Math.PI) * 7
    const ax1 = 37 + u1 * 13
    const ay1 = 17 - Math.sin(u1 * Math.PI) * 7
    s.drawTubeLine(ax0, ay0, ax1, ay1, 1.0, pal.gold, 20, { glossy: true })
  }
  if (arcGlow > 0.4) {
    s.drawSparkle(43.5, 10, 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   10. CHARTS THAT TELL TRUTH
   Standing 3D extruded cylindrical pie disc on a lit floor with a breathing wedge!
   ========================================================================== */
function drawChartsThatTellTruth(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  const cx = 46
  const cy = 36
  const r = 18.5
  const pop = 3.2 + Math.sin(t * 1.8) * 1.8

  s.drawCastShadow(48, 59, 22, 4.8, pal, 0.78)

  // Draw 3D extruded pie slices (depth slices from back to front!)
  const drawPie = (ox: number, oy: number, startA: number, endA: number, ramp: readonly RGB[], zBase: number) => {
    for (let d = 5; d >= 0; d--) {
      const z = zBase - d * 0.6
      const isFront = d === 0
      const ex = ox + d
      const ey = oy - Math.round(d * 0.45)
      for (let y = Math.floor(ey - r - 1); y <= Math.ceil(ey + r + 1); y++) {
        for (let x = Math.floor(ex - r - 1); x <= Math.ceil(ex + r + 1); x++) {
          const dx = x - ex
          const dy = y - ey
          const dist = Math.hypot(dx, dy)
          if (dist > r) continue
          let a = Math.atan2(dy, dx)
          if (a < -Math.PI / 2) a += Math.PI * 2
          if (a < startA || a > endA) continue
          const nx = isFront ? (dx / r) * 0.35 : 0.72
          const ny = isFront ? (dy / r) * 0.35 : -0.45
          const nz = isFront ? 0.92 : 0.45
          const { color, level } = s.shadeRamp(x, y, [nx, ny, nz], ramp, {
            ao: isFront ? 0.04 : 0.28,
            glossy: isFront && dist > r - 2 && dy < 0,
          })
          s.plot3D(x, y, z, color, level, 1)
        }
      }
    }
  }

  // Slice 1: Ivory (left/top half)
  drawPie(cx, cy, Math.PI * 0.38, Math.PI * 1.5, pal.ivory, 14)
  // Slice 2: Accent (bottom right)
  drawPie(cx, cy, 0.05, Math.PI * 0.36, pal.accent, 15)
  // Slice 3: Gleaming Gold wedge gently popping outward to top-right!
  drawPie(cx + pop * 0.85, cy - pop * 0.65, -Math.PI * 0.48, 0.02, pal.gold, 18)

  if (pop > 4.0) {
    s.drawSparkle(cx + 15 + pop * 0.8, cy - 11 - pop * 0.6, 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   11. LIGHT AND PRISMS
   Razor-straight white light beam striking a faceted 3D crystal prism,
   refracting into 5 shimmering chromatic spectral rays with glowing dust motes!
   ========================================================================== */
function drawLightAndPrisms(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 57)

  // Floor cast shadow beneath crystal prism
  s.drawCastShadow(46, 59, 17, 4.2, pal, 0.72)

  // Incoming razor-straight white beam (exact 3:1 slope -> (4, 46) to (37, 35))
  s.drawGlow(37, 35, 10, [255, 255, 255], 0.55)
  s.drawTubeLine(4, 46, 38, 35, 1.55, pal.ivory, 12, { glossy: true, specColor: [255, 255, 255] })

  // 5 shimmering chromatic spectral rays exiting right facet of prism!
  const spectrum: RGB[][] = [
    [[140, 24, 52], [220, 56, 94], [255, 134, 162], [255, 214, 224]],
    [[150, 74, 12], [234, 138, 34], [255, 198, 96], [255, 238, 190]],
    [[18, 110, 62], [46, 188, 114], [126, 238, 174], [214, 252, 230]],
    [[18, 86, 162], [58, 152, 242], [140, 206, 255], [218, 240, 255]],
    [[86, 34, 156], [154, 92, 238], [204, 156, 255], [238, 220, 255]],
  ]
  const shimmer = Math.sin(t * 2.2) * 1.4
  spectrum.forEach((ramp, i) => {
    const startY = 32 + i * 1.9
    const endY = 18 + i * 9.5 + shimmer * 0.4
    s.drawTubeLine(52, startY, 92, endY, 1.25, ramp, 11, { glossy: true })
    // Floating luminous dust mote riding each spectrum ray!
    const u = (t * 0.45 + i * 0.21) % 1
    const mx = 54 + u * 36
    const my = startY + u * (endY - startY)
    s.drawGlow(mx, my, 4.5, ramp[2]!, 0.65)
  })

  // Faceted 3D Crystal Triangular Prism centered at (46, 36)
  // Top apex (46, 15), bottom-left (28, 53), bottom-right (64, 53)
  for (let y = 15; y <= 53; y++) {
    const frac = (y - 15) / 38
    const half = frac * 18
    const leftX = Math.round(46 - half)
    const rightX = Math.round(46 + half)
    for (let x = leftX; x <= rightX; x++) {
      const isLeftFacet = x < 46
      const isEdge = x === leftX || x === rightX || y === 53 || Math.abs(x - 46) <= 0
      const nx = isLeftFacet ? -0.58 : 0.62
      const ny = -0.35
      const nz = 0.72
      const { color, level } = s.shadeRamp(x, y, [nx, ny, nz], pal.ivory, {
        ao: isLeftFacet ? 0.05 : 0.22,
        glossy: true,
        dither: 0.18,
      })
      // Subtle translucent crystal look: mix slight background & internal refraction glow!
      const c = isEdge ? [255, 255, 255] as RGB : color
      s.plot3D(x, y, 16 + (1 - Math.abs(x - 46) / 19) * 6, c, isEdge ? 7 : level, 1)
    }
  }

  // Crisp internal refraction sparkle inside the prism
  s.drawGlow(46, 35, 8, [255, 255, 255], 0.55)
  s.drawSparkle(46, 16, 2, [255, 255, 255], pal.ivory[4])
}

/* ==========================================================================
   12. PARABOLAS AND CURVES
   Lit drafting grid, sub-pixel smooth 3D beveled parabolic arc,
   gleaming golden vertex jewel, and paired symmetric reflection beads!
   ========================================================================== */
function drawParabolasAndCurves(s: PixelStage, pal: PixelPalette, t: number) {
  s.drawStudioBackdrop(pal, 72, { grid: true })

  const cx = 48
  const vy = 54
  const breath = Math.sin(t * 1.1) * 3.5
  const height = 38 + breath

  // Subtle vertical axis of symmetry line
  for (let y = 8; y <= 64; y += 2) {
    s.blendBgPixel(cx, y, pal.gold[3], 0.45)
  }

  // Smooth multi-segment 3D beveled parabolic curve (zero jaggies!)
  const segments = 24
  for (let i = 0; i < segments; i++) {
    const u0 = -1 + (i / segments) * 2
    const u1 = -1 + ((i + 1) / segments) * 2
    const x0 = cx + u0 * 30
    const y0 = vy - u0 * u0 * height
    const x1 = cx + u1 * 30
    const y1 = vy - u1 * u1 * height
    s.drawTubeLine(x0, y0, x1, y1, 2.15, pal.ivory, 12, {
      glossy: true,
      shadowPal: pal,
      shadowOffset: [2, 4],
    })
  }

  // Twin symmetric reflection beads gliding smoothly up & down the parabola!
  const sym = 0.28 + 0.52 * (0.5 + 0.5 * Math.sin(t * 1.45))
  const sy = vy - sym * sym * height
  const sxL = cx - sym * 30
  const sxR = cx + sym * 30

  // Connecting horizontal symmetry chord
  for (let x = Math.round(sxL); x <= Math.round(sxR); x += 2) {
    s.blendBgPixel(x, Math.round(sy), pal.gold[4], 0.5)
  }

  s.drawGlow(sxL, sy, 8, pal.accent[3], 0.55)
  s.drawGlow(sxR, sy, 8, pal.accent[3], 0.55)
  s.drawSphere3D(sxL, sy, 16, 3.6, pal.accent, { glossy: true })
  s.drawSphere3D(sxR, sy, 16, 3.6, pal.accent, { glossy: true })

  // Gleaming golden 3D vertex jewel
  s.drawGlow(cx, vy, 11, pal.gold[3], 0.65)
  s.drawSphere3D(cx, vy, 18, 4.2, pal.gold, { glossy: true, specColor: [255, 255, 255] })
  if (Math.sin(t * 2.8) > 0.3) {
    s.drawSparkle(cx, vy - 5, 2, [255, 255, 255], pal.gold[3])
  }
}

/* ==========================================================================
   LEGACY BEFORE COMPARISON (for the Studio Inspector Before vs After card)
   Shows the exact old crooked 48x36 flat Bresenham triangle so the jump is unmistakable!
   ========================================================================== */
export function drawLegacyPerpendicularComparison(ctx: CanvasRenderingContext2D, dark: boolean): void {
  const W = 48
  const H = 36
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = dark ? '#122336' : '#e4f2fe'
  ctx.fillRect(0, 0, W, H)
  const ln = dark ? '#6dc0ff' : '#146ec2'
  const md = dark ? '#1e4266' : '#bdddfa'
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    let ix0 = x0, iy0 = y0
    const dx = Math.abs(x1 - ix0), dy = Math.abs(y1 - iy0)
    const sx = ix0 < x1 ? 1 : -1, sy = iy0 < y1 ? 1 : -1
    let err = dx - dy
    ctx.fillStyle = ln
    for (let g = 0; g < 100; g++) {
      ctx.fillRect(ix0, iy0, 1, 1)
      if (ix0 === x1 && iy0 === y1) break
      const e2 = 2 * err
      if (e2 > -dy) { err -= dy; ix0 += sx }
      if (e2 < dx) { err += dx; iy0 += sy }
    }
  }
  ctx.fillStyle = md
  for (let y = 10; y <= 26; y++) {
    const xs = Math.round(15 + (1 - (y - 10) / 16) * 18)
    for (let x = xs; x <= 33; x++) ctx.fillRect(x, y, 1, 1)
  }
  line(15, 26, 33, 26)
  line(33, 26, 33, 10)
  line(15, 26, 33, 10)
  ctx.fillStyle = ln
  ctx.fillRect(29, 22, 4, 1)
  ctx.fillRect(29, 22, 1, 4)
}

export { bayer, clamp }
