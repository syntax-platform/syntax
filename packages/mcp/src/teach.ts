// What an AI is told while it makes a course. ChatGPT is not made to read a server's skills, and most apps show their AI
// only the first lines of its instructions; what every AI does read is the answer to its own call. So the ways of
// teaching are handed out in answers, at the moment each is needed: how the subject is taught, before the plan; how a
// page is written, before the first lesson; what comes next, after each one. The rules a plan and a lesson are held to
// are the course's own, in packages/course/src/plan.ts.
import { ALL_OFFERED, howAnswered, LEVEL_NAMES, LEVELS, somethingToMake, wordsFor, type CourseDoc, type LessonTypes, type LessonDoc, type Level, type Offers } from '@syntax-platform/course'
import { rulesOf, type WORK_LANGUAGES } from '@syntax-platform/course/languages'
import { ANGLES, asSent, byAsking, CHANCE_PAGE, CIRCUIT_PAGES, EXAMPLE_LESSONS, flatPage, LEARNED_BY, levelOf, namedBy, nextLesson, OWN_QUIZ, OWN_SITE, PICTURE_ASK, planInEnglish, PRINT_JS, PRINT_PAGE, ROUNDED_PAGE, runsHere, SENTENCE, SITE_PAGE, standsAlone, subjectWords, turnsOn, TYPED_PAGES, wayOf, workIn, type Plan, type PlanInput, type Teaching, type Way } from '@syntax-platform/course/plan'
import { appCalled, APPS } from './apps.ts'
import { ASKING, givenAt, LEVEL_NOTES, REFERENCES, SUBJECT_NOTES } from './directions.ts'

/** A part of what Syntax hands out, under its heading: the first parts of the skills for this moment, and their examples
 *  in an app whose file in apps/ asks for them. `app` is any name the app gave. */
const told = (heading: string, moment: Parameters<typeof givenAt>[0], app: string | undefined, course: { level?: Level; subject?: string } = {}) => {
  const tuned = appCalled(app)
  return `## ${heading}\n\n${givenAt(moment, { ...course, examples: tuned ? APPS[tuned].examples : false })}`
}

const BEGINS = /\b(?:beginn\w*|never|new to|no (?:experience|background|knowledge)|from (?:scratch|zero|nothing|the start)|first time|knows? nothing|not (?:yet )?(?:written|coded))\b/i
/** The lessons of a topic in a good order, for the topics asked for most. A beginner's plan is about the first part, so
 *  the parts after it are only named. */
