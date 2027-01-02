import { count, isSo, list, oneOf, type Inside, type LinePart, type Simulation, type Stage } from '../../../core/simulation/define.js'

/** Each has a number over 1 in it, and none over 7. The first three go by the name PhET gives them. */
const REACTIONS: Readonly<Record<string, string>> = {
  ammonia: 'N2 + H2 > NH3', water: 'H2O > H2 + O2', methane: 'CH4 + O2 > CO2 + H2O',
  ...Object.fromEntries([
    'H2 + O2 > H2O', 'H2 + F2 > HF', 'C + O2 > CO', 'C + S > CS2', 'N2 + O2 > N2O', 'P4 + H2 > PH3', 'P4 + F2 > PF3',
    'HCl > H2 + Cl2', 'NO2 > NO + O2', 'SO3 > SO2 + O2', 'NH3 > N2 + H2',
    'C2H4 + O2 > CO2 + H2O', 'C2H6 + O2 > CO2 + H2O', 'C2H2 + O2 > CO2 + H2O', 'C2H5OH + O2 > CO2 + H2O',
    'CS2 + O2 > CO2 + SO2', 'NH3 + O2 > N2 + H2O', 'NH3 + O2 > NO + H2O', 'SO2 + H2 > H2S + H2O',
  ].map(one => [one.replace('>', '->'), one])),
}
const MOST = 7
const PLACES = ['first', 'second', 'third', 'fourth'] as const
const sidesOf = (reaction: unknown) => (REACTIONS[String(reaction)] ?? REACTIONS.ammonia!).split(' > ').map(side => side.split(' + ')) as [string[], string[]]

const plain = (symbol: string) => symbol.replace(/<\/?sub>/g, '')
const sides = ({ model }: Inside): Inside['model'][][] => { const { reactants, products } = model.equationProperty.value; return [reactants, products] }
const terms = (inside: Inside) => sides(inside).flat()
const writtenAs = ({ reactants, products }: Inside['model']) => [reactants, products].map(side => side.map(({ molecule }: Inside['model']) => plain(molecule.symbol)).join(' + ')).join(' > ')
/** PhET's first screen offers three. All the others are made by its game. */
function theirs({ model, names }: Inside, reaction: string): Inside['model'] {
  const known = model.choices.map(({ equation }: Inside['model']) => equation).find((one: Inside['model']) => writtenAs(one) === reaction)
  if (known) return known
  const { SynthesisEquation, DecompositionEquation, DisplacementEquation } = names.balancingChemicalEquations
  for (const kind of [SynthesisEquation, DecompositionEquation, DisplacementEquation]) for (const [name, make] of Object.entries(kind)) {
    if (!name.startsWith('create')) continue
    const made = (make as () => Inside['model'])()
    if (writtenAs(made) === reaction) return made
  }
  throw new Error(`PhET has no reaction "${reaction}".`)
}

/** How many of each atom stand on a side: NH3 twice is 2 N and 6 H. */
function atomsIn(side: string[], numbers: number[]) {
  const many = new Map<string, number>()
  side.forEach((formula, i) => { for (const [, atom, times] of formula.matchAll(/([A-Z][a-z]?)(\d*)/g)) many.set(atom!, (many.get(atom!) ?? 0) + Number(times || 1) * numbers[i]!) })
  return many
}
const NAMES: Readonly<Record<string, string>> = { H: 'hydrogen', C: 'carbon', N: 'nitrogen', O: 'oxygen', F: 'fluorine', P: 'phosphorus', S: 'sulfur', Cl: 'chlorine' }
const atoms = (many: number, atom: string) => `${many} ${NAMES[atom]} ${many === 1 ? 'atom' : 'atoms'}`
/** Names the first atom that is not the same on both sides, which is where to look next. */
function uneven(now: Readonly<Record<string, unknown>>): string | undefined {
  const [left, right] = sidesOf(now.reaction), numbers = PLACES.map(name => Number(now[name] ?? 0))
  const before = atomsIn(left, numbers), after = atomsIn(right, numbers.slice(left.length))
  for (const [atom, many] of before) if (many !== after.get(atom)) return `There ${many === 1 ? 'is' : 'are'} ${atoms(many, atom)} on the left and ${after.get(atom) ?? 0} on the right.`
  return [...before.values()].includes(0) ? 'A reaction needs at least one of each.' : undefined
}

const numberOf = (place: number) => count(0, MOST, `the number in front of the ${PLACES[place]} formula`, (inside, to) => {
  const term = terms(inside)[place]
  if (term) term.userCoefficientProperty.value = to
}, { look: inside => terms(inside)[place]?.userCoefficientProperty.value ?? null })

