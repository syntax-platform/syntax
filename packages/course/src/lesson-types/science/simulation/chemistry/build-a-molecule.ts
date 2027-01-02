import { count, counted, oneOf, type Inside, type Simulation, type Stage, type Thing } from '../../../core/simulation/define.js'

/** The atoms that can lie on the table, in the order of their rows. */
const ATOMS = { oxygen: 'O', carbon: 'C', nitrogen: 'N', chlorine: 'Cl', hydrogen: 'H' } as const
type Atom = keyof typeof ATOMS
const NAMES = Object.keys(ATOMS) as Atom[]
/** What can be asked for: the atom in its middle, and those around it. */
const MOLECULES: Readonly<Record<string, { middle: Atom; around: Atom; many: number }>> = {
  water: { middle: 'oxygen', around: 'hydrogen', many: 2 },
  'carbon dioxide': { middle: 'carbon', around: 'oxygen', many: 2 },
  'carbon monoxide': { middle: 'carbon', around: 'oxygen', many: 1 },
  methane: { middle: 'carbon', around: 'hydrogen', many: 4 },
  ammonia: { middle: 'nitrogen', around: 'hydrogen', many: 3 },
  'hydrogen chloride': { middle: 'chlorine', around: 'hydrogen', many: 1 },
  'carbon tetrachloride': { middle: 'carbon', around: 'chlorine', many: 4 },
  hydrogen: { middle: 'hydrogen', around: 'hydrogen', many: 1 },
  oxygen: { middle: 'oxygen', around: 'oxygen', many: 1 },
  nitrogen: { middle: 'nitrogen', around: 'nitrogen', many: 1 },
  chlorine: { middle: 'chlorine', around: 'chlorine', many: 1 },
}
const needs = (name: string, atom: Atom) => { const { middle, around, many } = MOLECULES[name]!; return (middle === atom ? 1 : 0) + (around === atom ? many : 0) }
/** As many as fit side by side. Hydrogen is half as wide. */
const MOST = 8
const MOST_WIDE = 5

/** The middle of the table on PhET's screen, and how much of it is always seen. */
const TABLE = { x: 380, y: 210, wide: 320, high: 290 }
/** Far enough that what is put between two atoms is beside one of them. */
const APART = 100
const SIDE = 12
const asked = new WeakMap<object, Partial<Record<Atom, number>>>()
const tables = new WeakMap<object, Inside['model']>()
/** The atoms the lesson asks for, loose on a table. PhET keeps them in buckets, a few kinds on each page. */
function tableOf({ model, names }: Inside): Inside['model'] {
  const has = tables.get(model)
  if (has) return has
  const { BAMBucket, Kit, KitCollection, CollectionLayout, BAMConstants: { MODEL_VIEW_TRANSFORM: onScreen } } = names.buildAMolecule, { Element } = names.nitroglycerin
  const rows = NAMES.flatMap(name => { const many = asked.get(model)?.[name] ?? 0; return many ? [BAMBucket.createAutoSized(model.stepEmitter, Element[ATOMS[name]], many)] : [] })
  const kit = new Kit(new CollectionLayout(false), rows), collection = new KitCollection()
  tables.set(model, kit)
  collection.addKit(kit)
  collection.currentKitProperty.value = kit
  model.addCollection(collection)
  rows.forEach((row, i) => {
    const atoms = [...row.getParticleList()], { constructor: Point } = atoms[0].positionProperty.value
    atoms.forEach((atom, n) => {
      const at = new Point(TABLE.x + (n + 0.5 - atoms.length / 2) * Math.min(APART, TABLE.wide / atoms.length), TABLE.y + (i + 0.5 - rows.length / 2) * TABLE.high / rows.length)
      row.removeParticle(atom)
      kit.atomsInPlayArea.push(atom)
      atom.setPositionAndDestination(onScreen.viewToModelPosition(at))
    })
  })
  // PhET shows a small dot to cut with. Here the tap cuts, once PhET is done with letting go of it.
  kit.selectedAtomProperty.link((atom: Inside['model']) => { if (atom) setTimeout(() => { cutLoose(kit, atom); kit.selectedAtomProperty.value = null }) })
  return kit
}
function cutLoose(kit: Inside['model'], atom: Inside['model']) {
  for (const { a, b } of [...kit.getMolecule(atom).bonds]) if (a === atom || b === atom) kit.breakBond(a, b)
}
const SIDES = ['WEST', 'EAST', 'NORTH', 'SOUTH']
/** The angle between the two hydrogen atoms of water, in degrees. */
const WATER = 104.5
/** PhET joins atoms only at right angles. Both arms swing to where they really are, each as far as the other, and down where the three
 *  stand in one line. */
