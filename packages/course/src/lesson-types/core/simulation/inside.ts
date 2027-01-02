// Runs inside the frame, at the end of PhET's own file, and sets the simulation the way the lesson asks. It is told by the
// address, after the #, `{"set":{…},"hide":[…],"goal":{…},"shown":true}`, and does only what the simulation's own file names, so an address from
// anybody else can do no more than a hand on the screen. After that it says when somebody takes hold of the simulation, and
// what the things a goal can ask for are, each time Syntax asks. scripts/simulations.mjs puts it there.
import { fitted, widened, WIDEST, type View } from './fit.js'
import { COLOURS, readingsOf, type Colours, type Point, type Inside, type Screen, type Simulation, type Stage, type Thing } from './define.js'
import { meets, type Reading, type Wanted } from './goal.js'
import { inWholes, followsFrom, needsDecimals, placesFor, settle, slides, controlsIn } from './steady.js'

declare const phet: any
type Program = Inside['model']
/** False from when something is changed until it is checked. Once it is right there is nothing left to give away. */
let checked = true, solved = false

const plain = (words: unknown): string => String(words ?? '').replace(/[\u202a-\u202e]/g, '').replace(/<[^>]*>/g, '').trim()
const nameOf = (value: Program): string => plain(value?.tandemName ?? value?.name?.value ?? value?.name ?? value)

function insideOf(model: Program, view: Program, goal: Asked['goal']): Inside {
  const parts: Inside['parts'] = test => {
    const found: Program[] = []
    const look = (part: Program) => { if (test(part)) found.push(part); part.children?.forEach(look) }
    look(view)
    return found
  }
  const wordsIn = (part: Program): string => {
    const words: string[] = []
    const look = (one: Program) => { const said = one.string ?? one.text; if (typeof said === 'string') words.push(plain(said)); else one.children?.forEach(look) }
    look(part)
    return words.join(' ')
  }
  return {
    model, view, parts, names: phet, seen: name => solved || checked || !(name in goal),
    panel: (...words) => parts(part => part !== view && words.every(word => wordsIn(part).includes(word))).sort((a, b) => wordsIn(a).length - wordsIn(b).length || b.width * b.height - a.width * a.height)[0],
    tick: (label, on) => {
      const boxes = parts(part => 'disposeCheckbox' in part && wordsIn(part) === label)
      if (!boxes.length) throw new Error(`No box says "${label}".`)
      for (const box of boxes) {
        if (box.checkedNode.visible !== on) box.inputListeners.find((listener: Program) => listener.fire).fire(null)
      }
    },
    choose: (property, name) => {
      const value = property.validValues?.find((one: Program) => nameOf(one) === name)
      if (value === undefined) throw new Error(`There is no "${name}". There is: ${property.validValues?.map(nameOf).join(', ')}.`)
      property.value = value
    },
  }
}

/** `shown`: it opens at the goal, for somebody who is shown the answer. */
interface Asked { set?: Record<string, unknown>; hide?: string[]; goal: Record<string, Wanted>; shown?: boolean }

function arrange({ set: asked, hide = [] }: Asked, screen: Screen, inside: Inside) {
  const set: Record<string, unknown> = { ...screen.starts, ...asked }
  const each = (name: string, act: () => void) => {
    try { act() } catch (error) { console.error(`Syntax could not set "${name}".`, error) }
  }
  for (const [name, setting] of Object.entries(screen.set ?? {})) if (name in set) each(name, () => setting.put?.(inside, set[name] as never))
  for (const name of hide) each(name, () => { for (const part of [screen.hide![name]!.find(inside)].flat()) part.visible = false })
}