const ARROW = 40
const ROW = 60
const ROWS = 4
/** More than this of one molecule stand two beside each other, and all are smaller. */
const IN_ONE = 4
const SIZE = { one: 1.7, two: 0.74 }
/** Room for a number and its formula, so a long one such as C2H5OH has more. */
const wideFor = (formula: string) => 46 + [...formula].reduce((wide, letter) => wide + (/\d/.test(letter) ? 8 : 12), 0)
const boxes = ({ view }: Inside): Inside['view'][] => view.children[0].children.slice(0, 2)
/** PhET's blue for nitrogen and its red for oxygen are as loud as a screen can make them, and every atom ends in black. */
const CALM: Readonly<Record<string, string>> = { '0 0 255': '#4a74f5', '255 85 0': '#f0604d', '178 178 178': '#8a909c' }
const calmed = new WeakSet<object>()
function calm(node: Inside['view'], Color: Inside['model']) {
  if (calmed.has(node)) return
  calmed.add(node)
  const atom = (part: Inside['view']) => {
    const { fill } = part
    if (fill?.stops) {
      const theirs = Color.toColor(fill.stops[1].color), ours = Color.toColor(CALM[`${theirs.r} ${theirs.g} ${theirs.b}`] ?? theirs)
      const ball = new fill.constructor(fill.start.x, fill.start.y, fill.startRadius, fill.end.x, fill.end.y, fill.endRadius)
      part.fill = ball.addColorStop(0, 'white').addColorStop(0.5, ours).addColorStop(1, ours.darkerColor(0.55))
      part.stroke = ours.darkerColor(0.5)
    }
    part.children.forEach(atom)
  }
  atom(node)
}

/** PhET's molecules, each kind over its own formula, and the equation under them is where the numbers are set. */
const molecules: Stage = {
  held: PLACES,
  lacks: ({ words }) => /\btools?\b|\bscales?\b|\bcharts?\b|smil|reset|radio|\bbox(es)?\b|\bbuttons?\b|\bslider|\bgame\b/i.test(words) || /Make Ammonia|Separate Water|Combust Methane/.test(words),
  shows: inside => boxes(inside).map(({ moleculesParent }) => moleculesParent),
  frame: inside => ({ left: 0, right: sides(inside).flat().reduce((wide, { molecule }) => wide + wideFor(plain(molecule.symbol)), ARROW), top: -ROWS * ROW - 12, bottom: 0 }),
  line: ({ reaction }) => {
    const [left, right] = sidesOf(reaction)
    const side = (formulas: string[], from: number): LinePart[] => formulas.map((formula, i) => ({ name: PLACES[from + i]!, formula, wide: wideFor(formula), joined: i > 0 }))
    return [...side(left, 0), { sign: '→', wide: ARROW }, ...side(right, left.length)]
  },
  dress: inside => {
    const { view } = inside, { constructor: Point } = view.translation, { minX, maxX } = view.visibleBoundsProperty.value
    const many = Math.max(...terms(inside).map(term => term.userCoefficientProperty.value)) > IN_ONE
    const { left, right } = molecules.frame(inside), stretch = (maxX - minX) / (right - left)
    let at = minX
    sides(inside).forEach((side, i) => {
      const box = boxes(inside)[i]!, parent = box.moleculesParent
      for (let up = parent.parent; up && up !== box; up = up.parent) { up.clipArea = null; if (up.fill) up.fill = null; if (up.stroke) up.stroke = null }
      const origin = view.globalToLocalPoint(parent.localToGlobalPoint(new Point(0, 0)))
      for (const { molecule } of side) {
        const wide = wideFor(plain(molecule.symbol)), middle = at + wide * stretch / 2 - origin.x
        ;(box.termNodes[molecule.symbol] ?? []).forEach((node: Inside['view'], n: number) => {
          calm(node, inside.names.scenery.Color)
          node.setScaleMagnitude(many ? SIZE.two : SIZE.one)
          const beside = many ? (n % 2 ? 1 : -1) * wide / 4 : 0
          node.center = new Point(middle + beside, -(Math.floor(many ? n / 2 : n) + 0.5) * ROW - origin.y)
        })
        at += wide * stretch
      }
      at += ARROW * stretch
    })
  },
}

export const balancingChemicalEquations: Simulation = {
  title: 'Balancing Chemical Equations',
  file: { version: '1.2.26', sha256: '47e463dc6f43f779f0d75f185ba23ad2cb572113ca34660697731a760cba712b' },
  about: ['balancing', 'balanced', 'chemical equation', 'conservation of mass'],
  shows: 'the molecules on both sides of a reaction, as the numbers in front of them change',
  screens: {
    introduction: {
      n: 1, title: 'Introduction',
      opens: 'the molecules of one reaction, with its equation under them and every number 1. The learner changes the numbers in the equation',
      stage: molecules, starts: { reaction: 'ammonia', numbers: [1, 1, 1, 1] },
      set: {
        reaction: oneOf(Object.fromEntries(Object.keys(REACTIONS).map(name => [name, name])), 'the reaction (ammonia is N2 + H2 -> NH3, water is H2O -> H2 + O2, methane is CH4 + O2 -> CO2 + H2O)', (inside, name) => { inside.model.equationProperty.value = theirs(inside, REACTIONS[name]!) }, ({ model }) => { const now = writtenAs(model.equationProperty.value); return Object.keys(REACTIONS).find(name => REACTIONS[name] === now) ?? null }),
        numbers: list(0, MOST, 4, 'the numbers in front, from left to right', (inside, numbers) => {
          for (const [i, one] of terms(inside).entries()) one.userCoefficientProperty.value = numbers[i] ?? 0
        }),
        first: numberOf(0), second: numberOf(1), third: numberOf(2), fourth: numberOf(3),
      },
      tells: {
        balanced: { ...isSo('the equation is balanced', ({ model }) => model.equationProperty.value.balancedProperty.value), misses: uneven },
        lowest: { ...isSo('the equation is balanced with the smallest whole numbers', ({ model }) => model.equationProperty.value.balancedAndSimplified), misses: now => uneven(now) ?? 'It is balanced, and smaller whole numbers do it too.' },
      },
      solve: inside => { for (const term of terms(inside)) term.userCoefficientProperty.value = term.balancedCoefficient },
    },
  },
}
