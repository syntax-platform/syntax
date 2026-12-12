import type { CourseArtKind, CourseCoverHue } from '../library/libraryModel'
import type { LessonFinishRecord } from './activityStore'
import { sampleFinishedLessonRecords } from './finishedLessons'
import { SAMPLE_LESSON_PAGES } from './sampleLessonPages'
import { realCourses } from './realCourses'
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
 * Forty invented sample courses used only in the demo account (Dev site)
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
      { id: 'cm-1', name: 'How Far in This Time?' },
      { id: 'cm-2', name: 'What Is the Average Speed?' },
      { id: 'cm-3', name: 'Which Curve Is Steeper?' },
      { id: 'cm-4', name: 'Where Does It Turn?' },
      { id: 'cm-5', name: 'How Much Area Is Under It?' },
      { id: 'cm-6', name: 'How Fast Does Speed Change?' },
      { id: 'cm-7', name: 'Where Does the Ball Land?' },
      { id: 'cm-8', name: 'Put the Motion Together' },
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
      { id: 'ps-1', name: 'Why Do Faster Shakes Sound Higher?' },
      { id: 'ps-2', name: 'What Makes a Sound Louder?' },
      { id: 'ps-3', name: 'Add Two Waves' },
      { id: 'ps-4', name: 'Find the Standing Wave' },
      { id: 'ps-5', name: 'Pick Out an Overtone' },
      { id: 'ps-6', name: 'How Far Away Is the Wall?' },
    ],
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 12 * HOUR,
    addedOffsetMs: 37 * DAY,
  },
  {
    id: 'sample-vector-fields-three-dimensions',
    name: 'Vector Fields in 3D',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Follow arrows through space to measure flow and curl.',
    hue: 'indigo',
    art: 'slope',
    coverDescription: 'Indigo coordinate grid with rising vector slope',
    lessons: makeLessons('vf', [
      'Draw an Arrow at Each Point',
      'Follow the Flow',
      'Find the Source',
      'Measure Flow Across a Net',
      'Which Way Does It Swirl?',
      'Use the Edge Instead',
      'Walk a Curved Shell',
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
      'Why Does Order Matter?',
      'Swap the Neighbors',
      'Pick the Smallest',
      'Split in Half',
      'Merge Two Lists',
      'Pick a Pivot and Split',
      'Count Without Comparing',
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
      'Spot the Trend',
      'Smooth with a Moving Average',
      'Spot the Spike',
      'Are You Sampling Too Slowly?',
      'Smooth Without Blurring',
      'Read What Is Left Over',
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
      'Fall Around a Planet',
      'Draw the Ellipse',
      'Do Equal Areas Take Equal Time?',
      'How Fast Must You Go to Escape?',
      'Steal Speed from a Planet',
      'Where Do the Pulls Balance?',
    ]),
    inSampleLibrary: true,
    completedCount: 3,
    lastOpenedOffsetMs: 42 * HOUR,
    addedOffsetMs: 33 * DAY,
  },
  {
    id: 'sample-boolean-circuits',
    name: 'Logic Gates',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Wire simple gates into adders, selectors, and memory.',
    hue: 'emerald',
    art: 'gate',
    coverDescription: 'Emerald logic gate with input nodes and output wire',
    lessons: makeLessons('bc', [
      'Is This Wire On?',
      'Combine Yes and No',
      'Build from One Gate',
      'Add One Bit',
      'Carry the Extra Bit',
      'Choose One Input',
      'Remember a Yes',
      'Tick a Tiny Clock',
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
      'How Many Ways Can You Choose?',
      'Does the Order Matter?',
      'Choose a Team',
      'Count Paths on a Grid',
      'Fix an Overcount',
      'More Items Than Boxes?',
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
      'Who Is Next to This Square?',
      'Spread Out in Rings',
      'Go Deep, Then Back Up',
      'Give Each Tile a Cost',
      'Guess the Distance Ahead',
      'Find the Shortest Path',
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
      'Is the Middle Where It Looks?',
      'How Should the Space Grow?',
      'Line These Up',
      'What Should Look Heavy?',
      'Stack the Columns',
    ]),
    inSampleLibrary: true,
    completedCount: 2,
    lastOpenedOffsetMs: 96 * HOUR,
    addedOffsetMs: 29 * DAY,
  },
  {
    id: 'sample-distributed-consensus-clocks',
    name: 'Machines That Agree',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Keep separate machines in agreement when messages arrive late.',
    hue: 'plum',
    art: 'tree',
    coverDescription: 'Plum branching node tree with a synced path',
    lessons: makeLessons('dc', [
      'What If the Clocks Disagree?',
      'Which Event Was First?',
      'How Many Must Agree?',
      'Pick a Leader',
      'Keep Every Copy the Same',
      'What If the Group Splits?',
      'Recover After a Crash',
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
      'Pull It and Let It Snap',
      'How Do Stiffness and Mass Change It?',
      'Make the Bounce Die Away',
      'When Should You Push a Swing?',
      'Watch Two Swings Pull',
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
      { id: 'fg-1', name: 'Count the Outcomes' },
      { id: 'fg-2', name: 'What Should You Expect to Win?' },
      { id: 'fg-3', name: 'Is This Streak Just Luck?' },
      { id: 'fg-4', name: 'Draw Again After a Clue' },
      { id: 'fg-5', name: 'Split the Pot' },
      { id: 'fg-6', name: 'Test the Claim' },
    ],
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 2 * DAY,
  },
  {
    id: 'sample-probabilistic-graphical-models',
    name: 'Learning from Clues',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Update beliefs step by step as fresh evidence arrives.',
    hue: 'blue',
    art: 'tree',
    coverDescription: 'Blue probability tree linking causes to observations',
    lessons: makeLessons('pg', [
      'Start with a Guess',
      'When Is the Alarm False?',
      'Chain the Clues',
      'Could One Cause Explain Both?',
      'Choose Without Knowing',
      'Update as New Clues Arrive',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 3 * DAY,
  },
  {
    id: 'sample-number-grids',
    name: 'Number Grids',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Stretch, shear, and rotate flat space with tiny tables of numbers.',
    hue: 'indigo',
    art: 'path',
    coverDescription: 'Indigo matrix grid showing a transformed path',
    lessons: makeLessons('ng', [
      'Move the Grid Arrows',
      'Combine Two Stretches',
      'See the Area of the Grid',
      'Undo the Move',
      'Which Arrows Stay Put?',
      'Solve It on the Grid',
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
      'Take a Random Walk',
      'Average with Your Neighbors',
      'When Does the Heat Balance?',
      'Wall the Heat In',
      'When Does It Stop Changing?',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 5 * DAY,
  },
  {
    id: 'sample-memory-and-caches',
    name: 'How Computers Remember',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'See why nearby bytes load fast and how caches decide what to drop.',
    hue: 'teal',
    art: 'bars',
    coverDescription: 'Teal tiered bars illustrating cache latencies',
    lessons: makeLessons('mc', [
      'Why Is Nearby Faster?',
      'What Sits on One Line of Memory?',
      'Drop What You Used Longest Ago',
      'Write Now or Write Later?',
      'Stop the Thrashing',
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
      'Do Odd Sums Make Squares?',
      'Rearrange the Triangles',
      'Keep Halving. What Is Left?',
      'Tile the Board',
      'Color It to Prove It',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 7 * DAY,
  },
  {
    id: 'sample-color-and-contrast',
    name: 'Color and Contrast',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Pick readable palettes that hold up in bright light and dark rooms.',
    hue: 'rose',
    art: 'orbit',
    coverDescription: 'Rose tonal circles arranged by perceived lightness',
    lessons: makeLessons('cc', [
      'How Bright Does It Look?',
      'Is the Contrast Enough?',
      'How Does Shadow Change the Hue?',
      'How Does Dark Mode Change It?',
      'Tell Them Apart Without Hue',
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
      'Count the Repeated Runs',
      'Give Common Letters Short Codes',
      'Build a Prefix-Free Tree',
      'Build a Dictionary as You Go',
      'What Can You Throw Away?',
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
      'How Do Push and Flow Connect?',
      'Wire a Loop in Series',
      'Split into Parallel Branches',
      'Store the Charge',
      'Where Does the Heat Go?',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 10 * DAY,
  },
  {
    id: 'sample-modular-clocks',
    name: 'Clock Remainders',
    subject: 'Math',
    author: 'Syntax',
    quietLine: 'Wrap numbers around dials to spot cycles and build ciphers.',
    hue: 'sky',
    art: 'angle',
    coverDescription: 'Sky blue modular dial marked with repeating steps',
    lessons: makeLessons('mr', [
      'Add on a Clock',
      'Which Numbers Divide Cleanly?',
      'Find the Biggest Shared Step',
      'Undo a Multiply',
      'Hide a Message with a Clock',
    ]),
    inSampleLibrary: true,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 11 * DAY,
  },
  {
    id: 'sample-network-packets',
    name: 'How Messages Travel',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Follow small frames across routers, retries, and congestion.',
    hue: 'green',
    art: 'arc',
    coverDescription: 'Green packet arc hopping between network nodes',
    lessons: makeLessons('np', [
      'Split the Message',
      'Read the Route Table',
      'Spot a Dropped Piece',
      'Slow Down for Traffic',
      'Turn a Name into a Place',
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
      'Run a One-Line Rule',
      'Spot a Glider',
      'Grow Stripes or Spots',
      'Find the Tipping Point',
      'Can You Run It Backward?',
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
      'Set the Line Height',
      'Rank Five Sizes',
      'Line Up the Numbers',
      'Fix the Optical Gaps',
      'Write the Caption',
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
      'What Is the Rise Over the Run?',
      'Where Does the Line Cross?',
      'Are These Lines Parallel?',
      'Turn a Right Angle',
      'Where Do the Lines Meet?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 6 * DAY,
    addedOffsetMs: 60 * DAY,
  },
  {
    id: 'sample-everyday-estimation',
    name: 'Good Enough Guesses',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Break huge questions into rough factors you can check fast.',
    hue: 'teal',
    art: 'bars',
    coverDescription: 'Teal bar estimates scaled by powers of ten',
    lessons: makeLessons('ee', [
      'Round to a Power of Ten',
      'Trap It Between Two Numbers',
      'Which Errors Cancel?',
      'Check the Units',
      'Does the Answer Make Sense?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 8 * DAY,
    addedOffsetMs: 58 * DAY,
  },
  {
    id: 'sample-truth-and-puzzles',
    name: 'Solve It with Logic',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Untangle knights, knaves, and layered rules step by step.',
    hue: 'violet',
    art: 'gate',
    coverDescription: 'Violet deduction gate resolving a logical rule',
    lessons: makeLessons('tp', [
      'Write an If-Then',
      'Flip the If-Then',
      'Cross Out the Impossible',
      'What Does "Every" Promise?',
      'Chain the Deductions',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 10 * DAY,
    addedOffsetMs: 56 * DAY,
  },
  {
    id: 'sample-binary-representation',
    name: 'Bits and Numbers',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Encode integers, text, and tiny pictures with ones and zeros.',
    hue: 'emerald',
    art: 'dots',
    coverDescription: 'Emerald binary dot groups counting upward',
    lessons: makeLessons('br', [
      'Double Each Column',
      'Write It in Hex',
      'Store a Negative',
      'How Is the Text Stored?',
      'How Many Bytes Is a Pixel?',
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
      'Push It or Pull It',
      'Where Is the Torque?',
      'What Does the Pulley Trade?',
      'How Much Friction on the Ramp?',
      'Why a Triangle?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 14 * DAY,
    addedOffsetMs: 52 * DAY,
  },
  {
    id: 'sample-charts-that-tell-truth',
    name: 'Honest Charts',
    subject: 'Data',
    author: 'Syntax',
    quietLine: 'Spot cropped axes, skewed averages, and hidden denominators.',
    hue: 'rose',
    art: 'sort',
    coverDescription: 'Rose bar chart comparing honest and skewed baselines',
    lessons: makeLessons('rc', [
      'Did the Chart Start at Zero?',
      'Mean or Median?',
      'Per Person or in Total?',
      'Can the Groups Reverse the Story?',
      'How Wide Is the Band?',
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
      'Where Is the Mirror?',
      'How Many Turns Match?',
      'Tile It Evenly',
      'What Is the Angle?',
      'Which Pattern Repeats?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 18 * DAY,
    addedOffsetMs: 48 * DAY,
  },
  {
    id: 'sample-atoms-and-bonds',
    name: 'Everyday Reactions',
    subject: 'Science',
    author: 'Syntax',
    quietLine: 'See how shared electrons give water, salt, and soap their quirks.',
    hue: 'green',
    art: 'orbit',
    coverDescription: 'Green electron orbits around a shared nucleus',
    lessons: makeLessons('ab', [
      'How Many Can This Shell Hold?',
      'Share or Trade?',
      'Why Does Water Stick?',
      'Acid or Base?',
      'What Makes It Faster?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 20 * DAY,
    addedOffsetMs: 46 * DAY,
  },
  {
    id: 'sample-recursion-and-trees',
    name: 'Branching Trees',
    subject: 'Computing',
    author: 'Syntax',
    quietLine: 'Solve big problems by shrinking them into identical smaller ones.',
    hue: 'indigo',
    art: 'tree',
    coverDescription: 'Indigo recursive tree highlighting a base case',
    lessons: makeLessons('rt', [
      'What Is the Base Case?',
      'What Is on the Call Stack?',
      'Walk the Tree',
      'Split, Then Combine',
      'Skip Work You Already Did',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 22 * DAY,
    addedOffsetMs: 44 * DAY,
  },
  {
    id: 'sample-interactive-motion-design',
    name: 'Springs on Screen',
    subject: 'Design',
    author: 'Syntax',
    quietLine: 'Make transitions feel quick, interruptible, and calm.',
    hue: 'coral',
    art: 'wave',
    coverDescription: 'Coral easing curve settling cleanly without bounce',
    lessons: makeLessons('im', [
      'How Long May It Move?',
      'Can You Interrupt the Spring?',
      'Does It Stay in Place?',
      'What Changes When Motion Is Reduced?',
      'What Tiny Response Did You Feel?',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 24 * DAY,
    addedOffsetMs: 42 * DAY,
  },
  {
    id: 'sample-file-systems-under-hood',
    name: 'How Files Sit',
    subject: 'Systems',
    author: 'Syntax',
    quietLine: 'Trace folders, blocks, and journals down to raw storage.',
    hue: 'plum',
    art: 'path',
    coverDescription: 'Plum block map tracing files on disk',
    lessons: makeLessons('fs', [
      'What Is an Inode?',
      'Read a Folder Table',
      'Hard Link or Shortcut?',
      'Can It Survive a Crash?',
      'Snapshot Without Copying All',
    ]),
    inSampleLibrary: true,
    completedCount: 5,
    lastOpenedOffsetMs: 26 * DAY,
    addedOffsetMs: 40 * DAY,
  },
  {
    id: 'sample-dice-and-randomness',
    name: 'Coin Flips',
    subject: 'Logic',
    author: 'Syntax',
    quietLine: 'Build intuition for independent events and rare coincidences.',
    hue: 'amber',
    art: 'dice',
    coverDescription: 'Amber dice pair illustrating independent rolls',
    lessons: makeLessons('dr', [
      'Why Does a Coin Forget?',
      'Why Do Birthdays Collide?',
      'How Long Until a Six?',
      'What Happens After Many Flips?',
      'Spot the Fake Randomness',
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
      { id: 'sm-1', name: 'What State Comes Next?' },
      { id: 'sm-2', name: 'Flip the Switch' },
      { id: 'sm-3', name: 'Remember One Bit' },
      { id: 'sm-4', name: 'Count on a Clock' },
      { id: 'sm-5', name: 'Build a Tiny Calculator' },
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
      { id: 'gr-1', name: 'Draw the Nodes and Links' },
      { id: 'gr-2', name: 'Walk Every Edge Once' },
      { id: 'gr-3', name: 'Find the Shortest Path' },
      { id: 'gr-4', name: 'Connect Without a Loop' },
      { id: 'gr-5', name: 'Color the Map' },
      { id: 'gr-6', name: 'How Much Can the Pipes Carry?' },
      { id: 'gr-7', name: 'Match the Pairs' },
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
      { id: 'll-1', name: 'Trace the Shadow' },
      { id: 'll-2', name: 'Bounce It Off a Mirror' },
      { id: 'll-3', name: 'Bend the Ray in Water' },
      { id: 'll-4', name: 'What Is the Focal Length?' },
      { id: 'll-5', name: 'Build a Telescope' },
      { id: 'll-6', name: 'Split White Light' },
    ],
    inSampleLibrary: false,
    completedCount: 0,
    lastOpenedOffsetMs: null,
    addedOffsetMs: 0,
  },
]

/** A blueprint whose course is written for real takes its name, words and lessons from the course file. */
function withRealCourse(bp: SampleCourseBlueprint): SampleCourseBlueprint & { pages?: Record<string, SiteCourse['lessons'][number]['pages']> } {
  const doc = realCourses().get(bp.id)
  if (!doc) return bp
  return {
    ...bp,
    name: doc.name,
    subject: doc.subject ?? bp.subject,
    author: doc.author ?? bp.author,
    quietLine: doc.description ?? bp.quietLine,
    hue: doc.colour ?? bp.hue,
    lessons: doc.lessons.map(lesson => ({ id: lesson.id, name: lesson.name })),
    completedCount: Math.min(bp.completedCount, doc.lessons.length),
    pages: Object.fromEntries(doc.lessons.map(lesson => [lesson.id, lesson.pages])),
  }
}

function blueprintToSiteCourse(blueprint: SampleCourseBlueprint): SiteCourse {
  const bp = withRealCourse(blueprint)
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
    lessons: bp.lessons.map(lesson => {
      const pages = 'pages' in bp ? bp.pages?.[lesson.id] : SAMPLE_LESSON_PAGES[lesson.id]
      return pages ? { ...lesson, pages } : lesson
    }),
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

/** Courses the sample activity log has finishes in (every sample course with finished lessons). */
export const SAMPLE_ACTIVITY_COURSE_IDS: readonly string[] = SAMPLE_BLUEPRINTS.filter(
  bp => bp.inSampleLibrary && bp.completedCount > 0,
).map(bp => bp.id)

/**
 * The preview build's activity log. Built from the sample Library courses'
 * own progress, so it holds exactly one finish per finished lesson and
 * agrees with every progress count on Home, the Library and Profile.
 */
export function buildSampleActivityRecords(
  todayKey: string = FIXED_PREVIEW_TODAY,
): LessonFinishRecord[] {
  return sampleFinishedLessonRecords(getSampleLibraryCourses(), todayKey)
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
