import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import { formatUtcDayKey, parseLocalDayKey, type LessonFinishRecord } from './activityStore'
import type { SiteCourse } from './types'

export const FIXED_PREVIEW_TODAY = '2026-12-07'

interface SampleCourseBlueprint {
  id: string
  name: string
  subject: string
  author: string
  quietLine: string
  hue: CourseCoverHue
  art: CourseArtKind
  coverDescription: string
  lessons: ReadonlyArray<{ id: string; name: string }>
  inSampleLibrary: boolean
  completedCount: number
  lastOpenedOffsetMs: number | null
  addedOffsetMs: number
}

const SAMPLE_BASE_NOW = 1_765_000_000_000
const HOUR = 3_600_000
const DAY = 86_400_000

function makeLessons(prefix: string, titles: readonly string[]): ReadonlyArray<{ id: string; name: string }> {
  return titles.map((name, idx) => ({ id: `${prefix}-${idx + 1}`, name }))
}

/**
 * Forty invented sample courses used only when VITE_SYNTAX_SAMPLES=1 is set
 * (or in explicit test fixtures). Every course is marked isSample: true and
 * uses original names and geometric SVG covers drawn by CourseCover.
 *
 * Distribution: 37 in the sample Library (12 in progress, 13 not started,
 * 12 finished) across 8 subjects plus 3 available in Add (40 total), including
 * long titles so every Home and Library control, arrow, and state is visible.
 */