function bend(kit: Inside['model'], still: boolean) {
  for (const { atoms, bonds } of kit.molecules) {
    const middle = atoms.find((one: Inside['model']) => one.element.symbol === ATOMS.oxygen), arms = atoms.filter((one: Inside['model']) => one.element.symbol === ATOMS.hydrogen)
    if (atoms.length !== 3 || arms.length !== 2 || bonds.length !== 2 || !middle) continue
    const from = middle.destinationProperty.value, { constructor: Point } = from
    const ways = arms.map((arm: Inside['model']) => arm.destinationProperty.value.minus(from))
    const between = ways[0].normalized().plus(ways[1].normalized()), half = WATER / 2 * Math.PI / 180
    const down = between.magnitude > 0.1 ? between.angle : -Math.PI / 2
    arms.forEach((arm: Inside['model'], i: number) => {
      const side = Math.sign(Math.sin(ways[i].angle - down)) || (i ? 1 : -1), angle = down + side * half, far = ways[i].magnitude
      const to = from.plus(new Point(Math.cos(angle) * far, Math.sin(angle) * far))
      if (still) arm.setPositionAndDestination(to)
      else arm.destinationProperty.value = to
    })
  }
}
/** As many as are asked for, one under the other, with the other atoms moved out of their way. */
function build(inside: Inside, name: string, many: number) {
  const { names } = inside, kit = tableOf(inside), { BAMConstants: { MODEL_VIEW_TRANSFORM: onScreen }, Direction } = names.buildAMolecule
  const { middle, around, many: arms } = MOLECULES[name]!
  const loose = (atom: Atom, but?: Inside['model']) => kit.atoms.find((one: Inside['model']) => one !== but && one.element.symbol === ATOMS[atom] && kit.getMolecule(one).atoms.length === 1)
  for (let i = 0; i < many; i++) {
    const first = loose(middle), { constructor: Point } = first.positionProperty.value
    first.setPositionAndDestination(onScreen.viewToModelPosition(new Point(TABLE.x, TABLE.y + (i + 0.5 - many / 2) * TABLE.high / many)))
    for (const side of SIDES.slice(0, arms)) {
      const way = Direction[side]
      const next = loose(around, first)
      next.setPositionAndDestination(first.positionProperty.value.plus(way.vector.times(first.covalentRadius + next.covalentRadius)))
      kit.bond(first, way, next)
    }
  }
  bend(kit, true)
  kit.separateMoleculeDestinations()
}

/** What the largest molecule on the table is called, or its formula where it has no name here. Of two, it is the last one made. */
function made(inside: Inside): { name: string; many: number } | null {
  const { MoleculeList } = inside.names.buildAMolecule
  const whole = tableOf(inside).molecules.filter((one: Inside['model']) => one.atoms.length > 1)
  if (!whole.length) return null
  const nameOf = (one: Inside['model']): string => {
    // PhET says "molecular oxygen" for O2.
    const name = MoleculeList.getMasterInstance().findMatchingCompleteMolecule(one)?.commonName.replace(/^molecular /, '')
    return name in MOLECULES ? name : one.getGeneralFormula()
  }
  const largest = whole.reduce((most: Inside['model'], one: Inside['model']) => (one.atoms.length >= most.atoms.length ? one : most)), name = nameOf(largest)
  return { name, many: whole.filter((one: Inside['model']) => nameOf(one) === name).length }
}
const SMALL = '₀₁₂₃₄₅₆₇₈₉'
const molecule: Thing = {
  ...oneOf(Object.fromEntries(Object.keys(MOLECULES).map(name => [name, name])), 'the largest molecule on the table'),
  look: inside => made(inside)?.name ?? null,
  misses: ({ molecule }) => (typeof molecule === 'string' ? `You have built ${molecule.replace(/\d/g, digit => SMALL[Number(digit)]!)}.` : 'No atoms are joined yet.'),
  never: (set, { molecule, many }) => {
    const name = String(molecule), times = typeof many === 'number' ? many : 1
    const short = name in MOLECULES && NAMES.find(atom => needs(name, atom) * times > Number(set[atom] ?? 0))
    return short ? `The table has too few ${short} atoms for that much ${name}. Put at least ${needs(name, short) * times} in "set".` : undefined
  },
} as Thing

