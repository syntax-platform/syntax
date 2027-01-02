// What a subject is, and every lesson type there is: where it stands, for whom it is, and whether it can still be made. This is
// the one place that says so. The Library and the planets read the subjects, the checker and the MCP read both, and nobody keeps
// a list of their own. A subject can have a course once it has a file in packages/mcp/guidance/subjects.
import type { Level } from '../level.js'

/** A subject under its key, which is what an AI sends, its folder, and the name of its file in the MCP. */
export interface Subject {
  /** What every screen calls it. */
  name: string
  /** Other words people write for the whole of it. */
  also?: readonly string[]
  /** Its topics as the Library shows them, each with the other words for it. */
  topics: Readonly<Record<string, readonly string[]>>
  /** School courses, by their code, with the other words for them. */
  courses?: Readonly<Record<string, readonly string[]>>
  /** The topics and school courses a new course can be about, when that is not all of them. */
  only?: readonly string[]
}

export const SUBJECTS = {
  maths: {
    name: 'Maths',
    also: ['math', 'mathematics'],
    topics: {
      Arithmetic: ['fractions', 'decimals', 'percentages', 'ratios', 'long division', 'times tables'],
      Algebra: ['equations', 'inequalities', 'polynomials', 'quadratics', 'factoring', 'factorising', 'linear systems'],
      Geometry: ['triangles', 'circles', 'angles', 'area', 'volume', 'pythagoras', 'analytic geometry'],
      Trigonometry: ['sine', 'cosine'],
      Calculus: ['derivatives', 'differentiation', 'integrals', 'integration', 'limits', 'differential equations'],
      Statistics: ['averages'],
      Probability: [],
      Data: ['charts'],
      'Linear Algebra': ['matrices', 'vectors'],
      'Number Theory': ['prime numbers', 'primes', 'modular arithmetic'],
    },
    courses: { MPM2D: ['grade 10 maths', 'grade 10 math'] },
  },
  english: { name: 'English', topics: { Reading: [], Writing: [], Literature: [], Grammar: [], 'Language Arts': [] } },
  science: {
    name: 'Science',
    topics: {
      Physics: [],
      Optics: ['light', 'reflection', 'refraction', 'mirror', 'lens', 'magnification', 'human eye', 'ray diagram'],
      Chemistry: ['chemical', 'atom', 'ion', 'ionic', 'covalent', 'polyatomic', 'molecule', 'molecular', 'bonding', 'compound', 'acid', 'oxyacid', 'conservation of mass', 'periodic table', 'Bohr', 'Lewis diagram', 'balancing equations', 'reaction'],
      Biology: ['cell', 'mitosis', 'cancer', 'osmosis', 'diffusion', 'tissue', 'organ', 'microscope', 'digestion', 'digestive', 'respiratory', 'circulatory', 'public health', 'medical imaging'],
      Astronomy: [],
      'Earth Science': [],
      Environment: [],
    },
    courses: { SNC2D: ['grade 10 science'] },
    only: ['Biology', 'Chemistry', 'Optics', 'SNC2D'],
  },
  coding: {
    name: 'Coding',
    also: ['computing', 'computer science', 'computers', 'programming', 'code'],
    topics: {
      Python: [],
      JavaScript: ['typescript'],
      Java: [],
      'C++': [],
      'C#': [],
      'Web Pages': ['html', 'css', 'html and css', 'web design'],
      Databases: ['sql'],
      Algorithms: ['sorting', 'recursion', 'binary search', 'graph search'],
      'Data Structures': ['linked lists', 'hash tables'],
      Logic: ['logic gates', 'boolean logic', 'logic circuits'],
      Networks: [],
      'Machine Learning': ['neural networks'],
    },
  },
  history: { name: 'History', also: ['social studies'], topics: { Civics: [], Politics: [] } },
  geography: { name: 'Geography', topics: {} },
  languages: { name: 'Languages', also: ['language'], topics: { French: [], Spanish: [], German: [], Italian: [], Mandarin: ['chinese'], Japanese: [], Latin: [], Arabic: [] } },
  arts: { name: 'Arts', also: ['art'], topics: { Music: [], Drama: [], Design: [], Film: [] } },
  business: { name: 'Business', topics: { Economics: [], Accounting: [], Finance: ['money'] } },
} as const satisfies Record<string, Subject>
export type SubjectKey = keyof typeof SUBJECTS

