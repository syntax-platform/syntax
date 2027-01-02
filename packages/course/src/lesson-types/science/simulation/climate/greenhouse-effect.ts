import { count, measured, onOff, type Inside, type Simulation, type Stage } from '../../../core/simulation/define.js'

const shines = ({ model }: Inside) => model.sunEnergySource.isShiningProperty.value as boolean
const sunlight = onOff('the sun is shining', ({ model }, on) => { model.sunEnergySource.isShiningProperty.value = on }, shines)
const gases = count(0, 100, 'the amount of greenhouse gas (out of the most)', ({ model }, percent) => { model.manuallyControlledConcentrationProperty.value = percent / 100 }, { look: ({ model }) => model.manuallyControlledConcentrationProperty.value * 100, unit: '%', near: 3 })
const temperature = measured(-60, 120, 'the temperature of the ground', ({ model }) => model.surfaceTemperatureCelsiusProperty.value, { unit: ' °C', near: 2 })
const tells = { temperature }

/** PhET has three layers of air. The middle one has room over it and under it for the light to be seen going both ways. */
const airOf = ({ model }: Inside) => model.atmosphereLayers[1]
const LEAST = 10
const takesIn = ({ model }: Inside) => model.layersInfraredAbsorbanceProperty.value * 100
/** What the ground comes to when as much leaves as comes in, in kelvin, and how much colder air is that sends out as much on each side. */
const BARE = 254.9
const COOLER = 2 ** 0.25
const STEP = 1 / 60
/** Long enough for the light that is on its way to be as it will stay. */
const ON_ITS_WAY = 240
/** And then until it no longer goes up and down. */
const CALM = 400
/** PhET's ground takes half a minute to warm. Its energy goes this many times as fast as its light, so that it follows the hand. */
const FASTER = 4
const warms = ({ model }: Inside, steps: number) => {
  const { stepModel } = Object.getPrototypeOf(Object.getPrototypeOf(model))
  for (let i = 0; i < steps; i++) stepModel.call(model, STEP)
}
const settle = (inside: Inside) => {
  const { model } = inside, ground = BARE / (1 - takesIn(inside) / 200) ** 0.25
  model.sunEnergySource.isShiningProperty.value = true
  airOf(inside).isActiveProperty.value = true
  for (let i = 0; i < ON_ITS_WAY; i++) {
    model.groundLayer.temperatureProperty.value = ground
    airOf(inside).temperatureProperty.value = ground / COOLER
    model.stepModel(STEP)
  }
  warms(inside, CALM)
}

/** In the units of PhET's screen: where its picture starts, and the middle of the layer of air. */
const SKY = { left: 15, top: 10, right: 795, bottom: 535 }
const AIR = SKY.top + 229
/** How far the air goes to each side of its middle, for each part in a hundred that it takes in. */
const THICK = 0.6
const halfOf = (inside: Inside) => takesIn(inside) * THICK
const HAND = 13
/** The size of the temperature, in pixels of the page, and PhET's own. */
const READING = 20
const THEIRS = 12
const THERMOMETER = { x: 640, y: 490 }
/** A dot of light: in pixels of the page, and never smaller than this beside the rest. How finely it is drawn. */
const DOT = 15
const LEAST_DOT = 13
const FINE = 64
/** From space down to the ground, and the ground from its top down. */
const LOOKS = {
  light: { sky: ['#0d2760', '#2c69c8', '#7fb5ee'], land: ['#86b06c', '#a9cb8d'], sun: '#ffd83d', heat: '#ff4b3a', air: 0.62 },
  dark: { sky: ['#04070f', '#0f2550', '#2a4f86'], land: ['#2c4733', '#1a2b20'], sun: '#ffd34d', heat: '#ff6a52', air: 0.4 },
}
type Look = typeof LOOKS.light
type Parts = Record<'sky' | 'land' | 'photons' | 'air' | 'thermometer', Inside['view']>
const found = new WeakMap<object, Parts>()
/** Found once, because the air is then put behind the light. */
function partsOf({ view }: Inside): Parts {
  const has = found.get(view)
  if (has) return has
  const [ground, lights, over] = view.children[1].children[0].children
  const parts = { sky: ground.children[0], land: ground.children[1], photons: lights.children[0], air: lights.children[2], thermometer: over.children[4] }
  found.set(view, parts)
  return parts
}

/** PhET's two dots are pale on a bright sky. These are as bright as theirs on black. */
function dot(colour: string): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: FINE, height: FINE }), draw = canvas.getContext('2d')!, middle = FINE / 2
  const glow = draw.createRadialGradient(middle, middle, 0, middle, middle, middle)
  for (const [at, tone] of [[0, '#fff'], [0.16, '#fff'], [0.34, colour], [0.5, colour], [0.62, `${colour}55`], [1, `${colour}00`]] as const) glow.addColorStop(at, tone)
  draw.fillStyle = glow
  draw.fillRect(0, 0, FINE, FINE)
  return canvas
}
/** What is drawn once for each look: PhET draws the rest before every picture. */
function paint(inside: Inside, { sky: above, land: below, sun, heat, air: thick }: Look) {
  const { sky, land, photons, air, thermometer } = partsOf(inside), { Color, LinearGradient, SpriteImage } = inside.names.scenery, { constructor: Point } = land.translation
  const down = (from: number, to: number, colours: readonly unknown[]) => colours.reduce((fill: Inside['view'], colour, i) => fill.addColorStop(i / (colours.length - 1), colour), new LinearGradient(0, from, 0, to))
  sky.fill = down(0, land.top + 30, above)
  land.fill = down(land.top, land.bottom, below)
  land.stroke = null
  for (const [sprite, colour] of [[photons.visiblePhotonSprite, sun], [photons.infraredPhotonSprite, heat]]) sprite.imageProperty.value = new SpriteImage(dot(colour), new Point(FINE / 2, FINE / 2), { pickable: false })
  air.children[1].visible = false
  // The light is seen in the air as well as around it.
  air.moveToBack()
  const [tube, box] = thermometer.children, [ground] = box.children
  tube.children[3].stroke = Color.toColor(above[0])
  ground.fill = ground.stroke = null
  return down(0, 1, [0.5, 1, 1, 0.5].map(part => Color.WHITE.withAlpha(thick * part)))
}
const painted = new WeakMap<object, { look: Look; haze: Inside['view']; handle: Inside['view'] }>()