/** The atoms, as large as they can be with all of them in the picture. */
const table: Stage = {
  held: [],
  shows: inside => { tableOf(inside); return [inside.view.kitPlayAreaNode.atomLayer] },
  frame: () => ({ left: TABLE.x - TABLE.wide / 2, right: TABLE.x + TABLE.wide / 2, top: TABLE.y - TABLE.high / 2, bottom: TABLE.y + TABLE.high / 2 }),
  carries: {
    called: 'atoms',
    all: inside => tableOf(inside).atoms,
    named: (inside, atom) => {
      const { element: { symbol } } = atom, { bonds } = tableOf(inside).getMolecule(atom), nameOf = (one: Inside['model']) => NAMES.find(name => ATOMS[name] === one.element.symbol)
      const to = bonds.flatMap(({ a, b }: Inside['model']) => (a === atom ? [nameOf(b)] : b === atom ? [nameOf(a)] : []))
      return `${NAMES.find(name => ATOMS[name] === symbol)} atom${to.length ? ` joined to ${to.join(' and ')}` : ''}`.replace(/^./, letter => letter.toUpperCase())
    },
    at: ({ names }, atom) => {
      const { MODEL_VIEW_TRANSFORM: onScreen } = names.buildAMolecule.BAMConstants, { x, y } = onScreen.modelToViewPosition(atom.positionProperty.value)
      return { x, y, size: onScreen.modelToViewDeltaX(atom.covalentRadius) }
    },
    move: (inside, atom, { x, y }) => {
      const { constructor: Point } = atom.positionProperty.value, by = inside.names.buildAMolecule.BAMConstants.MODEL_VIEW_TRANSFORM.viewToModelDelta(new Point(x, y))
      for (const one of tableOf(inside).getMolecule(atom).atoms) one.setPositionAndDestination(one.positionProperty.value.plus(by))
    },
    drop: (inside, atom) => tableOf(inside).atomDropped(atom, false),
    loose: (inside, atom) => cutLoose(tableOf(inside), atom),
  },
  right: (inside, still) => bend(tableOf(inside), still),
  dress: (inside, _, px) => {
    const { view, names } = inside, { MODEL_VIEW_TRANSFORM: onScreen } = names.buildAMolecule.BAMConstants, seen = view.visibleBoundsProperty.value.eroded(SIDE * px)
    // Nothing is put away in a bucket, and nothing can be lost past an edge.
    const all = onScreen.viewToModelBounds(seen)
    tableOf(inside).collectionLayout.availablePlayAreaBounds = all
    view.atomDragBounds = all
    view.mappedKitCollectionBounds = seen.constructor.NOTHING
  },
}

const made10 = counted(0, 10, 'the number of molecules in the boxes', ({ model }) =>
  model.currentCollectionProperty.value.collectionBoxes.reduce((all: number, box: Inside['model']) => all + box.quantityProperty.value, 0))

export const buildAMolecule: Simulation = {
  title: 'Build a Molecule',
  file: { version: '1.0.23', sha256: '9796baf83e895997913c4b34355e29da562e01fee01603ef76eb1fa57d6f37a9' },
  about: ['molecule', 'molecular', 'compound', 'covalent', 'chemical formula', 'chemical reaction', 'conservation of mass'],
  shows: 'atoms joining into the molecules a formula names',
  screens: {
    table: {
      n: 3, title: 'Larger Molecules',
      opens: 'loose atoms on a table, as many of each as "set" says. Drag atoms together and they join where a real molecule can be. Tap a joined atom to cut it loose',
      stage: table, starts: { carbon: 1, oxygen: 3, hydrogen: 2 },
      set: Object.fromEntries(NAMES.map(name => [name, count(0, name === 'hydrogen' ? MOST : MOST_WIDE, `the ${name} atoms on the table`, ({ model }, many) => { asked.set(model, { ...asked.get(model), [name]: many }) })])),
      tells: { molecule, many: { ...counted(1, MOST, 'the number of them', inside => made(inside)?.many ?? 0), misses: ({ many }) => `You have built ${many}.` } },
      solve: (inside, { molecule, many }) => { if (String(molecule) in MOLECULES) build(inside, String(molecule), typeof many === 'number' ? many : 1) },
    },
    single: {
      n: 1, title: 'Single',
      opens: 'hydrogen and oxygen atoms in bowls, and five molecules to make, water first. Drag atoms together, then the molecule into its box',
      tells: { made: made10 },
    },
    multiple: {
      n: 2, title: 'Multiple',
      opens: 'atoms in bowls and goals of several molecules, two carbon dioxide first. Drag atoms together, then each molecule into its box',
      tells: { made: made10 },
    },
  },
}
