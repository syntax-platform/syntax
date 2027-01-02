import { amount, asMade, count, measured, oneOf, type Inside, type Simulation, type Stage } from '../../../core/simulation/define.js'

/** PhET's short name for it, as it is in its list. */
const nameOf = (solute: Inside['model']): string | null => solute?.tandemName ?? null
const volume = measured(0, 1.2, 'the amount in the beaker', ({ model }) => model.solution.totalVolumeProperty.value, { unit: ' litres', near: 0.02 })
const ph = ({ model }: Inside): number | null => model.solution.pHProperty.value
const tells = { ph: measured(-1, 15, 'the pH', ph, { near: 0.1 }), volume }
const LIQUIDS = { 'battery acid': 'batteryAcid', blood: 'blood', 'chicken soup': 'chickenSoup', coffee: 'coffee', 'drain cleaner': 'drainCleaner', 'hand soap': 'handSoap', milk: 'milk', 'orange juice': 'orangeJuice', soda: 'soda', water: 'water' }
const pick = ({ model, choose }: Inside, name: string) => choose(model.solution.soluteProperty, name)
const picked = ({ model }: Inside) => nameOf(model.solution.soluteProperty.value)
const liquid = oneOf(LIQUIDS, 'the liquid in the beaker', pick, picked)

/** PhET counts in litres. */
const ML = 1000
const inMl = (litres: number) => Math.round(litres * ML)
const FULL = 1200
/** What is in the beaker, without the liquid running in or a tap that is open. */
const fill = (inside: Inside, of: number, water: number) => {
  const { model } = inside
  model.stopAutofill()
  model.solution.setVolumeAtomic(Math.min(water, FULL - of) / ML, of / ML)
}
const has = ({ model }: Inside) => ({ of: inMl(model.solution.soluteVolumeProperty.value), water: inMl(model.solution.waterVolumeProperty.value) })

const shortly = (value: number) => String(Number(value.toFixed(2)))
const made = ({ ph, volume }: Readonly<Record<string, unknown>>) => (typeof ph === 'number' && typeof volume === 'number' ? `That makes ${inMl(volume)} mL in all, and its pH is ${shortly(ph)}.` : undefined)

/** What each has in PhET, and how far that much of it can go toward 7 in this beaker. */
const PH: Readonly<Record<string, number>> = { 'battery acid': 1, blood: 7.4, 'chicken soup': 5.8, coffee: 5, 'drain cleaner': 13, 'hand soap': 10, milk: 6.5, 'orange juice': 3.5, soda: 2.5, water: 7 }
const HALF_FULL = 500
function waterGets(liquid: unknown, amount: unknown, wanted: unknown): boolean {
  const from = PH[String(liquid)], { from: least, to: most } = typeof wanted === 'object' ? wanted as { from?: number; to?: number } : { from: wanted as number, to: wanted as number }
  if (from === undefined) return false
  const far = Math.min(Math.abs(7 - from), Math.log10(FULL / (typeof amount === 'number' ? amount : HALF_FULL))), to = from < 7 ? from + far : from - far
  return Math.max(from, to) >= (least ?? -Infinity) && Math.min(from, to) <= (most ?? Infinity)
}

/** In the units of PhET's screen, where its beaker stands. Its scale is moved up to it, and down until both stand on one line. */
const BEAKER = { left: 525, right: 975, bottom: 580, high: 300 }
const MIDDLE = (BEAKER.left + BEAKER.right) / 2
const SCALE = { x: 198, y: 55 }
const HAND = 13
const LETTER = 15
const READING = 18
/** How much of its colour a liquid keeps in endless water, so its level is always seen. */
const PALEST = 0.25
const levelOf = (inside: Inside) => { const { of, water } = has(inside); return BEAKER.bottom - BEAKER.high * (of + water) / FULL }
interface Ours { handle: Inside['view']; heading: Inside['view']; marks: Inside['view'][] }
const added = new WeakMap<object, Ours>()
/** What PhET's drawing has no part for: the handle on the liquid, the name over the scale, and the marks in mL. */
function ours({ view, names }: Inside): Ours {
  const has = added.get(view)
  if (has) return has
  const { Circle, Font, Text } = names.scenery
  const write = (said: string) => new Text(said, { font: new Font({ family: 'Arial', size: LETTER }), pickable: false })
  const made = { handle: new Circle(1, { pickable: false }), heading: write('pH'), marks: [write('500 mL'), write('1000 mL')] }
  for (const part of [...made.marks, made.heading, made.handle]) view.children[1].addChild(part)
  added.set(view, made)
  return made
}