export function orderFor(subject: Teaching, topic: string, learner = ''): string | undefined {
  const own = REFERENCES.filter(one => one.subject === (wayOf(subject, topic) === 'puzzles' ? 'maths' : subject))
  // A language nobody wrote an order for still starts with the same first phrases.
  const text = (own.find(one => one.when && new RegExp(one.when, 'i').test(topic)) ?? own.find(one => !one.when))?.text
  const [first, ...later] = text?.split(/\n+(?=## Part [2-9])/) ?? []
  return !later.length || !BEGINS.test(learner) ? text : `${first}\n\nLater parts: ${later.map(one => /^## Part \d+: (.+)/.exec(one)?.[1]).join('; ')}.`
}

/** Shows that the answer with the teaching in it was seen, for this subject at this level. It changes when the teaching does. */
export function keyOf(subject: Teaching, level: Level): string {
  let hash = 5381
  for (const char of SUBJECT_NOTES[subject]! + LEVEL_NOTES[level]! + givenAt('plan')) hash = (Math.imul(hash, 33) ^ char.codePointAt(0)!) >>> 0
  return `${subject}-${level}-${hash.toString(36).slice(-4)}`
}
/** What a level takes as known, how it speaks and what it asks; and one explanation written for it. */
function levelNotes(level: Level): { ways: string; did: string; explanation: string } {
  const [ways, did, ...explanation] = LEVEL_NOTES[level]!.split(/\n\n(?!- )/)
  return { ways: ways!, did: did!, explanation: explanation.join('\n\n') }
}

const EXAMPLE = {
  name: 'Changing a Variable', can: 'change a stored price and say what prints',
  harder: 'after printing, they store a price and change it; a start is given',
  asks: 'Why does the 9 stay on the screen when `price` is 7 now?',
  teach: '`print` shows what `price` holds at that moment, and nothing goes back to change it',
  by: 'keypad: work out what the second print shows',
  words: [{ word: 'variable', means: 'a name for a value the program keeps' }], trap: 'thinking the first print changes too, and answering 9 and 9',
}

const FOUND_BY_ASKING = 'The first page says in one plain sentence what they are learning, beside the smallest example. They find an idea out on two or three small questions about one picture or case, with one thing changed each time: 1 pump, then 2, then 4. Then one text page answers the one thing they ask now.'
function foundOn(way: Way, topic: string, offers: Offers, rover: boolean): string {
  const pages = LEARNED_BY[way].filter(([kind]) => offers.get(kind) && runsHere(kind, way, topic) && !(kind === 'logic-gates' && !LOGIC.test(topic)) && !(kind === 'drive-rover' && !rover) && !(way === 'maths' && DRAWS.includes(kind) && !DRAWN.test(topic)))
  const offered = new Set(pages.map(([kind]) => kind))
  const turns = turnsOn(way, offers).filter(kind => offered.has(kind)).join(', ').replace(/, ([^,]+)$/, ' or $1')
  return `The pages it can be learned by: ${pages.map(([kind, does]) => (does ? `${kind} (${does})` : kind)).join(', ')}.${turns && ` Half the lessons or more turn on ${turns}.`}${pages.some(([kind]) => kind === 'change-and-see') ? ' If "by" starts with change-and-see, say the result they make, never the control they set.' : ''}${byAsking(way, offers) ? ` ${FOUND_BY_ASKING}` : ''}`
}
const isClaude = (app: string | undefined) => /\bclaude\b/i.test(app ?? '')
/** In Claude nobody is asked for a level: directions/asking.md says why. */
const askPart = (app: string | undefined) => `## Ask\n\n${ASKING[isClaude(app) ? 'claude' : 'other']}`

/** The answer when the request leaves open what would change the course. It holds no teaching, so there is nothing to
 *  go on with but the question; "ready" always goes on, so nobody is asked twice or kept from beginning. */
export const askFirst = (app?: string) => [
  `Nothing is planned yet. If the person has answered a question of yours in this chat${isClaude(app) ? ', or only their level is open' : ''}, do not ask${isClaude(app) ? '' : ' again'}: call plan_course now with subject, topic, level, learner and request "ready", and no lessons yet. If not, ask them first.`,
  askPart(app),
  'When they have replied, call plan_course again with request "ready", the level, what they said in "learner", and no lessons yet.',
].join('\n\n')

const withWord = (topic: string) => subjectWords(topic).map(word => `"${word}"`).join(' or ') || 'the word for its subject'
/** The guide topic that holds the rest of this subject's teaching, for an app that cannot open a skill. */
const guideOf = (subject: Teaching, topic: string) => (wayOf(subject, topic) === 'maths' || wayOf(subject, topic) === 'puzzles' ? 'teaching-maths' : subject === 'code' ? 'teaching-code' : undefined)
/** The topic file for this course, if one was written: java, python, quadratics. */
const noteOf = (subject: Teaching, topic: string) => {
  const own = REFERENCES.filter(one => one.subject === (wayOf(subject, topic) === 'puzzles' ? 'maths' : subject))
  const found = own.find(one => one.when && new RegExp(one.when, 'i').test(topic))
  return found?.path.replace(/^topics\//, '').replace(/\.md$/, '')
}
const theyDo = (by: string, offers: Offers) => {
  const does = byIn(by, offers).replace(/^[^:]*:\s*/, '')
  return /^they\b/i.test(does) ? `${does[0]!.toUpperCase()}${does.slice(1)}.` : `They then ${does}.`
}

/** How a course is planned, and what to send. A call that says nothing about the request is told when to ask. */
export function howToPlan({ subject, topic, request, learner, ...sent }: Pick<PlanInput, 'subject' | 'topic' | 'request'> & { level?: Level; learner?: string; goal?: string }, app?: string, offers: Offers = ALL_OFFERED): string {
  if (request === 'open' || request === 'school') return askFirst(app)
  const order = orderFor(subject, topic, learner)
  const way = wayOf(subject, topic)
  const level = levelOf({ subject, learner, ...sent })
  return [
    `Nothing is saved yet. Read this, then call plan_course again with the same subject, topic and learner, key "${keyOf(subject, level)}", level "${level}", name, picture, goal and lessons. Look nothing else up besides guide for how the subject is taught: that answer shows every lesson type and a whole lesson.`,
    ...(request ? [] : [askPart(app)]),
    wordsFor(told('Plan', 'plan', app), offers),
    `## This level: ${LEVEL_NAMES[level]}\n\n${sent.level ? '' : `You did not say a level, so Syntax took this one. If it is another (${LEVELS.join(', ')}), call plan_course again with it and no lessons.\n\n`}The first lesson starts here. Nothing from the years before it, unless they asked for the basics.\n\n${levelNotes(level).ways}`,
    `## The opening\n\nThe first lesson of a new course is the opening. Page 1 is a full page: what this subject is, in plain sentences, beside the smallest example. Page 2 is a full page: what this course will teach, in sentences, not a list. Then they try one small thing.${offers.get('workspace') ? ' Lesson 1 is never a workspace.' : ''} Later lessons open on a try, then one text page says the new idea.`,
    `## The climb\n\nLesson 1 opens, then a first win. Each later lesson adds one new thing and gives less help. The last is the goal alone. On every lesson send "harder": what this lesson adds, and how much help is left.`,
    `## This subject\n\n${wordsFor(SUBJECT_NOTES[way]!, offers)}${guideOf(subject, topic) ? `\n\nThis is how ${topic} is taught. Keep subject "${subject}" and topic "${topic}". Call guide and ask for ${guideOf(subject, topic)}${noteOf(subject, topic) ? `, or for ${noteOf(subject, topic)}` : ''}, for the rest of how it is taught. A new course does not wait for that call.` : ''}`,
    ...(order ? [`${wordsFor(order, offers)}\n\nLesson 1 is the opening. The first item below is that lesson's try, not a second lesson. Then plan four more from this list, in this order, that the goal needs. Skip any the learner already knows or the goal does not use, and name them in later.`] : []),
    foundOn(way, topic, offers, isDriven({ topic, learner, goal: sent.goal })),
    `The course's "name": 2 to 5 words, at most 32 letters, for a card that says nothing else, so ${withWord(topic)} is in it. The rest says what they will do or make: "Discounts and Percentages", "Make a Quiz in Python". No colon, no "from Zero", and no riddle that hides the subject, like "Why the Water Leaves".\n"picture": ${PICTURE_ASK}`,
    `One lesson of a plan looks like this:\n${asWritten(offers.get('keypad') ? EXAMPLE : { ...EXAMPLE, by: 'choose-one: say what the second print shows' })}`,
  ].join('\n\n')
}
const shownPage = (...page: Parameters<typeof flatPage>) => asWritten(flatPage(...page))

/** Written as in a program, with bare names and single quotes. An answer travels as JSON, where every double quote takes
 *  two signs, and this is the longest thing an AI reads. */
export function asWritten(value: unknown): string {
  if (typeof value === 'string') return value.includes("'") ? JSON.stringify(value) : `'${JSON.stringify(value).slice(1, -1).replaceAll('\\"', '"')}'`
  if (Array.isArray(value)) return `[${value.map(asWritten).join(',')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([name, one]) => `${/^\w+$/.test(name) ? name : `'${name}'`}:${asWritten(one)}`).join(',')}}`
  return String(value)
}

/** What each is for, as an AI reads it. */
const USEFUL: Record<string, string> = {
  'take-hold': 'to find the idea by hand: they pull, tap or take away parts of the picture until the goal is true. The best page there is for the main idea of a lesson, where it can be handled',
  text: 'to explain what they just did, {body} with an empty line between paragraphs. Markdown is drawn: a short program may sit in a fenced block',
  passage: 'for a text over 120 words, such as a story, poem or source, with about four questions after it: {title, author, source, text}. A question on some of its words copies them in mark, beside kind',
  'choose-one': 'to predict or judge. To find the graph that fits a rule, send four choices with only {graph: "x^2 - 4"}, no label', 'choose-many': 'to find everything that fits: a choose-one with right: true on more than one', 'choose-points': 'to choose on a graph itself, one point or every one that fits: where it turns, where it falls, which month. {prompt, x: {min, max}, y: {min, max}, curves: [{formula}], points: [{x, y, right: true}, {x, y, hint}]}', 'move-shape': 'to slide, turn, mirror or stretch a shape: the learner fills in the move, and on Check the shape does it. {prompt, x: {min, max}, y: {min, max}, shape: [[1, 1], [1, 3], [4, 1]], moves: [{slide: [3, -2]}] or {turn: 90} or {mirror: ["x", 0]} or {stretch: 2}}', 'logic-gates': 'to finish a circuit of logic gates: "?" on outputs asks what comes out, on inputs or gates what is missing, and on Check the signal runs. {prompt, inputs: [{name: "A", is: 1}, {name: "B", is: 0}], gates: [{name: "g", is: "AND", of: ["A", "B"]}], outputs: [{from: "g", is: "?"}]}', 'drive-rover': 'to finish a short Python program and watch a rover drive a map just as it says: first commands in a row, then a while, then an if, then both. Commands: forward() drives one step, so a road from [0, 0] to [2, 0] takes two; left() and right() turn on the spot. Conditions: at_goal(), road_ahead(), road_left(), road_right(), with not. ___ is a whole command or a whole condition. Any program that gets there is right. {prompt: "Drive the rover to the star.", roads: [[[0, 0], [2, 0], [2, 2]]], start: {at: [0, 0], faces: "east"}, goals: [[2, 2]], code: "while ___:\\n    forward()\\n___\\nforward()\\nforward()", answers: ["road_ahead()", "left()"], why}. x goes east, y north, both from 0 up; the learner sees no numbers, so say "the star", never "[2, 2]". closed: [[[1, 0], [1, 1]]] shuts a road', 'match-pairs': `to tell 3 to 5 lookalikes apart: {prompt, why, pairs: [{left: '7 % 2', right: '1', hint: '% gives what is left.'}]}. hint fits any wrong one`,
  'put-in-order': 'for 3 to 6 lines of code or causes, as texts in the right order, each needing the one before. A line may come twice. Never a ranking or steps that work in another order too',
  'fill-gaps': 'to write part of a line of code or a sentence. Leave out the part this lesson teaches, never a name they have not seen', keypad: 'to work out a number', 'build-from-tiles': 'to build a line of maths from numbers and single letters, with one = sign; never f(a)',
  'change-and-see': `to try out a circuit, a price, a force. Syntax works out the answer. A control with only a name is a switch, {name: 'gas', choices: ['Oxygen', 'Neon']} tested as gas = 'Oxygen'. Names are one_word, labels are read. Formulas: + - * / ^ = != < > and or not if(test, this, that) sqrt min(a, b, c) sin(angle * pi / 180). The goal tests a result, never a control, and the prompt says its number: "Make the bill exactly £60". It may be most(profit) or least(cost). What follows is a result too: customers = 100 - price / 2. No numbers in why`,
  'solve-clues': 'to work out an order or a match of 4 to 6 things. things stand in the right order; Syntax mixes them. Send the one or two true clues this page is about: Syntax adds more until one answer is left, so never solve or test it yourself. Clues say: is not, is 1st or 2nd, before, just before, next to, not next to. Each has other names and clues than the last',
  plot: 'to move something and see what changes', 'read-code': 'to walk through a program note by note', 'run-code': 'to finish a Python program of 3 to 8 lines, one or two holes, and watch it run. Syntax runs it with every answer: each has to run, and a wrong one has to print something else. say tells what it then did', workspace: 'to write a real program with files and tests. It is a whole lesson: send no other page. teach explains one new thing, its sample is not the answer. Syntax runs the solution before it saves, and one that fails a test is refused with what it gave',
  'write-code': 'to write and run Python, JavaScript or TypeScript. when runs the same program with another value from above, so every branch is tested. Test a function with {run: "double(4)", gives: 8} instead',
}
const READ_JAVA = { title: 'Printing a Line', body: 'This line prints Hi.', language: 'java', code: 'System.out.println("Hi");', notes: [{ on: 'System.out.println("Hi");', say: 'This line prints Hi.', try: { put: 'System.out.println("Go");', see: 'Now the line prints Go.' } }, { on: '"Hi"', say: 'The quotes mark Hi as text. They stay off the screen.' }, { on: ';', say: 'The semicolon ends the line.' }] }
const READ_PYTHON = { title: 'Printing a Line', body: 'This line prints Hi.', language: 'python', code: 'print("Hi")', notes: [{ on: 'print("Hi")', say: 'This line prints Hi.', try: { put: 'print("Go")', see: 'Now the line prints Go.' } }, { on: '"Hi"', say: 'The quotes mark Hi as text. They stay off the screen.' }] }
/** Lesson types whose line above says all there is to send. */
const TOLD = ['choose-many', 'choose-points', 'move-shape', 'logic-gates', 'drive-rover', 'match-pairs']
/** Lesson types that would be the wrong tool for a subject, or that no course on it ever used. */
const LEAVE_OUT: Partial<Record<Way, string[]>> = {
  code: ['passage', 'plot', 'choose-points', 'move-shape', 'build-from-tiles', 'solve-clues', 'change-and-see'], maths: ['passage', 'read-code', 'run-code', 'write-code', 'put-in-order', 'solve-clues', 'change-and-see', 'logic-gates'], science: ['read-code', 'run-code', 'write-code', 'build-from-tiles'],
  language: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'change-and-see', 'solve-clues'], history: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code'],
  writing: ['plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'keypad', 'change-and-see', 'solve-clues'], other: ['build-from-tiles', 'read-code', 'run-code', 'write-code'],
  puzzles: ['passage', 'plot', 'choose-points', 'move-shape', 'build-from-tiles', 'read-code', 'run-code', 'write-code', 'put-in-order', 'change-and-see'],
}
/** Maths that is drawn, or written with letters. Percentages and chances need neither page. */
const DRAWN = /algebra|pythag|hypotenuse|equation|function|graph|slope|\blines?\b|quadratic|parabola|polynomial|factor|bracket|expand|calculus|derivative|integral|trig|\bsine|cosine|triangle|geometr|vector|\bangle|transformation|rotat|reflect/i
const DRAWS = ['plot', 'choose-points', 'move-shape', 'build-from-tiles']
/** Lesson types with a long example that few lessons need. They are named, and read_lesson_types has the rest. */
const LOOKED_UP: Partial<Record<Way, string[]>> = { other: ['plot', 'passage'], science: ['plot', 'passage'], history: ['change-and-see'] }
/** A circuit is drawn from its formulas, which nobody guesses from a page about something else. */
const CIRCUITS = /circuit|electric|voltage|\bohm/i
/** Gates belong to what a computer is made of, and to logic itself. */
const LOGIC = /\blogic(?:al)?\b|boolean|\bgates?\b|truth table|\bbinary\b|digital circuit|\badders?\b|how (?:a )?computers? work/i
/** A rover on a road shows order, loops and conditions, and nothing else about programs. */
const DRIVEN = /\bloops?\b|\bwhile\b|condition|\bif\b|\belse\b|control flow|sequence|algorithm|\brobots?\b|\brover|(?:start|begin|intro|basic|first|learn|think)\w*\b.*(?:program|cod(?:e|ing)|python)|(?:program|cod(?:e|ing)|python)\w*\b.*(?:start|begin|intro|basic|first)/i
/** A topic as wide as "Python" says nothing of it. Then what they asked for does. */
const ASKS_FOR_IT = /\bwhile[ -]loops?\b|\bif[ -]statements?\b|\brobots?\b|\brovers?\b/i
const isDriven = ({ topic, learner = '', goal = '' }: { topic: string; learner?: string; goal?: string }) => DRIVEN.test(topic) || ASKS_FOR_IT.test(`${learner} ${goal}`)
const NO_CIRCUIT = ['plot', 'solve-clues']
/** Luck has to be seen to be believed, and "play" is easy to miss in a list of options. */
const CHANCES = /probabilit|chance|\bodds\b|\bdice\b/i
const saidBy = (plan: Plan, next: Plan['lessons'][number]) =>
  plan.lessons.slice(0, plan.lessons.findIndex(one => one.id === next.id) + 1)
    .flatMap(one => [one.name, one.can, one.asks, one.teach, one.by, ...one.words.map(({ word }) => word)])
    .join(' ')
const ownEnding = (plan: Plan, next: Plan['lessons'][number], offers: Offers): string => {
  if (next !== plan.lessons.at(-1) || !offers.get('write-code')) return ''
  const said = saidBy(plan, next)
  const python = /python/i.test(plan.topic)
  if (python && !(/\binput\b/i.test(said) && /\bif\b/i.test(said))) return ''
  const [own, needs] = plan.subject !== 'code' ? [] : python ? [OWN_QUIZ, '`input()` and `if`'] : /\bhtml|web ?(?:page|site)/i.test(plan.topic) ? [OWN_SITE, 'those tags'] : []
  return own ? `This is the last lesson, so its last page is one of the learner's own. If they have met ${needs}, send this page ${planInEnglish(plan) ? 'as it stands' : 'in the language of the course'}, after they have mended or built the whole thing once:\n${shownPage('write-code', own)}` : ''
}
const WRITES_SITE = 'to write a web page, HTML with its CSS in a <style>. The learner sees the page as they type. A test looks at it: find with text, has, count: 3, or style: {color: "brown"}. Every value a test wants stands in the prompt'
const PROGRAMS = /python|javascript|typescript|\b(?:js|ts|react|node)\b/i
const SITES = /\bhtml|\bcss\b|\bweb ?(?:page|site|dev)/i

/** Taught in maths first. */
const drawsIn = (way: Way, lessonTypes: LessonTypes) => way === 'maths' && !!lessonTypes.get('take-hold')

/** What is typed is drawn: a line with every key, and a side when it is checked. */
const FOLLOWS = `"answer" in a graph over it is what the learner types. In a curve the line is drawn as they type; as the end of a side or an angle it grows there on Check`
const SIDES = /triangle|pythag|hypotenuse|geometr/i
const LINES = /linear|slope|\blines?\b|graph/i
/** Of the languages there are, only the one this course is on. Its example is proved on the real engine. */
function workRow(line: string, language: (typeof WORK_LANGUAGES)[number]): string {
  const { main, libraries, advice, sample } = rulesOf(language)
  return `${line}. ${main} runs, and can bring in only its other files and ${libraries.map(library => library.name).join(', ')}.${libraries.some(library => library.large) ? ` Of these, ${libraries.filter(library => library.large).map(({ name, gives }) => `${name} gives ${gives}`).join('; ')}. Use them only when the lesson is about them: they take a while to arrive.` : ''} ${advice.join(' ')}\n  ${shownPage('workspace', sample)}`
}

/** The lesson types. The whole lesson beneath shows most of them in use, so only the others bring an example. */
function lessonTypesText(lessonTypes: LessonTypes, { subject, topic, ...plan }: Plan): string {
  const way = wayOf(subject, topic)
  const shown = new Set(EXAMPLE_LESSONS[way].pages.map(page => page.kind))
  return lessonTypes.list().filter(({ kind }) => runsHere(kind, way, topic) && (kind !== 'take-hold' || drawsIn(way, lessonTypes)) && !LEAVE_OUT[way]?.includes(kind) && !(kind === 'solve-clues' && !planInEnglish(plan)) && !(way === 'maths' && DRAWS.includes(kind) && !DRAWN.test(topic)) && !(kind === 'logic-gates' && !LOGIC.test(topic)) && !(kind === 'drive-rover' && !(way === 'code' && isDriven({ topic, ...plan }))) && !(CIRCUITS.test(topic) && NO_CIRCUIT.includes(kind)) && (kind !== 'write-code' || PROGRAMS.test(topic) || SITES.test(topic))).map(({ kind, purpose, example }) => {
    const line = `- ${kind}: ${USEFUL[kind] ?? purpose}`
    if (kind === 'change-and-see' && CIRCUITS.test(topic)) return `${line}\n${CIRCUIT_PAGES.map(input => `  ${shownPage(kind, input)}`).join('\n')}`
    if (kind === 'change-and-see' && CHANCES.test(topic)) return `${line}. play tries a chance out 20 times\n  ${shownPage(kind, CHANCE_PAGE)}`
    if (kind === 'write-code' && !PROGRAMS.test(topic)) return `- ${kind}: ${WRITES_SITE}\n  ${shownPage(kind, SITE_PAGE)}`
    if (kind === 'write-code') return `${line}. Example for the shape only; yours uses the new line this lesson teaches\n  ${shownPage(kind, /python/i.test(topic) ? PRINT_PAGE : PRINT_JS)}`
    if (kind === 'keypad' && ANGLES.test(topic)) return `${line}. A length or an angle that does not come out whole: write the calculation, in degrees, and Syntax works it out, takes the calculation or the number, and names the usual slips\n  ${shownPage(kind, ROUNDED_PAGE)}${SIDES.test(topic) ? `\n  ${FOLLOWS}\n  ${shownPage(kind, TYPED_PAGES.side.input, TYPED_PAGES.side.before)}` : ''}`
    if (kind === 'read-code') return `${line}\n  ${shownPage(kind, /\bjava\b(?!\s*script)/i.test(topic) ? READ_JAVA : READ_PYTHON)}`
    if (kind === 'workspace') return workRow(line, workIn(topic)!)
    if (kind === 'keypad' && way === 'maths' && DRAWN.test(topic)) {
      const typed = SIDES.test(topic) ? TYPED_PAGES.side : LINES.test(topic) ? TYPED_PAGES.line : null
      return `${line} or an expression. Where it must be written one way, form: 'factored', 'expanded' or 'fraction'${typed ? `. ${FOLLOWS}\n  ${shownPage(kind, typed.input, typed.before)}` : ''}`
    }
    if (shown.has(kind) || TOLD.includes(kind)) return line
    if (LOOKED_UP[way]?.includes(kind)) return `${line}. Call read_lesson_types before you use it`
    return `${line}\n  ${shownPage(kind, kind === 'fill-gaps' && subject !== 'code' ? SENTENCE : example as Record<string, unknown>)}`
  }).join('\n')
}

/** What to write now. In the chat that made the plan it is short; in a new one it is all there is. */
/** A plan made before a lesson type was put aside may still name it. What happens on the page is worth keeping. */
const byIn = (by: string, offers: Offers) => (namedBy({ by }).every(kind => offers.get(kind)) ? by : by.replace(/^[^:]*:\s*/, '')).replace(/[.]$/, '')
const briefOf = (plan: Plan, lesson: Plan['lessons'][number], number: number, whole: boolean, offers: Offers) => [
  `Lesson ${number}, "${lesson.name}" (lessonId "${lesson.id}").${whole ? ` After it the learner can ${lesson.can.replace(/[.]$/, '')}.` : ''}${lesson.harder ? ` Harder than the last: ${lesson.harder.replace(/[.]$/, '')}.` : ''}`,
  ...(number === 1 ? ['This is the opening. Write it in your own words. Use 3 to 6 pages. Page 1 is a text page: what this subject is, beside the smallest example. Page 2 is a text page: what this course will teach, in sentences, not a list. Then they try one small thing.'] : standsAlone(lesson, offers) ? [] : [`Write 7 to 9 pages about this one thing: ${wayOf(plan.subject, plan.topic) === 'code' && offers.get('read-code') ? 'a read-code or two quick tries' : 'two quick tries'}, one text page, harder questions, and a last one where the usual mistake looks right. From page 2 on, change what they do, not only the numbers. The last question does not say the mistake.`]),
  ...(standsAlone(lesson, offers) ? [`It is one page, a workspace, and nothing beside it. ${lesson.asks ? `Its "teach" answers: "${lesson.asks}"` : 'Its "teach" says one thing.'}${whole ? ` The answer: ${lesson.teach.replace(/[.]$/, '')}.` : ''} ${theyDo(lesson.by!, offers)} The sample in "teach" uses other names and values than the answer. Until they have learned methods, a test is what the program prints: {"prints": "15"}, with no "run".`]
    : lesson.asks ? [`${number === 1 ? 'The opening pages say what it is. Then they try. After that they wonder' : 'After the first tries they wonder'}: "${lesson.asks}" The text page answers that and nothing else.${number === 1 ? '' : ' Page 1 asks without that new word.'}${whole ? ` The answer: ${lesson.teach.replace(/[.]$/, '')}.` : ''}`] : whole ? [`What the text page says: ${lesson.teach.replace(/[.]$/, '')}.`] : []),
  ...(lesson.by && !standsAlone(lesson, offers) ? [namedBy(lesson).includes('write-code') && number > 1 ? 'They first see a finished program on page 1. They write the new line on the last page.' : `They find it out on ${number === 1 ? 'a page after the opening' : byAsking(wayOf(plan.subject, plan.topic), offers) ? 'the first two or three pages, with one thing changed each time' : 'page 1 or 2'}: ${byIn(lesson.by, offers)}.${/^change-and-see\b/.test(lesson.by) && offers.get('change-and-see') ? ' The question asks for the result, never what to set: "Make the new price £24", not "Set the discount to 20%". The goal tests that result, never a control.' : ''}`] : []),
  ...(lesson.words.length ? [`New words: ${lesson.words.map(({ word, means }) => (whole ? `${word} (${means.replace(/[.]$/, '')})` : word)).join('; ')}. Say what a new word means before a question uses it.`] : []),
  ...(lesson.trap ? [`Catch this mistake: ${lesson.trap.replace(/[.]$/, '')}. The last question does not say the mistake.`] : []),
  ...(wayOf(plan.subject, plan.topic) === 'maths' ? ['Each percentage is of that thing\'s own price, never of a total made of different things. A question gives every price the learner needs.', ...(number === 1 ? [] : ['Page 1 lets them find the idea out. The rule waits for the text page.'])] : []),
  ...(wayOf(plan.subject, plan.topic) === 'code' ? ['Use only lines this lesson and earlier lessons taught. This lesson uses the new line it teaches.'] : []),
  ...(offers.get('write-code') && PROGRAMS.test(plan.topic) && !standsAlone(lesson, offers) ? ['This lesson ends with a write-code page. They write the new line, and running it shows what it does.'] : []),
  ...(lesson.source ? [`Read ${lesson.source} first, if you can open it, for the facts. Use your own words.`] : []),
].join('\n')

/** "3 of 8" */
const madeOf = (plan: Plan, course: Pick<CourseDoc, 'lessons'> | null) =>
  `${plan.lessons.filter(lesson => course?.lessons.some(made => made.id === lesson.id)).length} of ${plan.lessons.length}`

/** What is said to the person at the end. */
const LAST_WORD = 'Then tell them in two sentences what they can now do and at which level, with the `open` link, and offer the next part. Paste no lessons into the chat. If you remember a mistake, mend it first with edit_course.'

const KEEP_GOING = 'Write the lessons one at a time with write_lesson, starting now. Draft nothing first: work each answer out in its `why`, and Syntax checks the lesson and says what to mend. Do not stop, ask or report until the last is made; each one shows in Syntax as it is saved.'

/** The answer to a plan that was kept: how a page is written, and the first lesson. */
export const planKept = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, lessonTypes: LessonTypes, app?: string): string =>
  howToWrite(plan, course, lessonTypes, app, `The plan is saved: "${plan.name}"${plan.level ? `, level ${LEVEL_NAMES[plan.level]}` : ''}, ${plan.lessons.length} lessons, courseId "${courseId}". ${KEEP_GOING}`, false)

/** The answer in a new chat about a course whose plan is not finished: all it takes to write the next lesson. */
export const planGoesOn = (plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'> | null, lessonTypes: LessonTypes, app?: string): string =>
  howToWrite(plan, course, lessonTypes, app, `This course has a plan: "${plan.name}", courseId "${courseId}", ${madeOf(plan, course)} lessons made. Go on with it now; there is nothing to read or plan again. ${KEEP_GOING} Lessons already written stay. To change a lesson not yet written, or to add lessons, call plan_course with this courseId, key "${keyOf(plan.subject, levelOf(plan))}", level, name, goal and the lessons still to write.`, true)

/** A later lesson's shape, about something few people ask for. Lesson 1 is not shown one: a small AI copies the lesson it sees. */
function wholeLesson(plan: Plan, lessonTypes: Offers): string {
  const way = wayOf(plan.subject, plan.topic)
  const example = EXAMPLE_LESSONS[way]
  const level = levelOf(plan)
  return `# One whole lesson\n\nThis is how good a lesson should be. Take its shape and its care, not its words.${example.level === level ? '' : ` It is for ${LEVEL_NAMES[example.level]}; yours takes the steps, terms and questions of ${LEVEL_NAMES[level]}.`} It is written short here; send yours as JSON, with the same fields and no more: Syntax gives the ids.\n\n${example.pages.filter(({ kind }) => lessonTypes.get(kind) && (kind !== 'solve-clues' || planInEnglish(plan))).map(({ kind, before, input }) => shownPage(kind, input, before)).join('\n')}`
}

function howToWrite(plan: Plan, course: Pick<CourseDoc, 'lessons'> | null, lessonTypes: LessonTypes, app: string | undefined, start: string, whole: boolean): string {
  const next = nextLesson(plan, course)
  const way = wayOf(plan.subject, plan.topic)
  const opening = next && !(course?.lessons.length) && plan.lessons[0]?.id === next.id
  const level = levelOf(plan)
  const endsWriting = !!(lessonTypes.get('write-code') && PROGRAMS.test(plan.topic))
  const { ways, did, explanation } = levelNotes(level)
  return [
    start,
    wordsFor(told('Write', 'write', app, { level, subject: way }), lessonTypes),
    `# Explaining at this level: ${LEVEL_NAMES[level]}\n\n${whole ? `${ways}\n\n` : ''}The questions explain, each with its reason after it. Then one text page says what they could not say yet. Here is one.\n\nWhat they had just done: ${did}\n\nThe text page after it:\n\n> ${explanation.replaceAll('\n', '\n> ')}\n\nIt names one new word at most; explain another in a short sentence before the question that first uses it. Speak to the learner as "you"; a scene has a named person only when two have to be told apart.`,
    `# The lesson types\n\nThis is all you need of them; there is nothing to look up.\n\n${lessonTypesText(lessonTypes, plan)}\n\n"before" is the picture over a question, never words: ${plan.subject === 'code' ? "[{type:'code',language:'java',code:'...'}]" : "[{type:'bars',title:'...',bars:[{label:'...',value:3}]}], each label 12 letters at most"}.\n\nAn answer is best in a few words. Make it long only when the answer itself has to be (a proof, a paragraph to judge, a piece of code), then make all of them on that page alike in length and different from their first words on, so that they can be told apart before they are opened. A hint never names the right answer.${lessonTypes.get('fill-gaps') ? ' A fill-gaps mistake names a tile that is on the page, copied from answers or extra.' : ''}`,
    ...(opening ? [] : [wholeLesson(plan, lessonTypes)]),
    ...(next ? [`# Write this now\n\n${briefOf(plan, next, (course?.lessons.length ?? 0) + 1, whole, lessonTypes)}${somethingToMake(lessonTypes) && !standsAlone(next, lessonTypes) ? `\n\nAt most half the questions pick from a list. A question is one to three short sentences. On the others the answer is ${howAnswered(lessonTypes)}. ${endsWriting ? 'Lessons beside each other open on different kinds, and each ends with write-code.' : 'Lessons beside each other open and end on different kinds.'}` : ''}${ownEnding(plan, next, lessonTypes) && `\n\n${ownEnding(plan, next, lessonTypes)}`}`] : []),
  ].join('\n\n')
}

/** So that lessons do not all open and end alike. Said beforehand: said afterwards, it cost a page sent again. */
const otherEnds = (last: LessonDoc | undefined, endsWriting: boolean) => {
  const [first, end] = [last?.pages[0]?.kind, last?.pages.at(-1)?.kind]
  if (!first || !end) return ''
  if (endsWriting) return `Last time it opened on ${first} and ended on ${end}: this one opens on another. It still ends with write-code. `
  return `Last time it opened on ${first} and ended on ${end}: this one ${first === end ? 'does neither' : 'opens and ends on others'}. `
}

/** In the answer to every planned lesson but the last. */
const GO_ON = 'Write the next one now, without stopping, with write_lesson.'
/** Whether that answer asks for another lesson. */
export const asksForNext = (text: unknown): boolean => String(text).includes(GO_ON)

/** What to do after a lesson is saved: the next one, or the last look. */
export function afterLesson(plan: Plan, courseId: string, course: Pick<CourseDoc, 'lessons'>, offers: Offers = ALL_OFFERED, app?: string): string {
  const next = nextLesson(plan, course)
  const made = course.lessons
  if (next) {
    const ending = ownEnding(plan, next, offers)
    return `${madeOf(plan, course)} lessons made. ${GO_ON}\n\n${made.length === 1 ? `${wholeLesson(plan, offers)}\n\n` : ''}${briefOf(plan, next, made.length + 1, false, offers)}\n\n${standsAlone(next, offers) ? 'This lesson is one workspace page. ' : `Write 7 to 9 pages. Page 1 is ${wayOf(plan.subject, plan.topic) === 'code' && offers.get('read-code') ? 'a read-code or a try' : 'a try, not text'}. It uses what they already know. It does not talk about the last lesson or the course. One text page, after the first tries. From page 2 on, change what they do, not only the numbers. The last question does not say the mistake. `} A question is one to three short sentences: the facts first, the question last. A hint never names the right answer. ${offers.get('workspace') && !standsAlone(next, offers) ? 'A workspace is a whole lesson of its own. This lesson is not one. ' : ''}${somethingToMake(offers) && !standsAlone(next, offers) ? `${otherEnds(made.at(-1), !!(offers.get('write-code') && PROGRAMS.test(plan.topic)))}At most half the questions pick from a list.${offers.get('fill-gaps') ? ' A fill-gaps mistake names a tile that is on the page.' : ''} Choices that are prices or numbers all look alike. ` : ''}${ending && `\n\n${ending}`}`
  }
  return [
    `Every planned lesson is made. The courseId is "${courseId}".`,
    wordsFor(`${told('Look back', 'look-back', app)}\n\n${LAST_WORD}`, offers),
    ...(plan.later.length ? [`The next parts are: ${plan.later.join('; ')}. If they want one, call plan_course with this courseId.`] : []),
  ].join('\n\n')
}