const SAMPLE_BLUEPRINTS: readonly SampleCourseBlueprint[] = [
  // ---- In progress (12) ----
  {
    id: 'sample-curves-and-motion',
    name: 'Curves in Motion',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Trace speed, slope, and bending paths visually.',
    hue: 'blue',
    art: 'arc',
    coverDescription: 'Parabolic arc with motion arrow on a blue grid',
    lessons: [
      { id: 'cm-1', name: 'Distance over time' },
      { id: 'cm-2', name: 'Average speed' },
      { id: 'cm-3', name: 'Steeper curves' },
      { id: 'cm-4', name: 'Turning points' },
      { id: 'cm-5', name: 'Area under a path' },
      { id: 'cm-6', name: 'Acceleration' },
      { id: 'cm-7', name: 'Curved trajectories' },
      { id: 'cm-8', name: 'Putting motion together' },
    ],
    inSampleLibrary: true,
    completedCount: 3,
    lastOpenedOffsetMs: 1 * HOUR,
    addedOffsetMs: 38 * DAY,
  },
  {
    id: 'sample-patterns-in-sound',
    name: 'Patterns in Sound',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'See how waves mix, echo, and form harmonies.',
    hue: 'teal',
    art: 'wave',
    coverDescription: 'Layered teal sine waves with bright peaks',
    lessons: [
      { id: 'ps-1', name: 'Vibrations and pitch' },
      { id: 'ps-2', name: 'Loudness and height' },
      { id: 'ps-3', name: 'Adding two waves' },
      { id: 'ps-4', name: 'Standing rhythms' },
      { id: 'ps-5', name: 'Overtones' },
      { id: 'ps-6', name: 'Echoes in a room' },
    ],
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 12 * HOUR,
    addedOffsetMs: 37 * DAY,
  },
  {
    id: 'sample-vector-fields-three-dimensions',
    name: 'Vector Fields, Flux, and Twisted Surfaces in Three Dimensions',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Follow arrows through space to measure flow and curl.',
    hue: 'indigo',
    art: 'slope',
    coverDescription: 'Indigo coordinate grid with rising vector slope',
    lessons: makeLessons('vf', [
      'Arrows at every point',
      'Flow along a curve',
      'Sources and sinks',
      'Flux across a net',
      'Swirl and curl',
      'Boundary shortcuts',
      'Curved shells',
    ]),
    inSampleLibrary: true,
    completedCount: 4,
    lastOpenedOffsetMs: 18 * HOUR,
    addedOffsetMs: 36 * DAY,
  },
  {
    id: 'sample-sorting-and-order',
    name: 'Sorting and Order',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Compare swaps, merges, and partitions step by step.',
    hue: 'violet',
    art: 'sort',
    coverDescription: 'Violet bars swapping into sorted heights',
    lessons: makeLessons('so', [
      'Why order matters',
      'Swapping neighbors',
      'Picking the smallest',
      'Splitting in halves',
      'Merging two lists',
      'Pivots and partitions',
      'Counting without comparisons',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 26 * HOUR,
    addedOffsetMs: 35 * DAY,
  },
  {
    id: 'sample-signals-and-noise',
    name: 'Signals and Noise',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Separate true patterns from random static in messy readings.',
    hue: 'amber',
    art: 'bars',
    coverDescription: 'Amber frequency bars rising above a baseline',
    lessons: makeLessons('sn', [
      'Spotting a trend',
      'Moving averages',
      'Outliers and spikes',
      'Sampling too slowly',
      'Smoothing without blurring',
      'Reading residuals',
    ]),
    inSampleLibrary: true,
    completedCount: 1,
    lastOpenedOffsetMs: 34 * HOUR,
    addedOffsetMs: 34 * DAY,
  },
  {
    id: 'sample-orbits-and-gravity',
    name: 'Orbits and Gravity',
    subject: 'Physics',
    author: 'Syntax',
    quietLine: 'Launch moons, bend paths, and balance pull with speed.',
    hue: 'sky',
    art: 'orbit',
    coverDescription: 'Sky blue orbital rings circling a bright core',
    lessons: makeLessons('og', [
      'Falling around a planet',
      'Elliptical loops',
      'Equal areas in equal time',
      'Escape speed',
      'Slingshot boosts',
      'Lagrange balance points',
    ]),
    inSampleLibrary: true,
    completedCount: 3,
    lastOpenedOffsetMs: 42 * HOUR,
    addedOffsetMs: 33 * DAY,
  },
  {
    id: 'sample-boolean-circuits',
    name: 'Boolean Circuits from Scratch',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Wire simple gates into adders, selectors, and memory.',
    hue: 'emerald',
    art: 'gate',
    coverDescription: 'Emerald logic gate with input nodes and output wire',
    lessons: makeLessons('bc', [
      'True and false wires',
      'AND, OR, and NOT',
      'Building from NAND',
      'Half adders',
      'Chaining carries',
      'Multiplexers',
      'Latches that remember',
      'A tiny clock',
    ]),
    inSampleLibrary: true,
    completedCount: 6,
    lastOpenedOffsetMs: 55 * HOUR,
    addedOffsetMs: 32 * DAY,
  },
  {
    id: 'sample-counting-arrangements',
    name: 'Counting Arrangements',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Count choices, grids, and combinations without listing them all.',
    hue: 'rose',
    art: 'dots',
    coverDescription: 'Rose triangular dot arrangement showing combinations',
    lessons: makeLessons('ca', [
      'Multiplying choices',
      'Order matters',
      'Choosing teams',
      'Paths on a grid',
      'Overcounting and fixing',
      'Pigeonholes',
    ]),
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 68 * HOUR,
    addedOffsetMs: 31 * DAY,
  },
  {
    id: 'sample-grid-search-puzzles',
    name: 'Grid Search Puzzles',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Guide a marker through mazes with queues and heuristics.',
    hue: 'green',
    art: 'path',
    coverDescription: 'Green tiled grid with a highlighted step-by-step route',
    lessons: makeLessons('gs', [
      'Neighbors on a board',
      'Breadth-first ripples',
      'Depth-first detours',
      'Weighted tiles',
      'Guessing distance ahead',
      'Fast shortest paths',
    ]),
    inSampleLibrary: true,
    completedCount: 4,
    lastOpenedOffsetMs: 80 * HOUR,
    addedOffsetMs: 30 * DAY,
  },
  {
    id: 'sample-layout-and-proportion',
    name: 'Layout and Proportion',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Balance grids, optical weight, and visual rhythm on a page.',
    hue: 'coral',
    art: 'angle',
    coverDescription: 'Coral circle divided into clear geometric angles',
    lessons: makeLessons('lp', [
      'Visual center vs true center',
      'Spacing scales',
      'Alignment lines',
      'Contrast and weight',
      'Responsive columns',
    ]),
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 96 * HOUR,
    addedOffsetMs: 29 * DAY,
  },
  {
    id: 'sample-distributed-consensus-clocks',
    name: 'Distributed Consensus, Clocks, and Fault Tolerant State Machines',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Keep separate machines in agreement when messages arrive late.',
    hue: 'plum',
    art: 'tree',
    coverDescription: 'Plum branching node tree with a synced path',
    lessons: makeLessons('dc', [
      'Clocks that drift',
      'Happens-before order',
      'Quorums and majorities',
      'Picking a leader',
      'Replicated logs',
      'Split brains',
      'Recovering after a crash',
    ]),
    inSampleLibrary: true,
    completedCount: 1,
    lastOpenedOffsetMs: 110 * HOUR,
    addedOffsetMs: 28 * DAY,
  },
  {
    id: 'sample-springs-and-pendulums',
    name: 'Springs and Pendulums',
    subject: 'Physics',
    author: 'Syntax',
    quietLine: 'Feel how restoring forces, friction, and timing create motion.',
    hue: 'orange',
    art: 'wave',
    coverDescription: 'Orange oscillating curve tracing a spring bounce',
    lessons: makeLessons('sp', [
      'Pull and snap back',
      'Stiffness and mass',
      'Damping smoothly',
      'Driving at resonance',
      'Coupled swings',
    ]),
    inSampleLibrary: true,
    completedCount: 3,
    lastOpenedOffsetMs: 124 * HOUR,
    addedOffsetMs: 27 * DAY,
  },

  // ---- Not started (13) ----
  {
    id: 'sample-fair-games',
    name: 'Fair Games',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Weigh odds, payoffs, and surprises by hand.',
    hue: 'amber',
    art: 'dice',
    coverDescription: 'Two tilted amber dice showing pip counts',
    lessons: [
      { id: 'fg-1', name: 'Counting outcomes' },
      { id: 'fg-2', name: 'Expected value' },
      { id: 'fg-3', name: 'Streaks and luck' },
      { id: 'fg-4', name: 'Conditional draws' },
      { id: 'fg-5', name: 'Splitting a pot' },
      { id: 'fg-6', name: 'Testing a claim' },
    ],
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 2 * DAY,
  },
  {
    id: 'sample-probabilistic-graphical-models',
    name: 'Probabilistic Graphical Models and Bayesian Decision Making',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Update beliefs step by step as fresh evidence arrives.',
    hue: 'blue',
    art: 'tree',
    coverDescription: 'Blue probability tree linking causes to observations',
    lessons: makeLessons('pg', [
      'Prior guesses',
      'False alarms and base rates',
      'Chaining clues',
      'Causal forks',
      'Choosing under uncertainty',
      'Updating live streams',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 3 * DAY,
  },
  {
    id: 'sample-number-grids',
    name: 'Number Grids and Matrices',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Stretch, shear, and rotate flat space with tiny tables of numbers.',
    hue: 'indigo',
    art: 'path',
    coverDescription: 'Indigo matrix grid showing a transformed path',
    lessons: makeLessons('ng', [
      'Moving basis arrows',
      'Combining two stretches',
      'Determinants as area',
      'Undoing a move',
      'Directions that stay put',
      'Solving systems visually',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 4 * DAY,
  },
  {
    id: 'sample-heat-and-diffusion',
    name: 'Heat and Diffusion',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'Watch warmth and ink spread evenly from hot spots to cool edges.',
    hue: 'coral',
    art: 'dots',
    coverDescription: 'Coral particles spreading outward across a grid',
    lessons: makeLessons('hd', [
      'Random walks',
      'Averaging with neighbors',
      'Thermal balance',
      'Insulated walls',
      'Steady states',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 5 * DAY,
  },
  {
    id: 'sample-memory-and-caches',
    name: 'Memory and Caches',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'See why nearby bytes load fast and how caches decide what to drop.',
    hue: 'teal',
    art: 'bars',
    coverDescription: 'Teal tiered bars illustrating cache latencies',
    lessons: makeLessons('mc', [
      'Why locality wins',
      'Cache lines',
      'Least recently used',
      'Write-back vs write-through',
      'Avoiding thrashing',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 6 * DAY,
  },
  {
    id: 'sample-proofs-with-pictures',
    name: 'Proofs with Pictures',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Convince yourself of classic truths by folding and tiling shapes.',
    hue: 'violet',
    art: 'angle',
    coverDescription: 'Violet geometric sector demonstrating an angle proof',
    lessons: makeLessons('pp', [
      'Odd sums make squares',
      'Rearranging triangles',
      'Infinite halving',
      'Tiling a board',
      'Proof by coloring',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 7 * DAY,
  },
  {
    id: 'sample-color-and-contrast',
    name: 'Color and Contrast in Interfaces',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Pick readable palettes that hold up in bright light and dark rooms.',
    hue: 'rose',
    art: 'orbit',
    coverDescription: 'Rose tonal circles arranged by perceived lightness',
    lessons: makeLessons('cc', [
      'Perceived brightness',
      'Contrast ratios',
      'Shifting hues in shadow',
      'Dark mode surfaces',
      'Color without relying on hue',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 8 * DAY,
  },
  {
    id: 'sample-compression-by-hand',
    name: 'Compression by Hand',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Shrink text and pictures using short codes and repeated runs.',
    hue: 'emerald',
    art: 'tree',
    coverDescription: 'Emerald prefix code tree for compact messages',
    lessons: makeLessons('cb', [
      'Counting repeated runs',
      'Short codes for common letters',
      'Prefix-free trees',
      'Dictionaries on the fly',
      'Lossy shortcuts',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 9 * DAY,
  },
  {
    id: 'sample-electricity-and-flow',
    name: 'Electricity and Flow',
    subject: 'Physics',
    author: 'Syntax',
    quietLine: 'Model voltage as pressure and resistors as narrow pipes.',
    hue: 'orange',
    art: 'gate',
    coverDescription: 'Orange circuit junction splitting current paths',
    lessons: makeLessons('ef', [
      'Push, flow, and resistance',
      'Series loops',
      'Parallel branches',
      'Storing charge',
      'Power and heat',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 10 * DAY,
  },
  {
    id: 'sample-modular-clocks',
    name: 'Modular Clocks and Remainders',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Wrap numbers around dials to spot cycles and build ciphers.',
    hue: 'sky',
    art: 'angle',
    coverDescription: 'Sky blue modular dial marked with repeating steps',
    lessons: makeLessons('mr', [
      'Clock arithmetic',
      'Divisibility shortcuts',
      'Shared steps and GCD',
      'Multiplicative inverses',
      'Hidden keys',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 11 * DAY,
  },
  {
    id: 'sample-network-packets',
    name: 'How Packets Cross the Internet',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Follow small frames across routers, retries, and congestion.',
    hue: 'green',
    art: 'arc',
    coverDescription: 'Green packet arc hopping between network nodes',
    lessons: makeLessons('np', [
      'Splitting a message',
      'Routing tables',
      'Detecting dropped frames',
      'Slowing down for traffic',
      'Finding a name with DNS',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 12 * DAY,
  },
  {
    id: 'sample-cellular-patterns',
    name: 'Rules That Grow Patterns',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'Start from three tiny neighbor rules and watch complex worlds emerge.',
    hue: 'plum',
    art: 'path',
    coverDescription: 'Plum cellular lattice growing diagonally',
    lessons: makeLessons('cp', [
      'One-line rules',
      'Gliders and oscillators',
      'Stripes and spots',
      'Tipping points',
      'Reversible grids',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 13 * DAY,
  },
  {
    id: 'sample-type-and-reading',
    name: 'Typography for Clear Reading',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Tune line length, height, and scale so pages feel calm.',
    hue: 'amber',
    art: 'bars',
    coverDescription: 'Amber stepped type scale columns',
    lessons: makeLessons('tr', [
      'Measure and line height',
      'Hierarchy with five sizes',
      'Tabular numbers',
      'Optical spacing',
      'Captions and labels',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 14 * DAY,
  },

  // ---- Finished (12) ----
  {
    id: 'sample-slopes-and-lines',
    name: 'Slopes and Straight Paths',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Connect rise, run, and right angles on a clean grid.',
    hue: 'blue',
    art: 'slope',
    coverDescription: 'Blue line rising across a coordinate triangle',
    lessons: makeLessons('sl', [
      'Rise over run',
      'Intercepts',
      'Parallel tracks',
      'Perpendicular turns',
      'Where two lines meet',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 6 * DAY,
    addedOffsetMs: 60 * DAY,
  },
  {
    id: 'sample-everyday-estimation',
    name: 'Back-of-the-Envelope Estimation',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Break huge questions into rough factors you can check fast.',
    hue: 'teal',
    art: 'bars',
    coverDescription: 'Teal bar estimates scaled by powers of ten',
    lessons: makeLessons('ee', [
      'Powers of ten',
      'Upper and lower bounds',
      'Cancelling errors',
      'Checking units',
      'Sanity checks',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 8 * DAY,
    addedOffsetMs: 58 * DAY,
  },
  {
    id: 'sample-truth-and-puzzles',
    name: 'Truth Tables and Deduction',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Untangle knights, knaves, and layered rules step by step.',
    hue: 'violet',
    art: 'gate',
    coverDescription: 'Violet deduction gate resolving a logical rule',
    lessons: makeLessons('tp', [
      'If-then statements',
      'Contrapositives',
      'Eliminating impossibilities',
      'Quantifiers',
      'Chain deductions',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 10 * DAY,
    addedOffsetMs: 56 * DAY,
  },
  {
    id: 'sample-binary-representation',
    name: 'Bits, Bytes, and Numbers',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Encode integers, text, and tiny pictures with ones and zeros.',
    hue: 'emerald',
    art: 'dots',
    coverDescription: 'Emerald binary dot groups counting upward',
    lessons: makeLessons('br', [
      'Doubling columns',
      'Hexadecimal shorthand',
      'Negative numbers',
      'Text encodings',
      'Pixels as bytes',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 12 * DAY,
    addedOffsetMs: 54 * DAY,
  },
  {
    id: 'sample-forces-and-balance',
    name: 'Forces and Balance',
    subject: 'Physics',
    author: 'Syntax',
    quietLine: 'Balance levers, pulleys, and bridges before anything tips.',
    hue: 'orange',
    art: 'arc',
    coverDescription: 'Orange force arc balanced over a fulcrum',
    lessons: makeLessons('fb', [
      'Pushes and pulls',
      'Torque on a beam',
      'Pulley trades',
      'Friction on a ramp',
      'Truss triangles',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 14 * DAY,
    addedOffsetMs: 52 * DAY,
  },
  {
    id: 'sample-charts-that-tell-truth',
    name: 'Reading Charts Without Being Fooled',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Spot cropped axes, skewed averages, and hidden denominators.',
    hue: 'rose',
    art: 'sort',
    coverDescription: 'Rose bar chart comparing honest and skewed baselines',
    lessons: makeLessons('rc', [
      'Zero baselines',
      'Mean vs median',
      'Per-capita rates',
      'Simpson reversals',
      'Confidence bands',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 16 * DAY,
    addedOffsetMs: 50 * DAY,
  },
  {
    id: 'sample-shapes-and-symmetry',
    name: 'Shapes, Turns, and Symmetry',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Flip, spin, and tile polygons to see which patterns repeat.',
    hue: 'sky',
    art: 'angle',
    coverDescription: 'Sky blue rotational symmetry wheel',
    lessons: makeLessons('ss', [
      'Mirror lines',
      'Rotational order',
      'Regular tilings',
      'Angles in polygons',
      'Wallpaper groups',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 18 * DAY,
    addedOffsetMs: 48 * DAY,
  },
  {
    id: 'sample-atoms-and-bonds',
    name: 'Molecules and Everyday Reactions',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'See how shared electrons give water, salt, and soap their quirks.',
    hue: 'green',
    art: 'orbit',
    coverDescription: 'Green electron orbits around a shared nucleus',
    lessons: makeLessons('ab', [
      'Shells and valence',
      'Sharing vs trading',
      'Why water sticks',
      'Acids and bases',
      'Reaction speed',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 20 * DAY,
    addedOffsetMs: 46 * DAY,
  },
  {
    id: 'sample-recursion-and-trees',
    name: 'Recursion and Branching Trees',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Solve big problems by shrinking them into identical smaller ones.',
    hue: 'indigo',
    art: 'tree',
    coverDescription: 'Indigo recursive tree highlighting a base case',
    lessons: makeLessons('rt', [
      'Base cases first',
      'Call stacks',
      'Walking a tree',
      'Divide and conquer',
      'Caching repeat work',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 22 * DAY,
    addedOffsetMs: 44 * DAY,
  },
  {
    id: 'sample-interactive-motion-design',
    name: 'Spring Physics and Responsive Motion for Everyday Interfaces',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Make transitions feel quick, interruptible, and calm.',
    hue: 'coral',
    art: 'wave',
    coverDescription: 'Coral easing curve settling cleanly without bounce',
    lessons: makeLessons('im', [
      'Duration budgets',
      'Interruptible springs',
      'Spatial continuity',
      'Reduced motion rules',
      'Micro-feedback',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 24 * DAY,
    addedOffsetMs: 42 * DAY,
  },
  {
    id: 'sample-file-systems-under-hood',
    name: 'File Systems Under the Hood',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Trace folders, blocks, and journals down to raw storage.',
    hue: 'plum',
    art: 'path',
    coverDescription: 'Plum block map tracing files on disk',
    lessons: makeLessons('fs', [
      'Blocks and inodes',
      'Directory tables',
      'Hard links vs symlinks',
      'Crash-safe journals',
      'Copy-on-write snapshots',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 26 * DAY,
    addedOffsetMs: 40 * DAY,
  },
  {
    id: 'sample-dice-and-randomness',
    name: 'Chance, Streaks, and Coin Flips',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Build intuition for independent events and rare coincidences.',
    hue: 'amber',
    art: 'dice',
    coverDescription: 'Amber dice pair illustrating independent rolls',
    lessons: makeLessons('dr', [
      'Why coins have no memory',
      'Birthday collisions',
      'Waiting for a six',
      'Law of large numbers',
      'Spotting fake randomness',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 28 * DAY,
    addedOffsetMs: 39 * DAY,
  },

  // ---- Available to Add (3, keeps Add catalogue crisp and matches existing Add tests) ----
  {
    id: 'sample-small-machines',
    name: 'Small Machines',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Build state machines, memory, and simple rules.',
    hue: 'violet',
    art: 'gate',
    coverDescription: 'Violet signal gate with two inputs and one output',
    lessons: [
      { id: 'sm-1', name: 'States and transitions' },
      { id: 'sm-2', name: 'Binary switches' },
      { id: 'sm-3', name: 'Remembering a bit' },
      { id: 'sm-4', name: 'Counting clocks' },
      { id: 'sm-5', name: 'A tiny calculator' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
  {
    id: 'sample-graphs-and-routes',
    name: 'Graphs and Routes',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Find short walks, trees, and hidden bottlenecks.',
    hue: 'emerald',
    art: 'tree',
    coverDescription: 'Branching emerald node tree with a highlighted route',
    lessons: [
      { id: 'gr-1', name: 'Nodes and links' },
      { id: 'gr-2', name: 'Euler walks' },
      { id: 'gr-3', name: 'Shortest paths' },
      { id: 'gr-4', name: 'Spanning trees' },
      { id: 'gr-5', name: 'Coloring maps' },
      { id: 'gr-6', name: 'Flow through pipes' },
      { id: 'gr-7', name: 'Matching pairs' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
  {
    id: 'sample-light-and-lenses',
    name: 'Light and Lenses',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'Bend rays through glass, mirrors, and focal points.',
    hue: 'orange',
    art: 'orbit',
    coverDescription: 'Concentric orange rings around a bright focus point',
    lessons: [
      { id: 'll-1', name: 'Shadows and rays' },
      { id: 'll-2', name: 'Bouncing off mirrors' },
      { id: 'll-3', name: 'Bending in water' },
      { id: 'll-4', name: 'Focal length' },
      { id: 'll-5', name: 'Building a telescope' },
      { id: 'll-6', name: 'Splitting white light' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
]

function blueprintToSiteCourse(bp: SampleCourseBlueprint): SiteCourse {
  const completedLessonIds = bp.lessons.slice(0, bp.completedCount).map(l => l.id)
  const nextLesson = bp.lessons[bp.completedCount] ?? bp.lessons[0] ?? null
  const lastOpenedAt = bp.lastOpenedOffsetMs !== null ? SAMPLE_BASE_NOW - bp.lastOpenedOffsetMs : null
  const finishedAt =
    bp.completedCount >= bp.lessons.length && bp.lessons.length > 0 ? lastOpenedAt : null

  return {
    id: bp.id,
    name: bp.name,
    subject: bp.subject,
    author: bp.author,
    quietLine: bp.quietLine,
    cover: {
      hue: bp.hue,
      art: bp.art,
      description: bp.coverDescription,
    },
    lessons: bp.lessons,
    progress: {
      completedLessonIds,
      lastOpenedLessonId: bp.completedCount > 0 ? (nextLesson?.id ?? null) : null,
      lastOpenedAt,
      finishedAt,
    },
    addedAt: bp.addedOffsetMs > 0 ? SAMPLE_BASE_NOW - bp.addedOffsetMs : 0,
    enabled: true,
    isSample: true,
    needsConnection: false,
  }
}

export function getSampleCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.map(blueprintToSiteCourse)
}

export function getSampleLibraryCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.filter(bp => bp.inSampleLibrary).map(blueprintToSiteCourse)
}

export function getSampleAvailableCourses(): SiteCourse[] {
  return SAMPLE_BLUEPRINTS.filter(bp => !bp.inSampleLibrary).map(blueprintToSiteCourse)
}

export const SAMPLE_ACTIVITY_COURSE_IDS = [
  'sample-curves-and-motion',
  'sample-patterns-in-sound',
  'sample-fair-games',
] as const

export function buildSampleActivityRecords(
  todayKey: string = FIXED_PREVIEW_TODAY,
): LessonFinishRecord[] {
  const parsed = parseLocalDayKey(todayKey)
  if (!parsed) return []
  const dayMs = 86_400_000
  const todayUtc = parsed.utcMs
  const todayWeekday = new Date(todayUtc).getUTCDay()
  const startUtc = todayUtc - (364 + todayWeekday) * dayMs
  const totalDays = Math.round((todayUtc - startUtc) / dayMs)

  const out: LessonFinishRecord[] = []
  const pushCounts = (utcMs: number, counts: [number, number, number]) => {
    const localDay = formatUtcDayKey(utcMs)
    counts.forEach((count, courseIdx) => {
      const courseId = SAMPLE_ACTIVITY_COURSE_IDS[courseIdx]!
      for (let k = 1; k <= count; k += 1) {
        out.push({ courseId, lessonId: `sample-${courseIdx}-${localDay}-${k}`, localDay })
      }
    })
  }

  for (let i = 0; i <= totalDays; i += 1) {
    const utcMs = startUtc + i * dayMs
    if (utcMs >= todayUtc - 2 * dayMs) continue
    const raw = Math.sin(i * 113.23 + 43.8) * 2007
    const fraction = raw - Math.floor(raw)
    const odds = 0.39 + (0.24 * (Math.sin(i / 13) + 1)) / 2
    if (fraction >= odds) continue
    const counts: [number, number, number] = [0, 0, 0]
    const primary = i % 3
    counts[primary] = 1 + Math.floor(((odds - fraction) / odds) ** 2.1 * 6)
    if (i % 5 === 0) counts[(i + 1) % 3] = 2
    pushCounts(utcMs, counts)
  }

  pushCounts(todayUtc, [3, 2, 1])
  pushCounts(todayUtc - dayMs, [2, 0, 1])
  return out
}

const HUE_CYCLE: readonly CourseCoverHue[] = [
  'blue',
  'teal',
  'amber',
  'violet',
  'emerald',
  'orange',
  'rose',
  'indigo',
  'sky',
  'green',
  'coral',
  'plum',
]

const ART_CYCLE: readonly CourseArtKind[] = [
  'arc',
  'wave',
  'dice',
  'gate',
  'tree',
  'orbit',
  'slope',
  'path',
  'dots',
  'bars',
  'angle',
  'sort',
]

/**
 * Generates deterministic invented sample courses for stress tests (up to 400
 * cards in Library tests) without referencing any legacy course catalogue.
 */
export function buildSampleSiteCourses(count: number): SiteCourse[] {
  const base = getSampleCourses()
  const out: SiteCourse[] = []
  for (let i = 0; i < count; i += 1) {
    const seed = base[i % base.length]!
    const copyIndex = Math.floor(i / base.length)
    const id = copyIndex === 0 ? seed.id : `${seed.id}-${copyIndex + 1}`
    const name = copyIndex === 0 ? seed.name : `${seed.name} ${copyIndex + 1}`
    const total = seed.lessons.length

    let completedCount = 0
    let lastOpenedAt: number | null = null
    let finishedAt: number | null = null

    if (i < Math.min(6, Math.max(1, Math.floor(count * 0.25)))) {
      completedCount = Math.max(1, Math.min(total - 1, (i % 3) + 1))
      lastOpenedAt = SAMPLE_BASE_NOW - i * 3_600_000
    } else if (i < Math.min(10, Math.floor(count * 0.4))) {
      completedCount = total
      lastOpenedAt = SAMPLE_BASE_NOW - i * 7_200_000
      finishedAt = SAMPLE_BASE_NOW - i * 7_200_000
    }

    const completedLessonIds = seed.lessons.slice(0, completedCount).map(l => l.id)
    out.push({
      id,
      name,
      subject: seed.subject,
      author: seed.author,
      quietLine: seed.quietLine,
      cover: {
        hue: HUE_CYCLE[i % HUE_CYCLE.length]!,
        art: ART_CYCLE[i % ART_CYCLE.length]!,
        description: seed.cover.description,
      },
      lessons: seed.lessons,
      progress: {
        completedLessonIds,
        lastOpenedLessonId: completedCount > 0 ? (seed.lessons[completedCount]?.id ?? seed.lessons[0]?.id ?? null) : null,
        lastOpenedAt,
        finishedAt,
      },
      addedAt: SAMPLE_BASE_NOW - i * 86_400_000,
      enabled: true,
      isSample: true,
      needsConnection: false,
    })
  }
  return out
}