/** The ground, one layer of air, and the light that goes between them. The air is pulled thicker, and takes in more. */
const blanket: Stage = {
  held: ['takes-in'],
  shows: inside => Object.values(partsOf(inside)),
  frame: () => ({ left: 130, right: 680, top: SKY.top + 4, bottom: SKY.bottom - 4 }),
  pulls: {
    name: 'takes-in',
    holds: (inside, { y }) => Math.abs(y - AIR) < halfOf(inside) + 24,
    by: (from, { y }) => Math.round(from - y / THICK),
  },
  dress: (inside, { ink, one }, px) => {
    warms(inside, FASTER)
    const { view, names } = inside, look = ink.r > 128 ? LOOKS.dark : LOOKS.light
    let mine = painted.get(view)
    if (mine?.look !== look) {
      const handle = mine?.handle ?? new names.scenery.Circle(1, { pickable: false })
      if (!mine) view.addChild(handle)
      painted.set(view, mine = { look, haze: paint(inside, look), handle })
    }
    const { photons, air, thermometer } = partsOf(inside), half = halfOf(inside), { constructor: Point } = air.translation
    photons.photonScale = Math.max(DOT * px, LEAST_DOT) / FINE
    // A gradient one unit high, as tall as the air is.
    const [band] = air.children
    band.matrix = band.matrix.constructor.rowMajor(1, 0, 0, 0, half * 2, AIR - SKY.top - half, 0, 0, 1)
    band.setRect(0, 0, SKY.right - SKY.left, 1)
    // PhET makes it grey again each time it takes in more or less.
    band.fill = mine.haze
    band.stroke = null
    const { handle } = mine
    handle.radius = HAND * px
    handle.fill = one
    handle.stroke = names.scenery.Color.WHITE
    handle.lineWidth = px * 3
    handle.translation = new Point((SKY.left + SKY.right) / 2, AIR - half)
    const [tube, box] = thermometer.children, larger = Math.max(1, READING * px / THEIRS)
    thermometer.translation = new Point(0, 0)
    tube.translation = new Point(THERMOMETER.x, THERMOMETER.y)
    const [words] = box.children[1].children
    words.fill = ink
    words.string = `${String(Math.round(inside.model.surfaceTemperatureCelsiusProperty.value)).replace('-', '\u2212')} °C`
    box.setScaleMagnitude(larger)
    box.right = THERMOMETER.x - 20
    box.centerY = THERMOMETER.y
  },
}

export const greenhouseEffect: Simulation = {
  title: 'Greenhouse Effect',
  file: { version: '1.3.9', sha256: '5b842c5ea7063f67c3716958ddba7109e58af714c73ed9831309bf52309807d2' },
  about: ['climate', 'greenhouse', 'global warming', 'carbon dioxide', 'atmosphere'],
  shows: 'sunlight coming in and infrared going out, and how greenhouse gases change the temperature',
  screens: {
    air: {
      n: 3, title: 'Layer Model',
      opens: 'the ground in sunlight under one layer of air, with dots of light going up and down. Nothing on it says what they are, so copy this step: "Yellow is sunlight, red is heat (infrared) from the ground. Half of what the air takes in comes back down." The other half goes up. Pull the layer thicker to take in more, or type how much',
      stage: blanket, starts: { 'takes-in': 20 },
      set: {
        'takes-in': count(LEAST, 100, 'the infrared the air takes in', (inside, percent) => {
          inside.model.layersInfraredAbsorbanceProperty.value = percent / 100
          if (!shines(inside)) settle(inside)
        }, { look: inside => Math.round(takesIn(inside)), unit: '%' }),
      },
      tells: {
        'sent-back': { ...measured(LEAST / 2, 50, 'the infrared that is sent back down', inside => Math.round(takesIn(inside)) / 2, { unit: '%' }), misses: ({ 'sent-back': back }) => `Now ${back}% comes back down.` },
        temperature,
      },
    },
    waves: {
      n: 1, title: 'Waves',
      opens: 'a landscape with a thermometer and no sunlight yet. Press Start Sunlight, then slide the greenhouse gases up or down',
      set: { gases, sunlight },
      tells,
    },
    photons: {
      n: 2, title: 'Photons',
      opens: 'the same landscape with light as dots. Press Start Sunlight, then slide the greenhouse gases',
      set: { gases, sunlight },
      tells,
    },
  },
}