/** All that a thing could be set to. None where that is too many to try. */
function everyValue(thing: Thing): unknown[] {
  if (thing.kind === 'switch') return [true, false]
  if (thing.kind === 'choice') return [...thing.of]
  if (thing.kind === 'sum') return []
  const size = thing.to - thing.from + 1
  const upTo = (many: number) => Array.from({ length: many }, (_, i) => i)
  if (thing.kind === 'list') return size ** thing.most > 1000 ? [] : upTo(size ** thing.most).map(n => upTo(thing.most).map(place => thing.from + Math.floor(n / size ** place) % size))
  return thing.whole ? upTo(size).map(i => thing.from + i) : upTo(201).map(i => thing.from + (thing.to - thing.from) * i / 200)
}
const TRYING_MS = 1500

/** Sets it so that it shows the goal: what can be set as it is asked for, then one more setting, whichever gets there: what a hand moves first, a number before a material, and nothing the lesson has hidden. What
 *  only a hand can do stays undone. */
function reach(goal: Record<string, Wanted>, { set: opened = {}, hide = [] }: Asked, screen: Screen, inside: Inside) {
  const until = performance.now() + TRYING_MS
  const readings = readingsOf(screen)
  const settings = Object.entries(screen.set ?? {}).filter(([, { put }]) => put)
  const put = (thing: Thing, value: unknown) => thing.put!(inside, value as never)
  for (const [name, thing] of settings) {
    const wanted = goal[name]
    if (wanted === undefined) continue
    const middle = typeof wanted === 'object' ? ((wanted.from ?? wanted.to!) + (wanted.to ?? wanted.from!)) / 2 : wanted
    put(thing, thing.kind === 'number' && thing.whole ? Math.round(middle as number) : middle)
  }
  /** How far off it is, all together. Endless where one thing is not met. */
  const off = () => Object.entries(goal).reduce((far, [name, wanted]) => {
    const now = readings[name]!.look!(inside) as Reading
    return !meets(readings[name]!, wanted, now) ? Infinity : typeof wanted === 'number' ? far + Math.abs(wanted - (now as number)) : far
  }, 0)
  if (off() < Infinity) return
  screen.solve?.(inside, goal)
  if (off() < Infinity) return
  const hidden = new Set(hide.flatMap(name => screen.hide![name]!.holds ?? [])), after = followsFrom(screen, goal)
  const first = ([name, { kind }]: readonly [string, Thing]) => (screen.stage?.held.includes(name) ? -1 : kind === 'number' ? 0 : kind === 'list' ? 1 : 2)
  for (const [name, thing] of settings.filter(([name]) => !(name in goal) && !hidden.has(name)).sort((a, b) => first(a) - first(b))) {
    const was = thing.look ? thing.look(inside) : opened[name]
    let best = { far: Infinity, value: was as unknown }
    for (const value of everyValue(thing)) {
      if (performance.now() > until) break
      put(thing, value)
      const far = off()
      if (far < best.far) best = { far, value }
    }
    if (best.value !== undefined && best.value !== null) put(thing, best.value)
    if (best.far < Infinity) {
      if (after && slides(thing)) settle(inside, thing, after.thing, after.places)
      return
    }
  }
}

/** PhET reads every message as JSON, so this is it. */
const LOOK = '{"syntax":"look"}'
/** And how what was typed or chosen begins, and the colours of the page. */
const PUT = '{"syntax":"put"'
const WEAR = '{"syntax":"wear"'
/** Tab only goes past. */
const PASSES = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta'])
/** The page it stands in can be at any address, and nothing that is said here is a secret. */
const tell = (said: object) => parent.postMessage(JSON.stringify(said), '*')