/** The beaker and the scale. The level of the liquid is pulled, which adds water or takes it away again. */
const beaker: Stage = {
  held: ['water'],
  // Its beaker starts half full here, and water only goes in.
  lacks: ({ words, set: { amount }, goal: { volume } }) => /\b(the|a|water|open|close|left|right|blue) taps?\b(?! water)|\b(faucets?|valves?|dropper|probe)\b|\bdrain (the|it|some|out|until)\b|\bthe (ph )?meter\b|drop-?down|\blist\b|\bmenu|reset|\bbuttons?\b|\bslider/i.test(words)
    || (typeof volume === 'number' ? volume : (volume as { to?: number } | undefined)?.to ?? FULL) < (typeof amount === 'number' ? amount : HALF_FULL) / ML,
  tells: { ph: { ...measured(-1, 15, 'the pH', ph, { near: 0.02 }), misses: made } },
  credit: 'top right',
  picks: ({ liquid, amount }, { liquid: asked, ph }) => (liquid === undefined ? asked === undefined : ph !== undefined && !waterGets(liquid, amount, ph)) ? ['liquid'] : [],
  shows: ({ view }) => {
    const all = view.children[1].children, meter = all[13].children
    return [all[7], all[8], meter[2], meter[3]]
  },
  frame: () => ({ left: 276, right: 1000, top: 78, bottom: 592 }),
  pulls: {
    name: 'water',
    holds: (inside, { x, y }) => x > BEAKER.left && x < BEAKER.right && y < BEAKER.bottom + 20 && y > levelOf(inside) - 40,
    by: (from, { y }) => Math.round((from - y * FULL / BEAKER.high) / 10) * 10,
  },
  dress: (inside, { paper, ink, quiet, one }, px) => {
    const { view, model, names } = inside, all = view.children[1].children, [, , scale, reading] = all[13].children, { Color } = names.scenery
    const { probe } = model.pHMeter, { constructor: Point } = probe.positionProperty.value

    all[13].translation = new Point(SCALE.x, SCALE.y)
    const under = new Point(MIDDLE, BEAKER.bottom - 2)
    if (!probe.positionProperty.value.equals(under)) probe.positionProperty.value = under

    const lines = (part: Inside['view']) => {
      if (part.stroke && asMade(part).stroke) { part.stroke = ink; part.lineWidth = px * 1.5 }
      if (typeof (part.string ?? part.text) === 'string') part.fill = ink
      part.children.forEach(lines)
    }
    lines(all[8])
    lines(scale)
    // These two stand on the colours of the scale, which are the same in the dark.
    for (const name of [scale.children[1], scale.children[2]]) {
      const { center } = name
      name.fill = Color.BLACK
      name.setScaleMagnitude(0.8)
      name.center = center
    }

    // PhET's purple box around the number, without the box.
    reading.visible = inside.seen('ph')
    const [arrow, ground, lit, name, number, line] = reading.children
    // The line goes through the words on the scale, and the arrow says the same.
    for (const part of [ground, lit, name, line]) part.visible = false
    arrow.fill = ink
    const [box, digits] = number.children
    box.visible = false
    lines(digits)
    // It is what the learner made, so it is never the smallest writing in the picture.
    const larger = Math.max(1, READING * px / parseFloat(digits.children[0].fontSize))
    number.setScaleMagnitude(larger)
    number.x = arrow.right + 6 - digits.left * larger
    number.centerY = 0

    // Water is a tint of the page's blue, where PhET has white. The others keep PhET's colour and grow paler with water.
    const { of, water } = has(inside), liquid = all[7]
    const { stockColor, colorStopColor } = model.solution.soluteProperty.value, strong = Color.interpolateRGBA(stockColor, colorStopColor ?? paper, 0.4)
    liquid.fill = picked(inside) === 'water' ? Color.interpolateRGBA(paper, one, 0.24) : Color.interpolateRGBA(paper, strong, PALEST + (1 - PALEST) * (of / (of + water)) ** 0.75)
    liquid.stroke = null

    const { handle, heading, marks } = ours(inside), written = Math.max(px, 1.25)
    all[8].children[1].children[0].visible = false
    marks.forEach((mark, i) => {
      mark.fill = ink
      mark.setScaleMagnitude(written)
      mark.right = BEAKER.right - 40
      mark.centerY = BEAKER.bottom - BEAKER.high * (i + 1) * HALF_FULL / FULL
    })
    heading.fill = quiet
    heading.setScaleMagnitude(written)
    heading.centerX = SCALE.x + 181
    heading.bottom = SCALE.y + 66
    handle.radius = HAND * px
    handle.fill = one
    handle.stroke = paper
    handle.lineWidth = px * 3
    handle.translation = new Point(MIDDLE, levelOf(inside))
  },
}

export const phScale: Simulation = {
  title: 'pH Scale',
  file: { version: '1.7.3', sha256: 'd9be499a402f7369a55aa9f64ae48d8a7e54710d0348bc525589b95314b2b115' },
  about: ['ph', 'acid', 'base', 'neutralization', 'neutralisation', 'indicator'],
  shows: 'the pH of everyday liquids, and what water does to it',
  screens: {
    macro: {
      n: 1, title: 'Macro',
      opens: 'a beaker with 500 mL of water beside the pH scale. Pull the level up to add water. It holds 1200 mL, and 500 mL moves less than half a pH. For example, 900 mL of water brings 100 mL of orange juice from pH 3.5 to 4.5. The pH is hidden until Check where the goal asks for it',
      starts: { liquid: 'water', amount: HALF_FULL, water: 0 },
      stage: beaker,
      set: {
        liquid: oneOf(LIQUIDS, 'the liquid in the beaker', (inside, name) => { const { of, water } = has(inside); pick(inside, name); fill(inside, of, water) }, picked),
        amount: count(10, HALF_FULL, 'the liquid before any water', (inside, of) => fill(inside, of, has(inside).water), { look: at => has(at).of, unit: ' mL' }),
        water: count(0, FULL - 10, 'the water added', (inside, water) => fill(inside, has(inside).of, water), { look: at => has(at).water, unit: ' mL' }),
      },
      tells,
    },
    micro: {
      n: 2, title: 'Micro',
      opens: 'a beaker of water at pH 7 with its H3O+ and OH- on a scale. Pick another liquid or add water',
      set: {
        liquid,
      },
      tells,
    },
    'my-solution': {
      n: 3, title: 'My Solution',
      opens: 'half a litre at pH 7. Change the pH or drag H3O+ and OH- on their scale',
      set: {
        ph: amount(-1, 15, 'the pH', ({ model }, ph) => { model.solution.pHProperty.value = ph }, { look: ph, near: 0.1 }),
      },
      tells: { volume },
    },
  },
}