/** The grades of each level that has any. Middle school is one more line here, and nothing else is renamed. */
export const GRADES = { 'high-school': [9, 10, 11, 12] } as const satisfies Partial<Record<Level, readonly number[]>>
type Grades = { [L in Level]?: L extends keyof typeof GRADES ? readonly [(typeof GRADES)[L][number], ...(typeof GRADES)[L][number][]] : readonly [] }
const SCHOOL = GRADES
/** Nobody studies coding in a grade here. */
const CODE = { beginner: [], intermediate: [], advanced: [] } as const
const EVERYONE = { ...SCHOOL, ...CODE } as const

/** Where a lesson type stands and for whom it is. */
interface Stands {
  /** The one subject it belongs to, or "core" when every subject uses it. Another subject borrows it through `for`. */
  subject: SubjectKey | 'core'
  topic: string
  levels: Grades
}
/** A part of a finished lesson type that is not finished itself: the pages that fill in this field. */
export interface Half {
  field: string
  /** The pages it makes, as said to whoever may not make them: "fill-gaps with a \"language\"". */
  what: string
  reason: string
  instead: string
  /** What an author is shown in place of the lesson type's own, which may use the unfinished half. */
  purpose: string
  example: unknown
  /** The advice that is only about the unfinished half. */
  drop: RegExp
}
/** The subjects a lesson type can be for. */
export const TYPE_SUBJECTS = ['maths', 'science', 'coding'] as const satisfies readonly SubjectKey[]
export type TypeSubject = (typeof TYPE_SUBJECTS)[number]
interface Serves {
  /** The subjects it serves, and what it is for in each. "any" is for every subject, also one that is not named above. */
  for: Partial<Record<TypeSubject | 'any', string>>
  /** Where the learner makes the answer and does not pick it: what for, and how, as in "the answer is typed". */
  makes?: { what: string; how: string }
}
export type Line = Stands & ((Serves & ({ offered: true; half?: Half } | { gated: string; instead: string }))
  /** Not worked on and never offered again: how it could be passed without working anything out. */
  | { ended: string; instead: string })