/** Drawn just before the next frame is, so nobody sees a number between two that it clicks to. */
function keepSteady(asked: Asked, screen: Screen, inside: Inside, display: Program, dress?: () => void) {
  const { goal } = asked
  const hands = Object.entries(screen.set ?? {}).flatMap(([name, thing]) => (slides(thing) ? [{ name, thing, stood: thing.look!(inside) }] : []))
  const after = followsFrom(screen, goal), controls = controlsIn(screen, asked), whole = !needsDecimals(goal)
  let said = ''
  /** Whatever changed it: a hand, PhET itself, or what was typed. */
  const say = () => {
    const now = JSON.stringify({ syntax: 'at', at: Object.fromEntries(controls.map(name => [name, screen.set![name]!.look?.(inside) ?? null])) })
    if (now !== said) parent.postMessage(said = now, '*')
  }
  let held = false
  const hold = (is: boolean) => () => { held = is }
  addEventListener('pointerdown', hold(true), true)
  // The last move of a hand is drawn after it has let go.
  for (const gone of ['pointerup', 'pointercancel']) addEventListener(gone, () => setTimeout(hold(false), 50), true)
  const steady = () => {
    for (const hand of hands) {
      const now = hand.thing.look!(inside)
      if (now === hand.stood) continue
      if (held) checked = false
      if (held && hand.name in goal) settle(inside, hand.thing, hand.thing, placesFor(hand.name, goal))
      else if (held && hand.thing.whole) settle(inside, hand.thing, after?.thing, after?.places ?? 0)
      hand.stood = hand.thing.look!(inside)
    }
    if (controls.length) say()
    const written = whole ? screen.numbers?.(inside) ?? [] : []
    if (!written.length) return
    const read = Object.values(readingsOf(screen)).map(({ look }) => look!(inside))
    for (const words of written) {
      const said = words.string ?? words.text, short = inWholes(String(said), read)
      if (said !== short) words['string' in words ? 'string' : 'text'] = short
    }
  }
  const draw = display.updateDisplay
  display.updateDisplay = function (...all: unknown[]) {
    try { steady(); dress?.() } catch (error) { console.error('Syntax could not steady it.', error) }
    return draw.apply(this, all)
  }
  if (!controls.length) return
  say()
  addEventListener('message', ({ source, data }) => {
    if (source !== parent || typeof data !== 'string' || !data.startsWith(PUT)) return
    const { name, to } = JSON.parse(data), thing = controls.includes(name) ? screen.set![name]! : undefined
    if (thing?.kind === 'number' && typeof to === 'number' && to >= thing.from && to <= thing.to) thing.put!(inside, to)
    else if (thing?.kind === 'choice' && thing.of.includes(to)) thing.put!(inside, to)
    else return
    checked = false
    say()
    tell({ syntax: 'touched' })
  })
}

const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function answerFor(screen: Screen, inside: Inside, { goal }: Asked) {
  const readings = readingsOf(screen)
  addEventListener('message', ({ source, data }) => {
    if (source !== parent || data !== LOOK) return
    checked = true
    const now = Object.fromEntries(Object.entries(readings).map(([name, { look }]) => {
      try { return [name, look!(inside)] } catch (error) { console.error(`Syntax could not read "${name}".`, error); return [name, null] }
    }))
    if (!solved && Object.entries(goal).every(([name, wanted]) => meets(readings[name]!, wanted, now[name] as Reading))) {
      solved = true
      screen.stage?.right?.(inside, lessMotion())
    }
    tell({ syntax: 'now', now })
  })
  addEventListener('pointerdown', () => tell({ syntax: 'touched' }), true)
  addEventListener('keydown', ({ key }) => { if (!PASSES.has(key)) tell({ syntax: 'touched' }) }, true)
}

/** The first words in PhET's bar are its name. */
const nameIn = (part: Program): Program => (typeof (part.string ?? part.text) === 'string' ? part : (part.children ?? []).reduce((found: Program, child: Program) => found ?? nameIn(child), undefined))

/** How soon the picture is most of the way to where it goes. */
const EASES_MS = 70

/** How far one press of an arrow goes, in pixels of the page. */
const PACE = 12
const ARROWS: Readonly<Record<string, Point>> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } }
/** The keyboard does what a hand does, with a ring around the one that it moves. */
function byKeys({ carries }: Stage & { carries: NonNullable<Stage['carries']> }, inside: Inside) {
  const { body } = document, { Circle } = inside.names.scenery, ring = new Circle(1, { pickable: false, visible: false })
  inside.view.addChild(ring)
  let n = 0, px = 1, moved = false
  const one = () => { const all = carries.all(inside); return all[n % all.length] }
  const say = () => body.setAttribute('aria-label', `${carries.named(inside, one())}. Arrows move it, Space goes to the next of the ${carries.called}, Backspace takes it loose.`)
  body.tabIndex = 0
  body.setAttribute('role', 'application')
  body.style.outline = 'none'
  say()
  const drop = () => { if (moved) carries.drop(inside, one()); moved = false; say() }
  addEventListener('keydown', event => {
    const way = ARROWS[event.key]
    if (way) { carries.move(inside, one(), { x: way.x * PACE * px, y: way.y * PACE * px }); moved = true }
    else if (event.key === ' ' || event.key === 'Enter') { drop(); n += event.shiftKey ? carries.all(inside).length - 1 : 1; say() }
    else if (event.key === 'Backspace' || event.key === 'Delete') { carries.loose(inside, one()); say() }
    else return
    ring.visible = true
    event.preventDefault()
  })
  addEventListener('keyup', ({ key }) => { if (ARROWS[key]) drop() })
  addEventListener('focus', () => { ring.visible = body.matches(':focus-visible') })
  addEventListener('blur', () => { drop(); ring.visible = false })
  addEventListener('pointerdown', () => { ring.visible = false }, true)
  return (ink: Program, now: number) => {
    px = now
    const { x, y, size } = carries.at(inside, one())
    ring.radius = size + 5 * px
    ring.stroke = ink
    ring.lineWidth = 2.5 * px
    ring.x = x
    ring.y = y
  }
}