// A type is offered only when the learner has to work the answer out first, on paper or in their head, and then write it. One that
// can be passed by dragging, tapping or trying until it is right has ended (N240).
/** In this order an AI is told of them, so the types on which the learner does the most come first. */
export const LESSON_TYPES: Readonly<Record<string, Line>> = {
  // Code
  workspace: { subject: 'coding', topic: 'Whole Programs', levels: CODE, offered: true, for: {
    coding: 'write a whole program of their own; the page is the whole lesson',
  } },
  'run-code': { subject: 'coding', topic: 'Reading Code', levels: CODE, offered: true, makes: { what: 'for what a program prints', how: 'typed' }, for: {
    coding: 'type what a program prints, or fill its hole, and watch it run',
  } },
  'write-code': { subject: 'coding', topic: 'First Programs', levels: CODE, offered: true, makes: { what: 'for a program', how: 'typed' }, for: {
    coding: 'write a few lines and test them',
  } },
  'drive-rover': { subject: 'coding', topic: 'First Programs', levels: { beginner: [] }, offered: true, for: {
    coding: 'drive a rover with a first program, an if or a loop',
  } },
  'logic-gates': { subject: 'coding', topic: 'Logic', levels: CODE, offered: true, for: {
    coding: 'finish a circuit of AND, OR and NOT, for logic and binary only',
  } },

  // Write
  keypad: { subject: 'core', topic: 'One Answer', levels: EVERYONE, offered: true, makes: { what: 'for a number to work out', how: 'typed' }, for: {
    any: 'type a number they worked out on paper',
    maths: 'work out a length, an angle or a root on paper, and type it',
    science: 'work out a measured amount on paper, like a speed, and type it',
  } },
  solution: { subject: 'maths', topic: 'Algebra', levels: SCHOOL, offered: true, makes: { what: 'for a question worked out line by line', how: 'worked out line by line' }, for: {
    maths: 'solve an equation or a word problem line by line, as on paper',
    science: 'work out a distance, an angle or a height from a formula',
  } },
  problem: { subject: 'maths', topic: 'Analytic Geometry', levels: SCHOOL, gated: 'It is too dense on a phone.', instead: 'keypad', for: {
    maths: 'work a whole word problem from a plan to its answer',
    science: 'work a whole word problem from a plan to its answer',
  } },
  plot: { subject: 'maths', topic: 'Graphs', levels: SCHOOL, offered: true, makes: { what: 'for a line or a point whose place they work out', how: 'put in its place' }, for: {
    maths: 'work out where a line, a vertex or a zero goes, and put it there',
    science: 'work out where a measurement or a line goes, and put it there',
  }, half: {
    field: 'sliders',
    what: 'plot with "sliders"',
    reason: 'A slider is moved until the picture looks right.',
    instead: 'draggable "points"',
    purpose: 'The learner works out where a point or a line goes, and puts it there. The question gives what to work it out from, never "drag until it fits".',
    example: {
      prompt: 'A line goes through A(0, 0) and its slope is 2. Work out where it is at x = 3, and put B there.',
      x: { min: -5, max: 5, label: 'x' }, y: { min: -7, max: 7, label: 'y' },
      points: [{ name: 'A', x: 0, y: 0, drag: 'none' }, { name: 'B', x: 3, y: 0, drag: 'y', step: 1 }],
      shapes: [{ shape: 'line', of: ['A', 'B'] }],
      goal: { say: 'B is at (3, 6).', all: [{ value: 'B.y', equals: 6 }] },
      why: 'A slope of 2 goes up 2 for each 1 across, so 3 across goes up 6.',
      wrong: 'B is {B.y} up. Each step across goes up 2, so 3 steps go up 3 times 2.',
    },
    drop: /slider/i,
  } },

  // Think it through
  'maths-simulation': { subject: 'maths', topic: 'Graphs and Data', levels: SCHOOL, offered: true, for: {
    maths: 'work a value out, then make a graph, a balance or data show it',
  } },
  'science-simulation': { subject: 'science', topic: 'Light and Reactions', levels: SCHOOL, offered: true, for: {
    science: 'work out what will happen, then set it up and see whether it does',
  } },
  'put-in-order': { subject: 'core', topic: 'Causes and Proofs', levels: EVERYONE, offered: true, makes: { what: 'for lines or causes where each needs the one before', how: 'put in order' }, for: {
    any: 'order causes where each needs the one before',
    maths: 'order the lines of a proof, where each needs the one before',
    science: 'order the stages of a process, where each needs the one before',
    coding: 'put the lines of a program in order',
  } },
  'choose-one': { subject: 'core', topic: 'Predictions', levels: EVERYONE, offered: true, for: {
    any: 'say what will happen before they see it, or find the mistake',
    maths: 'find the slip in worked steps, or choose the method',
    science: 'predict what will happen before they see it',
    coding: 'say what a program will show',
  } },

  // Read
  introduction: { subject: 'core', topic: 'Opening a Course', levels: EVERYONE, offered: true, for: {
    any: 'open the course: what it is about, and what they will be able to do',
  } },
  text: { subject: 'core', topic: 'Explanations', levels: EVERYONE, offered: true, for: {
    any: 'say why it is so',
    maths: 'say why the method works',
    science: 'name the cause of what they just saw',
    coding: 'explain what the program they just ran did',
  } },
  passage: { subject: 'core', topic: 'Sources', levels: EVERYONE, offered: true, for: {
    any: 'read a source, and use it to answer',
    science: 'read a report or a table of results, and judge what it proves',
  } },

  // Ended
  'read-code': { subject: 'coding', topic: 'Reading Code', levels: CODE, ended: 'A program is read, and nothing is worked out.', instead: 'run-code, which asks what it prints, or text with the program beside the words' },
  'take-hold': { subject: 'maths', topic: 'Algebra', levels: SCHOOL, ended: 'A picture is pulled until it fits.', instead: 'keypad, with a figure in the question' },
  'move-shape': { subject: 'maths', topic: 'Geometry', levels: SCHOOL, ended: 'A shape is moved until it fits.', instead: 'keypad, with a figure in the question' },
  'change-and-see': { subject: 'maths', topic: 'Algebra', levels: SCHOOL, ended: 'Sliders are moved until the goal is met.', instead: 'keypad for the number that meets the goal' },
  'choose-points': { subject: 'maths', topic: 'Graphs', levels: SCHOOL, ended: 'Points are pressed until the right ones are found.', instead: 'keypad for the number at that point' },
  'choose-many': { subject: 'core', topic: 'Facts', levels: EVERYONE, ended: 'Boxes are ticked until the right ones are found.', instead: 'keypad or choose-one' },
  'build-from-tiles': { subject: 'core', topic: 'Lines of Maths and Code', levels: EVERYONE, ended: 'The pieces of the answer are on the screen.', instead: 'keypad, where the whole line is written' },
  'match-pairs': { subject: 'core', topic: 'Facts', levels: EVERYONE, ended: 'The last pairs answer themselves.', instead: 'keypad or choose-one' },
  'fill-gaps': { subject: 'core', topic: 'Facts', levels: EVERYONE, ended: 'The words of the answer are on the screen.', instead: 'keypad or choose-one, or write-code for code' },
  'solve-clues': { subject: 'core', topic: 'Logic', levels: EVERYONE, ended: 'Things are moved until the clues are met.', instead: 'keypad or put-in-order' },
}