/** The drawing alone, as large as the picture is. PhET lays its screen out again each time the window changes. */
function standAlone({ stage, set = {} }: Screen & { stage: Stage }, inside: Inside, sim: Program) {
  const { view } = inside, kept = new Set(stage.shows(inside))
  const gone: Program[] = []
  const leave = (part: Program): boolean => {
    if (kept.has(part)) return true
    const stays = (part.children ?? []).map((child: Program) => [child, leave(child)] as const)
    if (!stays.some(([, stay]: readonly [Program, boolean]) => stay)) return false
    for (const [child, stay] of stays) if (!stay) { child.visible = false; gone.push(child) }
    return true
  }
  leave(view)
  sim.navigationBar.visible = false
  const frame = stage.frame(inside)
  let px = 1, dress = () => {}, held = false, at: View | null = null, before = 0
  const { constructor: Bounds } = view.layoutBounds, { constructor: Matrix } = view.matrix
  const show = (next: View) => {
    at = next
    px = 1 / next.scale
    view.matrix = Matrix.rowMajor(next.scale, 0, next.x, 0, next.scale, next.y, 0, 0, 1)
    view.visibleBoundsProperty.value = view.parentToLocalBounds(new Bounds(0, 0, innerWidth, innerHeight))
  }
  const whole = () => fitted(frame, stage.reaches?.(inside), innerWidth, innerHeight)
  view.layout = () => show(whole())
  /** Under a hand it only opens wider, around the finger. Let go, it goes to what shows everything and no more. */
  const follow = () => {
    const now = performance.now(), gone = Math.min(now - before, 50)
    before = now
    if (!stage.reaches || !at) return
    const to = held && stage.grip ? widened(at, stage.grip(inside), stage.reaches(inside), fitted(frame, undefined, innerWidth, innerHeight).scale / WIDEST, innerWidth, innerHeight) : whole()
    const far = Math.max(Math.abs(to.x - at.x), Math.abs(to.y - at.y), Math.abs(to.scale / at.scale - 1) * innerWidth)
    if (far < 0.01) return
    const part = far < 0.5 || lessMotion() ? 1 : 1 - Math.exp(-gone / EASES_MS)
    show({ scale: at.scale + (to.scale - at.scale) * part, x: at.x + (to.x - at.x) * part, y: at.y + (to.y - at.y) * part })
  }
  addEventListener('pointerdown', () => { held = true }, true)
  if (stage.pulls) {
    const { name, holds, by } = stage.pulls, thing = set[name] as Thing & { kind: 'number' }
    const pointAt = ({ clientX, clientY }: PointerEvent) => ({ x: (clientX - at!.x) / at!.scale, y: (clientY - at!.y) / at!.scale })
    let taken: { id: number; from: number; point: { x: number; y: number } } | null = null
    addEventListener('pointerdown', event => {
      const point = pointAt(event)
      if (!taken && event.button === 0 && holds(inside, point)) taken = { id: event.pointerId, from: thing.look!(inside) as number, point }
    }, true)
    addEventListener('pointermove', event => {
      if (event.pointerId !== taken?.id) { if (event.pointerType === 'mouse' && !taken) document.body.style.cursor = holds(inside, pointAt(event)) ? 'grab' : ''; return }
      const { x, y } = pointAt(event)
      checked = false
      thing.put!(inside, Math.min(thing.to, Math.max(thing.from, by(taken.from, { x: x - taken.point.x, y: y - taken.point.y }))))
    }, true)
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, event => { if ((event as PointerEvent).pointerId === taken?.id) taken = null }, true)
  }
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { held = false }, true)
  const ring = stage.carries && byKeys({ ...stage, carries: stage.carries }, inside)
  view.layout()
  addEventListener('message', ({ source, data }) => {
    if (source !== parent || typeof data !== 'string' || !data.startsWith(WEAR)) return
    const { colours } = JSON.parse(data)
    if (!COLOURS.every(name => /^[#\w(), .%/]+$/.test(colours?.[name]))) return
    const { Color } = inside.names.scenery
    const ours = Object.fromEntries(COLOURS.map(name => [name, Color.toColor(colours[name])])) as Record<keyof Colours, Program>
    sim.screens.at(-1).backgroundColorProperty.value = ours.paper
    document.documentElement.style.background = document.body.style.background = colours.paper
    dress = () => { stage.dress?.(inside, ours, px); ring?.(ours.ink, px) }
  })
  tell({ syntax: 'stands' })
  // PhET shows some of them again by itself, such as its smiling face.
  return () => { for (const part of gone) if (part.visible) part.visible = false; follow(); dress() }
}

/** When it is whole, which is before it is first shown, and again each time its own Reset All is pressed. */
export function arrangeWhenReady(simulation: Simulation) {
  const asked = new URLSearchParams(location.search)
  const screen = Object.values(simulation.screens).find(({ n }) => String(n) === asked.get('screens'))
  const wanted = { goal: {}, ...JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}') } as Asked
  if (!screen) return
  const look = setInterval(() => {
    const sim = phet?.joist?.sim
    // The older ones do not say when they are whole. They are once the last screen is drawn.
    const at = sim?.screens?.at(-1)
    if (!at?._view || sim.isConstructionCompleteProperty?.value === false) return
    clearInterval(look)
    const inside = insideOf(at._model, at._view, wanted.goal)
    arrange(wanted, screen, inside)
    // Its name is over it already, and its credit stands in this place.
    nameIn(sim.navigationBar)?.setVisible(false)
    solved = !!wanted.shown
    if (wanted.shown) try { reach(wanted.goal, wanted, screen, inside) } catch (error) { console.error('Syntax could not show the answer.', error) }
    answerFor(screen, inside, wanted)
    keepSteady(wanted, screen, inside, sim.display, screen.stage && standAlone({ ...screen, stage: screen.stage }, inside, sim))
    for (const button of inside.parts(part => 'disposeResetAllButton' in part || 'disposeResetAllButton' in (part.parent ?? {}))) button.addListener?.(() => setTimeout(() => arrange(wanted, screen, inside)))
  }, 10)
  setTimeout(() => clearInterval(look), 60_000)
}
