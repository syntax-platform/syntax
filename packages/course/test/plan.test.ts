import { describe, expect, it } from 'vitest'
import { LEVELS, type LessonDoc, type Level, type PageDoc } from '../src/index.js'
import { applyOps } from '../src/ops.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { offeredOf } from '../src/offered.js'
import { workPage } from '../src/work/index.js'
import { OWN_QUIZ, OWN_SITE, PROGRAM_PAGE, checkPlan, linesInWords, saysKnown, cluesMended, courseOf, flatPage, howToMend, laidOutOps, lessonProblems, levelOf, mendPages, tidyPages, withLearned, LEARN_TITLE, withoutExtras, isCluePuzzle, wordsMet, type Plan, type PlanInput } from '../src/plan.js'
import { DOLLAR } from '../src/parts/core/text.js'

const lessonTypes = offeredOf(courseLessonTypes())
const lesson = (name: string, more: Partial<NonNullable<PlanInput['lessons']>[number]> = {}) => ({ name, can: 'print a message', asks: 'Why does the text show without its quotes?', teach: 'println shows text', words: [], trap: 'forgetting the quotes', ...more })
const LEARN = ['Why it works', 'How to use it']
const input = (...lessons: ReturnType<typeof lesson>[]): PlanInput => ({ subject: 'coding', topic: 'Java', learner: 'never wrote code', name: 'Make Java Decide', goal: 'Write small programs that decide and repeat.', description: 'Work out a new case alone.', learn: LEARN, lessons })
const codes = (sent: PlanInput) => { const done = checkPlan(sent); return done.ok ? [] : done.problems.map(problem => problem.code) }
const variable = { word: 'variable', means: 'a name for a value the program keeps' }
const plan = (): Plan => {
  const done = checkPlan(input(lesson('Make It Talk'), lesson('Give It a Name', { words: [variable] }), lesson('Go Round Again', { words: [{ word: 'loop', means: 'lines that run again and again' }] })))
  if (!done.ok) throw new Error(done.problems[0]!.message)
  return done.plan
}
const told = (body: string) => ({ id: 'r', kind: 'text', input: { body } }) as PageDoc
/** A page that explains: what the test is about, and a sentence beside it. */
const read = (body: string) => told(`${body}\n\nThe screen shows one line, then the next, because the computer reads from the top.`)
const ask = (prompt = 'What does `"Hi"` show?') => ({ id: 'a', kind: 'choose-one', input: { prompt, answer: 'a', choices: [{ id: 'a', label: 'Hi' }, { id: 'b', label: '"Hi"', hint: 'x' }] } }) as PageDoc
const order = { id: 'o', kind: 'put-in-order', input: lessonTypes.get('put-in-order')!.example } as PageDoc
const written = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
const prior = written('before', ask(), order, read('Each line runs in turn.'), ask(), ask())
const found = (one: LessonDoc, course: LessonDoc[] = [prior], extra = [] as { word: string; means: string }[]) => lessonProblems(plan(), { lessons: course }, one, extra).map(problem => `${problem.at} ${problem.code}`)

describe('checkPlan', () => {
  it('keeps a good plan, with an id for every lesson', () => {
    expect(plan().lessons.map(one => one.id)).toEqual(['make-it-talk', 'give-it-a-name', 'go-round-again'])
  })

  it('names what makes a weak one', () => {
    expect(checkPlan({ ...input(lesson('One')), name: undefined })).toMatchObject({ problems: [{ at: 'name', code: 'plan-empty', message: 'This plan has no "name".' }] })
    expect(codes(input(lesson('Introduction to Java')))).toEqual(['plan-empty-lesson'])
    expect(codes(input(lesson('Loops', { can: 'understand loops' })))).toEqual(['plan-cannot-watch'])
    expect(codes(input(lesson('Loops', { trap: undefined })))).toEqual(['plan-no-trap'])
    expect(codes(input(lesson('One'), lesson('one')))).toEqual(['plan-same-name'])
    expect(codes(input(lesson('Operators, Strings and Logic')))).toEqual(['plan-crowded-name'])
    expect(codes(input(...Array.from({ length: 9 }, (_, n) => lesson(`Step ${n}`))))).toEqual(['plan-too-long'])
    expect(codes(input(lesson('All', { words: 'abcdef'.split('').map(word => ({ word: `${word}ord`, means: 'a thing' })) })))).toEqual(['plan-crowded'])
    // What a plan says of a word is only for the AI, so it is not worth sending a whole plan again.
    expect(codes(input(lesson('What Is a Loop?', { words: [{ word: 'loop', means: 'a loop that repeats' }] })))).toEqual([])
  })

  it('wants to know the page each lesson is learned by, without requiring a moving page', () => {
    const science = (...by: (string | undefined)[]) => codes({ ...input(...by.map((one, n) => lesson(`Step ${n}`, { by: one }))), subject: 'science' })
    expect(science('choose-one: predict the result', 'keypad: work out the current')).toEqual([])
    expect(science('keypad: work it out', 'keypad: work it out')).toEqual([])
    expect(science('choose-one: predict the result', undefined)).toEqual(['plan-no-page'])
    // An older MCP cannot send it.
    expect(science(undefined, undefined)).toEqual([])
  })

  it('keeps a maths plan off the lesson types that are paused', () => {
    const maths = (...by: string[]) => codes({ ...input(...by.map((one, n) => lesson(`Step ${n}`, { by: one }))), subject: 'maths' })
    expect(maths('plot: draw a line', 'keypad: work out the area')).toEqual([])
    expect(maths('change-and-see: set the price', 'take-hold: pull the corner')).toEqual(['plan-other-page', 'plan-other-page'])
    expect(maths('keypad: work it out', 'keypad: work it out')).toEqual([])
  })

  it('wants each lesson to say what is harder, once any lesson does', () => {
    expect(codes(input(lesson('One', { harder: 'opens, then a first print' }), lesson('Two', { harder: 'stores a name, with a start given' })))).toEqual([])
    expect(codes(input(lesson('One', { harder: 'opens, then a first print' }), lesson('Two')))).toEqual(['plan-no-climb'])
    expect(codes(input(lesson('One'), lesson('Two')))).toEqual([])
  })

  it('wants the question a learner would ask', () => {
    const { asks: _, ...unasked } = lesson('Loops')
    expect(codes(input(unasked as ReturnType<typeof lesson>))).toEqual(['plan-no-question'])
    expect(codes(input(lesson('Loops', { asks: 'Show that a loop repeats.' })))).toEqual(['plan-no-question'])
    // An older MCP has no field for it, so the question may open the answer.
    const done = checkPlan(input({ ...unasked, teach: 'Why does 9.2 stay on the screen? `print` ran before the change.' } as ReturnType<typeof lesson>))
    if (!done.ok) throw new Error(done.problems[0]!.message)
    expect(done.plan.lessons[0]).toMatchObject({ asks: 'Why does 9.2 stay on the screen?', teach: ['`print` ran before the change.'] })
    // What it tells comes as one thing a page.
    const told = checkPlan(input(lesson('Loops', { teach: ['A loop runs its lines once for each number.', 'The last number is never reached.'] })))
    expect(told.ok && told.plan.lessons[0]!.teach).toEqual(['A loop runs its lines once for each number.', 'The last number is never reached.'])
  })

  it('wants what the person agreed they will learn, and puts its page second in the first lesson', () => {
    const { learn: _, ...none } = input(lesson('Loops'))
    expect(codes(none)).toEqual(['plan-learn'])
    expect(checkPlan(none, [{ id: 'old', name: 'Older' }]).ok).toBe(true)
    const plan = { learn: ['**Why the price ends lower.** Each percent is taken of another price.', 'How much a \\$50 coat costs after two changes'] }
    const opening = { id: 'one', name: 'One', pages: [{ id: 'what', kind: 'text', input: { title: 'What Morse Code Is', body: 'Three short beeps.' } }, { id: 'try', kind: 'keypad', input: {} }] } as unknown as LessonDoc
    const made = withLearned(plan, opening).pages
    expect(made.map(({ id }) => id)).toEqual(['what', 'what-you-learn', 'try'])
    expect(made[1]!.input).toEqual({ title: LEARN_TITLE, body: `- Why the price ends lower\n- How much a ${DOLLAR}50 coat costs after two changes` })
    // A page of it the AI wrote gives way, and a lesson that opens on a try has it first.
    const own = { ...opening, pages: [opening.pages[1]!, { id: 'x', kind: 'text', input: { title: 'What you\'ll learn', body: 'Lots.' } }] } as LessonDoc
    expect(withLearned(plan, own).pages.map(({ id }) => id)).toEqual(['what-you-learn', 'try'])
    expect(withLearned({}, opening)).toBe(opening)
    const lines = ['Why +20% then -20% does not return a price to its start, using $100 becoming $120 then $96', 'Why range(1, 5) stops at 4, and how to read it as start up to but not including stop', 'How to make choices, like whether the player won or lost']
    expect((withLearned({ learn: lines }, opening).pages.find(({ id }) => id === 'what-you-learn')!.input as { body: string }).body.split('\n')).toEqual(['- Why +20% then -20% does not return a price to its start', '- Why range(1, 5) stops at 4', '- How to make choices, like whether the player won or lost'])
    const program = { ...opening, pages: [{ id: 'code', kind: 'read-code', input: {} }, opening.pages[1]!] } as LessonDoc
    expect(withLearned(plan, program).pages.map(({ id }) => id)).toEqual(['code', 'what-you-learn', 'try'])
    // A course that opens on a try has it after the page that names what they tried.
    const tried = { ...opening, pages: [opening.pages[1]!, opening.pages[0]!, { id: 'next', kind: 'keypad', input: {} }] } as LessonDoc
    expect(withLearned(plan, tried).pages.map(({ id }) => id)).toEqual(['try', 'what', 'what-you-learn', 'next'])
  })

  it('gives a new lesson an id no other lesson has', () => {
    const done = checkPlan(input(lesson('Loops!')), [{ id: 'loops', name: 'Older' }])
    expect(done.ok && done.plan.lessons[0]!.id).toBe('loops-2')
    const numbered = checkPlan(input(lesson('03 · Loops')))
    expect(numbered.ok && numbered.plan.lessons[0]!.name).toBe('Loops')
  })
})

describe('lessonProblems', () => {
  const gaps = { id: 'g', kind: 'fill-gaps', input: { prompt: 'Print Hi.', language: 'java', text: 'System.out.___("Hi");', answers: ['println'], extra: ['say'] } } as PageDoc
  const good = [ask(), order, read('Each line runs in turn.'), gaps, ask()]
  /** What stands after a page that tells, with no second one. */
  const doing = [order, gaps, ask()]

  it('passes a lesson that asks, names it, then asks again', () => {
    expect(found(written('make-it-talk', ...good))).toEqual([])
  })

  it('accepts a typed prediction about visible code without requiring a coding exercise', () => {
    const predict = tidyPages([{ id: 'n', kind: 'keypad', before: [{ type: 'code', language: 'java', code: 'int n = 3;\nwhile (n > 0) { System.out.println(n); n--; }' }], input: { prompt: 'What number prints last?', sameAs: '1', form: 'number', whyRight: 'The test fails when n reaches zero.' } }])[0] as PageDoc
    const trace = (page: PageDoc) => found(written('make-it-talk', ask(), read('The test runs before each turn.'), page))
    expect(trace(predict)).toEqual([])
    expect(trace({ ...predict, before: [] })).toContain('pages only-picks')
  })

  it('wants half the answers made, and few words on a page', () => {
    expect(found(written('make-it-talk', ask(), ask(), ...good.slice(2)))).toEqual(['pages[1] mostly-picks'])
    // Half, rounded up.
    expect(found(written('make-it-talk', ...good, ask()))).toEqual([])
    expect(found(written('make-it-talk', { ...ask(), before: [{ text: 'word '.repeat(88) }] } as PageDoc, ...good.slice(1)))).toEqual(['pages[0] question-long', 'pages[0] asking-long', 'pages[0] late-to-do'])
  })

  it('wants something the learner writes, and nothing talked about that is not there', () => {
    expect(found(written('make-it-talk', ...good.slice(0, 3), { ...order, input: { ...order.input as object, why: undefined } } as PageDoc, ask()))).toEqual(['pages only-picks'])
    expect(found(written('make-it-talk', ask(), read('Look at the map: France lies west of Germany.'), ...doing))).toEqual(['pages[1] nothing-to-see'])
  })

  it('sends back replies that only ask, where a lesson has more than one, and a reason given twice', () => {
    const wrong = (id: string, ...hints: string[]): PageDoc => ({ id, kind: 'choose-one', input: { prompt: 'What does it show?', answer: 'a', choices: [{ id: 'a', label: 'Hi' }, ...hints.map((hint, n) => ({ id: `w${n}`, label: `Hi ${n}`, hint }))] } })
    const lesson = (...pages: PageDoc[]) => found(written('make-it-talk', ...good.slice(1), ...pages))
    expect(lesson(wrong('q', 'Is it in quotes?', 'You kept the quotes. Do they show?'))).toEqual([])
    expect(lesson(wrong('q', 'Is it in quotes?', 'Which line runs first?'))).toEqual(['pages[4] only-asks'])
    expect(lesson(wrong('q', 'Is it in quotes?', 'Read the last line again.'))).toEqual([])
    expect(lesson(wrong('q', 'Is it in quotes?', 'Read the last line again.', 'Compare the two. Are they alike?'))).toEqual(['pages[4] only-asks'])
    const told = (id: string, why: string) => { const page = wrong(id, 'You kept the quotes.'); return { ...page, input: { ...page.input as object, why } } as PageDoc }
    expect(lesson(told('q', 'Quotes hold text and never show. So: Hi.'), told('r', 'Here too. Quotes hold text and never show.'))).toEqual(['pages[5] same-reason'])
    expect(lesson(told('q', '3 more than 4 is 7.'), told('r', '3 more than 4 is 7.'))).toEqual([])
  })

  it('leaves puzzles made of clues out of a course that is not in English', () => {
    const spanish = { ...plan(), goal: 'Escribe un programa que saluda.', description: 'Work out a new case alone.' }
    spanish.lessons = spanish.lessons.map(lesson => ({ ...lesson, can: 'escribir un saludo' }))
    const puzzle: PageDoc = { id: 'c', kind: 'solve-clues', input: { prompt: '¿Quién va primero?', things: ['Ana', 'Leo', 'Eva', 'Sol'], places: ['1', '2', '3', '4'], clues: ['Ana is not next to Eva', 'Leo is 1 or 2'] } }
    const codesOf = (from: Plan) => lessonProblems(from, { lessons: [prior] }, written('make-it-talk', ...good, puzzle)).map(({ code }) => code)
    expect(codesOf(spanish)).toEqual(['clues-in-english'])
    expect(codesOf(plan())).toEqual([])
  })

  it('lets a lesson be learned on another page than its plan named', () => {
    const planned = plan()
    planned.lessons[1]!.by = 'plot: set the price'
    expect(lessonProblems(planned, { lessons: [written('make-it-talk', ...good)] }, written('give-it-a-name', ...good))).toEqual([])
  })

  it('lets the last lesson of a course be practice alone, and no lesson that brings a word', () => {
    const last = (words: object[]) => { const planned = plan(); planned.lessons.at(-1)!.words = words as never; return lessonProblems(planned, { lessons: planned.lessons.slice(0, -1).map(one => written(one.id, ...good)) }, written(planned.lessons.at(-1)!.id, ask(), order, ask(), gaps)).map(({ code }) => code) }
    expect(last([])).not.toContain('not-explained')
    expect(last([{ word: 'loop', means: 'lines that run again' }])).toContain('not-explained')
  })

  it('lets the last line inside a loop change something', () => {
    const lines = (...labels: string[]) => found(written('make-it-talk', ...good, { id: 'l', kind: 'put-in-order', input: { prompt: 'Put these lines in order to count down from 3.', items: labels.map((label, n) => ({ id: `${n}`, label })), why: 'x' } } as PageDoc)).filter(one => one.includes('idle-line'))
    expect(lines('n = 3', 'while n > 0:', '    print(n)', '    n = n - 1')).toEqual([])
    expect(lines('n = 3', 'print(n)', 'n = n - 1')).toHaveLength(1)
  })

  it('wants something to find on a page to try out, and a question that says when it is done', () => {
    const tried = (input: object) => found(written('make-it-talk', ...good.slice(0, 4), { id: 't', kind: 'change-and-see', input: { prompt: 'Make the bulb light.', results: [{ name: 'bulb', formula: 'wire' }], controls: [{ name: 'wire' }], goal: 'bulb', ...input } } as PageDoc))
    const push = { controls: [{ name: 'volts', min: 0, max: 9 }], results: [{ name: 'amps', formula: 'volts / 3' }], goal: 'amps = 2' }
    expect(tried({})).toEqual(['pages[4] nothing-to-find'])
    expect(tried({ ...push, prompt: 'Make 2 A flow.' })).toEqual([])
    expect(tried({ ...push, prompt: 'Raise the voltage and watch the current.' })).toEqual(['pages[4] goal-unsaid'])
    expect(tried({ ...push, prompt: 'Make more current flow.' })).toEqual(['pages[4] goal-unsaid'])
    expect(tried({ circuit: true, controls: [{ name: 'wire', choices: ['Off', 'On'] }, { name: 'key' }], results: [{ name: 'bulb', formula: "key and wire = 'On'" }] })).toEqual(['pages[4] not-drawn'])
    // Two switches side by side, and a lamp that lights when one is open: the goal asks for the open switch instead.
    const [side] = tidyPages([{ kind: 'change-and-see', input: { prompt: 'Light the lamp with the door switch open.', circuit: true, controls: [{ name: 'door' }, { name: 'bed' }], results: [{ name: 'lamp', formula: 'door or bed' }, { name: 'door_open', formula: 'not door' }], goal: 'lamp and door_open' } }]) as PageDoc[]
    expect(side!.input).toMatchObject({ results: [{ name: 'lamp' }], goal: 'lamp and (not door)' })
    expect(tried(side!.input as object)).toEqual([])
    expect(tried({ prompt: 'Make the score 1.', controls: [{ name: 'a' }, { name: 'b' }], results: [{ name: 'score', formula: 'if(a and b, 1, 0)' }], goal: 'score = 1' })).toEqual(['pages[4] yes-or-no'])
    expect(tried({ prompt: 'Make 70 wins by setting games to 100.', controls: [{ name: 'games', min: 10, max: 200, step: 10 }, { name: 'chance', min: 0.1, max: 0.9, step: 0.1 }], results: [{ name: 'wins', formula: 'games * chance' }], goal: 'wins = 70' })).toEqual(['pages[4] told-not-held'])
    // A number to copy once may catch a wrong idea. Twice is copying.
    const meter = (id: string, text: string, sameAs: string): PageDoc => ({ id, kind: 'keypad', before: [{ text }], input: { prompt: 'What does the last meter read?', form: 'number', sameAs, why: `It is the same all round: ${text}` } })
    expect(found(written('make-it-talk', ...good, meter('a', 'The first meter reads 3 A.', '3')))).toEqual([])
    expect(found(written('make-it-talk', ...good, meter('a', 'The first meter reads 3 A.', '3'), meter('b', 'The wire carries 0.5 A.', '0.5')))).toEqual(['pages[6] copies-number'])
    expect(found(written('make-it-talk', ...good, meter('a', 'The first meter reads 3 A.', '3'), meter('b', 'One branch has 2 A and the other 4 A.', '6')))).toEqual([])
    const program = (patch: object): PageDoc => ({ id: 'w', kind: 'write-code', input: { ...PROGRAM_PAGE, ...patch } })
    const web = (one: LessonDoc) => lessonProblems({ ...plan(), topic: 'JavaScript and HTML' }, { lessons: [prior] }, one).map(problem => `${problem.at} ${problem.code}`)
    expect(found(written('make-it-talk', ...good, program({})))).toContain('pages[5] wrong-language')
    expect(web(written('make-it-talk', ...good, program({})))).toEqual([])
    expect(web(written('make-it-talk', ...good, program({ tests: [{ prints: 'Child' }] })))).toEqual(['pages[5] one-case'])
    expect(web(written('make-it-talk', ...good, program({ solution: 'console.log(age)', tests: [{ prints: '8' }] })))).toEqual(['pages[5] one-case'])
    expect(web(written('make-it-talk', ...good, program({ solution: 'age = 9\nconsole.log(age)', tests: [{ prints: '9' }] })))).toEqual([])
    // A function nobody has shown yet cannot be finished by somebody new.
    const greet = { id: 'g', kind: 'write-code', input: { prompt: 'Finish `greet(name)`.', language: 'python', code: '# Here\ndef greet(name):\n    pass', solution: 'def greet(name):\n    return name', tests: [{ run: 'greet("Ana")', gives: 'Ana' }, { run: 'greet("Ben")', gives: 'Ben' }] } } as PageDoc
    const shows: PageDoc = { id: 'f', kind: 'text', input: { body: 'A function keeps lines under one name:\n\n```python\ndef hi():\n    print("Hi")\n```' } }
    expect(found(written('make-it-talk', ...good, greet))).toContain('pages[5] function-unseen')
    expect(found(written('make-it-talk', ...good, shows, greet))).not.toContain('pages[6] function-unseen')
    // A value the test wants and the page never says can only be guessed.
    const site = (prompt: string) => web(written('make-it-talk', ...good, program({ prompt, language: 'html', above: undefined, code: '', solution: '<h1>Our menu</h1>', tests: [{ find: 'h1', text: 'Our menu' }] })))
    expect(site('Write a heading.')).toEqual(['pages[5] not-asked-for'])
    expect(site('Write a heading that says `Our menu`.')).toEqual([])
    // Sliding until the number shows is watching. Once is right; after that they work it out first.
    const slide = (id: string, cover?: boolean): PageDoc => ({ id, kind: 'change-and-see', input: { prompt: 'Make the bill £46.', ...(cover === undefined ? {} : { cover }), controls: [{ name: 'tip', min: 0, max: 30, step: 5 }], results: [{ name: 'bill', formula: '40 * (1 + tip / 100)' }], goal: 'bill = 46' } })
    expect((tidyPages([slide('a'), slide('b'), slide('c', false)]) as PageDoc[]).map(({ input }) => (input as { cover?: boolean }).cover)).toEqual([undefined, true, false])
    const lines = (...all: string[]) => found(written('make-it-talk', ...good, { id: 'l', kind: 'put-in-order', input: { prompt: 'Build it.', items: all.map((label, n) => ({ id: `l${n}`, label })) } } as PageDoc))
    expect(lines('total = 6 + 7', 'print(total)', 'total = 0')).toEqual(['pages[5] idle-line'])
    expect(lines('total = 6', 'total = total + 7', 'print(total)')).toEqual([])
    expect(lines('points = 5', 'print(points)', '# the end')).toEqual(['pages[5] idle-line'])
    expect(lines('points = 5', 'print(points)', 'print("points")')).toEqual(['pages[5] which-first'])
    expect(lines('price = 5', 'print(f"It is {price} pounds")', 'print("It is {price} pounds")')).toEqual(['pages[5] which-first'])
    // Nobody can tell which name comes first, unless the page says.
    expect(lines('print("Ana")', 'print("Ben")', 'print("Cat")')).toEqual(['pages[5] which-first'])
    const asks = (prompt: string, ...all: string[]) => found(written('make-it-talk', ...good, { id: 'l', kind: 'put-in-order', input: { prompt, items: all.map((label, n) => ({ id: `l${n}`, label })) } } as PageDoc))
    expect(asks('Print Ana, then Ben, then Cat.', 'print("Ana")', 'print("Ben")', 'print("Cat")')).toEqual([])
    expect(asks('Print them from A to C.', 'print("Ana")', 'print("Ben")', 'print("Cat")')).toEqual([])
    expect(lines('city = "Rome"', 'city = "Paris"', 'print(city)')).toEqual(['pages[5] which-first'])
    expect(lines('eggs = 13', 'print(eggs // 4)', 'print(eggs % 4)')).toEqual([])
    const sorts = (subject: Plan['subject'], prompt: string) => lessonProblems({ ...plan(), subject }, { lessons: [prior] }, written('make-it-talk', ...good, { ...order, input: { ...order.input as object, prompt } })).map(({ code }) => code)
    expect(sorts('maths', 'Put these steps in order to find 15%.')).toContain('orders-steps')
    expect(sorts('science', 'How does sea water become rain?')).not.toContain('orders-steps')
    expect(sorts('other', 'Put the steps of baking bread in order.')).not.toContain('orders-steps')
    const pairs = (...rights: string[]) => found(written('make-it-talk', ...good, { id: 'm', kind: 'match-pairs', input: { prompt: 'What comes of each?', pairs: rights.map((right, n) => ({ id: `${n}`, left: `case ${n}`, right, hint: 'The wire is whole here.' })) } } as PageDoc))
    expect(pairs('Bulb dimmer', 'Bulb dimmer, less current', 'No light')).toEqual(['pages[5] pairs-overlap'])
    expect(pairs('bright', 'not bright', 'much more bright')).toEqual([])
    expect(pairs('1', '1/2', '2')).toEqual([])
    const silent = (...hints: string[]) => ({ id: 'm', kind: 'match-pairs', input: { prompt: 'What comes of each?', pairs: ['cut', 'whole', 'thin'].map((left, n) => ({ id: left, left, right: `${n}`, ...(hints[n] ? { hint: hints[n] } : {}) })) } }) as PageDoc
    expect(found(written('make-it-talk', ...good, silent('The wire is open.')))).toEqual(['pages[5] silent-pairs'])
    expect(found(written('make-it-talk', ...good, silent('The wire is open.', 'The wire is closed.', 'Less gets through.')))).toEqual([])
    expect(found(written('make-it-talk', ...good, { id: 'm', kind: 'match-pairs', input: { prompt: 'Match each word to its meaning.' } } as PageDoc))).toEqual(['pages[5] asks-meanings'])
  })

  it('wants puzzles worth solving', () => {
    const puzzle = (...things: string[]) => ({ id: 'c', kind: 'solve-clues', input: { things } }) as unknown as PageDoc
    expect(found(written('make-it-talk', ...good, puzzle('A', 'B', 'C')))).toEqual([])
    expect(found(written('make-it-talk', ...good, puzzle('A', 'B', 'C'), puzzle('A', 'B', 'C')))).toEqual(['pages[6] few-clues'])
    expect(found(written('make-it-talk', ...good, puzzle('A', 'B', 'C', 'D')), [written('a', puzzle('A', 'B', 'C'))])).toEqual([])
  })

  it('finds words nobody explained, wherever the plan puts them', () => {
    expect(found(written('make-it-talk', ask(), read('The compiler makes bytecode.'), ...doing))).toEqual(['pages[1] word-unexplained', 'pages[1] word-unexplained'])
    expect(found(written('make-it-talk', ask(), read('Text with f in front is an f-string.'), ...doing))).toEqual([])
    expect(found(written('make-it-talk', ask(), read('Put it in a variable.'), ...doing))).toEqual(['pages[1] word-unexplained'])
    // A word the learner is said to know is known, in any simple form; one they are said not to know is not.
    expect(lessonProblems({ ...plan(), learner: 'A student who knows variables and loops, for school.' }, null, written('make-it-talk', ask(), read('Put it in a variable.'), ...doing)).map(problem => problem.code)).not.toContain('word-unexplained')
    expect(saysKnown('Knows Python lists and loops, studying dictionaries. Has never used a variable.')).toEqual(expect.arrayContaining(['lists', 'loops']))
    expect(saysKnown('Has never used a variable, but knows loops.')).not.toContain('variable')
    // Said with the words beside it: it may stand in a choice, where nobody looks for it.
    expect(lessonProblems(plan(), { lessons: [prior] }, written('make-it-talk', ask(), read('Put it in a variable.'), ...doing)).map(problem => problem.message)).toEqual(['"variable" is not explained until "Give It a Name". It stands in "Put it in a variable.".'])
    // Explained in this lesson, in an earlier one, or sent along with its meaning. In code it is only a name.
    expect(found(written('go-round-again', ask(), read('A loop runs lines again. A variable counts.'), ...doing))).toEqual([])
    expect(found(written('make-it-talk', ask(), read('A compiler turns it into something the computer can run.'), ...doing), [prior], [{ word: 'compiler', means: 'what turns your code into a program' }])).toEqual([])
    expect(found(written('make-it-talk', ask(), read('Leave `class` and `static` for later.'), ...doing))).toEqual([])
  })

  it('lets them try before a new word is named, and wants it named', () => {
    expect(found(written('give-it-a-name', ask('Which one is a variable?'), read('A variable is a name for a value.'), ...doing))).toEqual([])
    expect(found(written('give-it-a-name', ask('Which one is a variable?'), read('Each line runs in turn.'), ...doing))).toEqual(['pages[0] word-asked-first'])
    // A planned word that never comes is still new to the learner in the next lesson.
    expect(found(written('give-it-a-name', ...good))).toEqual([])
    expect(wordsMet(written('give-it-a-name', ...good), [variable])).toEqual([])
    expect(wordsMet(written('give-it-a-name', read('A variable is a name.')), [variable])).toEqual([variable])
  })

  it('does not teach a new word inside a question', () => {
    const asks = ask('A name for a value is a **variable**. Which line makes one?')
    expect(found(written('give-it-a-name', asks, read('A variable is a name for a value.'), ...doing))).toContain('pages[0] taught-in-question')
    expect(found(written('give-it-a-name', read('The line stores 3. Its name is a **variable**.'), asks, ...doing))).not.toContain('pages[1] taught-in-question')
  })

  it('wants lessons of a fair length that end on something to try', () => {
    expect(lessonProblems(plan(), { lessons: [written('make-it-talk', ...good)] }, written('give-it-a-name', read('Each line runs in turn.'), gaps)).map(problem => `${problem.at} ${problem.code}`)).toEqual(['pages lesson-short'])
    expect(found(written('make-it-talk', ...good, ...good, ...good))).toContain('pages lesson-long')
    // One or two sentences on what the job gained may end it, and more is telling.
    expect(found(written('make-it-talk', ask(), ...doing, told('Your app can now show its messages.')))).toEqual([])
    expect(found(written('make-it-talk', ask(), ...doing, read('That is all. It shows a line, and then it shows the next line after it.')))).toEqual(['pages[4] ends-telling'])
    expect(lessonProblems(plan(), { lessons: [written('make-it-talk', ...good)] }, written('give-it-a-name', ask(), told('word '.repeat(121)), ...doing)).map(problem => `${problem.at} ${problem.code}`)).toEqual(['pages[1] says-several'])
    expect(found(written('go-round-again', ask(), read('A loop runs lines again.'), order, ...good.slice(3)), [written('make-it-talk', ...good)])).toEqual([])
  })
})

it('puts right what a small AI gets wrong in the shape of a page', () => {
  expect(tidyPages([{ kind: 'text', input: { body: 'x' } }, { id: 'p', kind: 'keypad', input: { before: 'Look here', prompt: 'y' } }])).toEqual([
    { id: 'text-1', kind: 'text', input: { body: 'x' } },
    { id: 'p', kind: 'keypad', input: { prompt: 'Look here. y' } },
  ])
})

it('takes a page written flat, and reads it as it reads the long form', () => {
  const [flat] = tidyPages([{ kind: 'choose-one', before: 'A till shows 4.', prompt: 'What now?', why: 'So.', choices: [{ label: 'A', right: true }, { label: 'B', hint: 'Look.' }] }]) as PageDoc[]
  const [long] = tidyPages([{ kind: 'choose-one', before: [{ text: 'A till shows 4.' }], input: { prompt: 'What now?', why: 'So.', choices: [{ label: 'A', right: true }, { label: 'B', hint: 'Look.' }] } }]) as PageDoc[]
  expect(flat).toEqual(long)
  const bars = { type: 'bars', title: 'Sold', bars: [{ label: 'Tea', value: 3 }] }
  expect(tidyPages([{ id: 'k', kind: 'keypad', before: ['Look.', bars], sameAs: '3' }])).toMatchObject([{ before: [{ text: 'Look.' }, { figure: bars }], input: { sameAs: '3' } }])
  // A change is flat too, and null takes out what was above the question.
  const mended = mendPages({ pages: [flat, order] as never, words: [] }, [{ at: 0, before: null, prompt: 'And now?' }])
  expect('pages' in mended && mended.pages[0]).toEqual({ id: flat!.id, kind: 'choose-one', input: { ...flat!.input as object, prompt: 'And now?' } })
})

it('takes an edit in the form a page was written in, and keeps what an edit does not send', () => {
  const page = { id: 'q', kind: 'text', input: { body: 'Old.' } }
  const course = { schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [page] }] }
  const edited = (...ops: object[]) => { const done = applyOps(course as never, laidOutOps(ops) as never, lessonTypes); return done.ok ? done.course.lessons[0]!.pages : done }
  expect(edited({ op: 'page.set', args: { lessonId: 'l', pageId: 'q', before: 'A till.' } })).toEqual([{ ...page, before: [{ text: 'A till.' }] }])
  expect(edited({ op: 'page.set', args: { lessonId: 'l', pageId: 'q', body: 'New.' } })).toEqual([{ ...page, input: { body: 'New.' } }])
  expect(edited({ op: 'page.add', args: { lessonId: 'l', page: { id: 'r', kind: 'text', body: 'More.' } } })).toEqual([page, { id: 'r', kind: 'text', input: { body: 'More.' } }])
  // A number page has a "before" of its own, beside the answer: an edit leaves it there.
  const pounds = { op: 'page.set', args: { lessonId: 'l', pageId: 'q', input: { before: '£', sameAs: '4' } } }
  expect(laidOutOps([pounds])).toEqual([pounds])
  expect(laidOutOps([{ op: 'page.set', args: { lessonId: 'l', pageId: 'q', sameAs: '4', why: 'So.' } }])).toMatchObject([{ args: { input: { sameAs: '4', whyRight: 'So.' } } }])
  expect(laidOutOps('no list')).toBe('no list')
})

it('says a goal the question forgot, and gives a slider room past its answer', () => {
  const amps = (prompt: string, max: number, goal: string, above?: string) => (tidyPages([{ kind: 'change-and-see', ...(above ? { before: above } : {}), prompt, why: 'More push.', controls: [{ name: 'lamps', min: 1, max }], results: [{ name: 'amps', label: 'Current', formula: 'lamps * 0.5', unit: 'A' }], goal }]) as PageDoc[])[0]!.input
  expect(amps('Raise the current', 6, 'amps = 1.5')).toMatchObject({ prompt: 'Raise the current. Stop when "Current" shows 1.5 A.' })
  // A course in another language is sent back to its author instead.
  expect(amps('Augmente le courant', 6, 'amps = 1.5')).toMatchObject({ prompt: 'Augmente le courant' })
  expect(amps('Make 1.5 A flow.', 6, 'amps = 1.5')).toMatchObject({ prompt: 'Make 1.5 A flow.' })
  expect(amps('Make 2 A flow.', 4, 'amps = 2')).toMatchObject({ controls: [{ max: 6 }] })
  expect(amps('Make 2 A flow.', 4, 'amps = 2', 'You have 4 lamps.')).toMatchObject({ controls: [{ max: 4 }] })
  expect(amps('Make 6 A flow.', 12, 'amps = 6')).toMatchObject({ controls: [{ max: 12 }] })
})

it('makes a puzzle work, with every clue the AI wrote if it can, and says so', () => {
  const page = (things: string[], clues: string[]) => ({ id: 'race', kind: 'solve-clues', input: { prompt: 'Who came where?', things, places: ['1st', '2nd', '3rd', '4th'].slice(0, things.length), clues } })
  const tidy = (one: ReturnType<typeof page>, topic = 'Logic puzzles') => (tidyPages([one], topic) as ReturnType<typeof page>[])[0]!
  const works = (one: ReturnType<typeof page>) => courseLessonTypes().get('solve-clues')!.input.safeParse(one.input).success
  const four = ['Ava', 'Ben', 'Cleo', 'Dan']
  // Too few clues, one that is not true of the order sent, a chain read out a step at a time, and one clue alone.
  for (const clues of [['Ava is before Ben', 'Cleo is not 2nd'], ['Dan is just before Ava', 'Ben is not 1st'], ['Ava is before Ben', 'Ben is before Cleo', 'Dan is not 2nd'], ['Ava is before Ben']]) {
    const [sent, now] = [page(four, clues), tidy(page(four, clues))]
    expect(works(sent), clues[0]).toBe(false)
    expect(works(now), clues[0]).toBe(true)
    expect(now.input.clues.slice(0, clues.length)).toEqual(clues)
    expect(cluesMended([sent], [now] as never)).toMatch(/ race: /)
  }
  // About real things the order that was sent is what is known, so only missing clues are added.
  const planets = (...clues: string[]) => tidy(page(['Venus', 'Earth', 'Mars'], clues), 'The solar system').input
  expect(planets('Mars is before Venus')).toEqual(page(['Venus', 'Earth', 'Mars'], ['Mars is before Venus']).input)
  expect(planets('Venus is not next to Mars')).toMatchObject({ things: ['Venus', 'Earth', 'Mars'], clues: ['Venus is not next to Mars', expect.any(String)] })
  // Clues that cannot all be true, and clues that read the answer out: the fewest go, and it is said which.
  for (const [clues, gone] of [[['Ava is before Ben', 'Ben is before Ava'], 'Ben is before Ava'], [['Ava is before Ben', 'Ben is before Cleo', 'Cleo is before Dan'], '']] as const) {
    const sent = page(four, [...clues])
    const now = tidy(sent)
    expect(works(now), clues[0]).toBe(true)
    expect(now.input.clues.filter(clue => (clues as readonly string[]).includes(clue)).length).toBeGreaterThanOrEqual(clues.length - 1)
    expect(cluesMended([sent], [now] as never)).toContain(`left out "${gone}`)
  }
  // A place told in pieces is a place told outright: one piece goes, and another kind of clue comes.
  for (const pieces of [['Ben is 1st or 2nd', 'Ben is 2nd or 3rd', 'Ava is before Cleo', 'Dan is not next to Ben'], ['Dan is not 1st', 'Dan is not 2nd', 'Dan is not 3rd', 'Ava is before Ben', 'Ben is not next to Dan']]) {
    const now = tidy(page(four, pieces))
    expect(works(now)).toBe(true)
    expect(pieces.every(clue => now.input.clues.includes(clue)), pieces[0]).toBe(false)
    expect(now.input.things).toEqual(four)
    expect(tidy(now).input).toEqual(now.input)
  }
  expect(cluesMended([order], [order])).toBeUndefined()
})

it('shows the clues of a puzzle once, where Syntax puts them', () => {
  const above = (text: string) => (tidyPages([{ id: 'p', kind: 'solve-clues', before: [{ text }], input: { things: ['Ava', 'Ben', 'Cleo'], places: ['1st', '2nd', '3rd'], clues: ['Ben is before Cleo', 'Ava is not 1st'] } }]) as PageDoc[])[0]!.before
  expect(above('Three runners: Ava, Ben, Cleo.\n\nTwo clues:\n- Ben is before Cleo\n- Ava is not 1st')).toEqual([{ text: 'Three runners: Ava, Ben, Cleo.' }])
  expect(above('Runners: Ava, Ben, Cleo.\n\nClues: Ben before Cleo · Ava not 1st')).toEqual([{ text: 'Runners: Ava, Ben, Cleo.' }])
  expect(above('Ava, Ben and Cleo finished a race. Two clues below.')).toEqual([{ text: 'Ava, Ben and Cleo finished a race.' }])
  expect(above('Ava, Ben and Cleo raced. You have one clue: **Ben finished before Cleo**.')).toEqual([{ text: 'Ava, Ben and Cleo raced.' }])
  expect(above('Runners: Ava, Ben, Cleo. Clue: **Ben finished before Cleo**.')).toEqual([{ text: 'Runners: Ava, Ben, Cleo.' }])
  expect(above('Clue: **Ben is before Cleo**.')).toBeUndefined()
  expect(above('Somebody put Cleo first. Read the clues again.')).toEqual([{ text: 'Somebody put Cleo first. Read the clues again.' }])
})

it('takes the reason under either of its names', () => {
  expect(tidyPages([{ id: 'k', kind: 'keypad', input: { sameAs: '4', why: 'Two and two.' } }])).toEqual([{ id: 'k', kind: 'keypad', input: { whyRight: 'Two and two.', sameAs: '4', form: 'number' } }])
  expect(tidyPages([{ id: 'c', kind: 'choose-one', input: { whyRight: 'So.' } }])).toEqual([{ id: 'c', kind: 'choose-one', input: { why: 'So.' } }])
})

it('takes the short form an AI writes, and fills in the rest', () => {
  const tidy = (kind: string, input: object) => (tidyPages([{ id: 'p', kind, input }]) as PageDoc[])[0]!.input
  expect(tidy('choose-one', { choices: [{ label: 'Hi', right: true }, { label: 'Ho', hint: 'x' }] })).toEqual({ answer: 'hi', choices: [{ id: 'hi', label: 'Hi' }, { id: 'ho', label: 'Ho', hint: 'x' }] })
  expect(tidy('choose-many', { choices: [{ label: '$1$', right: true }, { label: '+', right: true }, '+'] })).toEqual({ answers: ['1', '2'], choices: [{ id: '1', label: '$1$' }, { id: '2', label: '+' }, { id: '3', label: '+' }] })
  expect(tidy('choose-one', { answer: 'Ho', choices: ['Hi', 'Ho'] })).toMatchObject({ answer: 'ho' })
  expect(tidy('choose-one', { answers: [{ text: 'Hi' }], choices: [{ text: 'Hi' }, { text: 'Ho' }], mistakes: [{ put: 1, say: 'Look again.' }] })).toMatchObject({ answer: 'hi', choices: [{ label: 'Hi' }, { label: 'Ho', hint: 'Look again.' }] })
  expect(tidy('choose-one', { choices: [{ label: 'Hi', correct: true }, { label: 'Ho', hint: 'x' }] })).toMatchObject({ answer: 'hi' })
  expect(tidy('put-in-order', { items: ['Same', 'Other', 'Same'] })).toEqual({ items: [{ id: 'same', label: 'Same' }, { id: 'other', label: 'Other' }, { id: 'same-3', label: 'Same' }] })
  expect(tidy('put-in-order', { items: ['a = 1', 'print(a)', 'print("b")', '# the end'] })).toMatchObject({ items: [{}, {}, { label: 'print("b")' }] })
  expect(tidy('match-pairs', { pairs: [{ left: 'A', right: 'B', hint: '' }] })).toEqual({ pairs: [{ id: 'a', left: 'A', right: 'B' }] })
  expect(tidy('keypad', { sameAs: '\\frac{3}{4}' })).toMatchObject({ form: 'number' })
  expect(tidy('keypad', { sameAs: '3(x + 4)' })).not.toHaveProperty('form')
  expect(tidy('change-and-see', { prompt: 'Make the price £40.', controls: [{ name: 'percent', min: 0, max: 100, step: 5, unit: '%' }], results: [{ name: 'price', formula: '80 - 80 * percent / 100', unit: '£' }], goal: 'percent = 50' })).toMatchObject({ goal: 'price = 40' })
  expect(tidy('change-and-see', { prompt: 'Set the discount to 20% and see the new price appear.', controls: [{ name: 'percent', min: 0, max: 100, step: 10, unit: '%' }], results: [{ name: 'discount', formula: '30 * percent / 100', unit: '£' }, { name: 'price', formula: '30 - discount', unit: '£' }], goal: 'percent = 20' })).toMatchObject({ goal: 'discount = 6 and price = 24' })
  expect(tidy('change-and-see', { prompt: 'Set the discount to 20% and see what the new price is.', controls: [{ name: 'discount', min: 0, max: 50, step: 5, unit: '%' }], results: [{ name: 'new_price', formula: '30 - 30 * discount / 100', unit: '£' }], goal: 'new_price = 24 and discount = 20' })).toMatchObject({ goal: 'new_price = 24' })
  // Two marked right on a page with one answer is for the AI to settle.
  expect(tidy('choose-one', { choices: [{ label: 'Hi', right: true }, { label: 'Ho', right: true }] })).not.toHaveProperty('answer')
  // What was sent the long way stays as it is.
  const long = ask().input
  expect(tidy('choose-one', long as object)).toEqual(long)
  // Every example an AI is shown passes as it is shown.
  for (const { kind, example } of lessonTypes.list()) {
    const sent = tidyPages([{ id: 'p', ...flatPage(kind, example as Record<string, unknown>) }]) as PageDoc[]
    expect(workPage(kind, sent[0]!.input).ok || lessonTypes.get(kind)!.input.safeParse(sent[0]!.input).success, kind).toBe(true)
  }
  // Choices sent again with their own right one leave nothing of the old answer.
  // Asked in another way, the scene stays unless a new one comes, or none is wanted.
  const scene = [{ text: 'A boy rides 600 metres.' }]
  const other = (more: object) => mendPages({ pages: [{ ...ask(), before: scene }, order] as never, words: [] }, [{ at: 0, kind: 'keypad', prompt: 'How far?', sameAs: '600', ...more }])
  expect(other({})).toMatchObject({ pages: [{ kind: 'keypad', before: scene }, {}] })
  expect(other({ before: 'A girl.' })).toMatchObject({ pages: [{ before: [{ text: 'A girl.' }] }, {}] })
  expect((other({ before: null }) as { pages: { before?: unknown }[] }).pages[0]!.before).toBeNull()
  const again = mendPages({ pages: [ask() as never, order as never], words: [] }, [{ at: 0, input: { choices: [{ label: 'New', right: true }, { label: 'Old', hint: 'x' }] } }])
  expect('pages' in again && (tidyPages(again.pages) as PageDoc[])[0]!.input).toMatchObject({ answer: 'new' })
  // A new reason takes the place of the one kept from before, whatever name each has.
  const kept = tidyPages([{ id: 'k', kind: 'keypad', input: { prompt: 'How many?', sameAs: '2', why: 'Old.' } }]) as PageDoc[]
  const newer = mendPages({ pages: [...kept, order] as never, words: [] }, [{ at: 0, input: { sameAs: '4', why: 'New.' } }])
  expect('pages' in newer && (tidyPages(newer.pages) as PageDoc[])[0]!.input).toMatchObject({ sameAs: '4', whyRight: 'New.' })
})

it('knows a puzzle made of clues from a topic that only has logic in it', () => {
  expect(['Ordering logic puzzles', 'Logic', 'Riddles'].map(topic => isCluePuzzle('maths', topic))).toEqual([true, true, true])
  expect([isCluePuzzle('maths', 'Logic gates'), isCluePuzzle('maths', 'Percentages'), isCluePuzzle('coding', 'Logic puzzles in Python')]).toEqual([false, false, false])
})

it('mends a refused lesson from its changed pages alone', () => {
  const pages = [{ id: 'a', kind: 'choose-one', input: { prompt: 'One?', why: 'x' } }, { id: 'b', kind: 'text', input: { body: 'long' } }, { id: 'c', kind: 'text', input: { body: 'y' } }]
  const draft = { pages, words: [] }
  const mended = [{ id: 'a', kind: 'choose-one', input: { prompt: 'One?', why: 'Because.' } }, { kind: 'fill-gaps', input: { text: '___' } }]
  expect(mendPages(draft, [{ at: 0, kind: 'choose-one', input: { why: 'Because.' } }, { at: 1, kind: 'fill-gaps', input: { text: '___' } }])).toEqual({ pages: [...mended, pages[2]], mended: true })
  expect(mendPages(draft, [{ at: 0, input: { why: null } }])).toMatchObject({ pages: [{ input: expect.not.objectContaining({ why: null }) }, {}, {}] })
  expect(mendPages(draft, [{ id: 'c', drop: true }])).toEqual({ pages: pages.slice(0, 2), mended: true })
  expect(mendPages(draft, [{ at: 3, kind: 'text', input: {} }])).toEqual({ fix: expect.stringContaining('from 0 to 2') })
  // Told of page 1, it sent 2: it counts from one. Whoever names the right page, or no number, is taken at its word.
  const why = (at: number) => mendPages({ ...draft, refused: [1] }, [{ at, input: { body: 'short' } }])
  expect(why(2)).toEqual(why(1))
  expect(why(1)).toEqual({ pages: [pages[0], { ...pages[1], input: { body: 'short' } }, pages[2]], mended: true })
  expect(why(0)).toMatchObject({ pages: [{ input: { body: 'short' } }, pages[1], pages[2]] })
  // A lesson sent whole is that lesson, and so is one nothing was kept of.
  expect(mendPages(draft, pages.map((page, at) => ({ at, ...page })))).toEqual({ pages, mended: false })
  // A lesson of one page is changed like any other, and pages may only be taken out.
  expect(mendPages({ pages: [pages[0]!], words: [] }, [{ at: 0, kind: 'choose-one', input: { why: 'New.' } }])).toEqual({ pages: [{ ...pages[0], input: { prompt: 'One?', why: 'New.' } }], mended: true })
  expect(mendPages(draft, [{ at: 0, drop: true }, { at: 1, drop: true }, { at: 2, input: { body: 'z' } }])).toEqual({ pages: [{ ...pages[2], input: { body: 'z' } }], mended: true })
  expect(mendPages(undefined, pages.slice(1))).toEqual({ pages: pages.slice(1), mended: false })
  expect(howToMend([{ at: 'pages' }, { at: 'pages[1].input.body' }])).toMatch(/"at": 1 [\s\S]*To add pages, send the whole lesson/)
  expect(howToMend([{ at: 'pages[1].input.body' }])).not.toContain('whole lesson')
  const last = (text: string) => text.split('\n').at(-1)
  expect(last(howToMend([{ at: 'pages[3].input.body' }], { id: 'loops', pages: 6 }))).toBe('Now call write_lesson for lessonId "loops" with page "at": 3 only. The other 5 are kept. Do not write the lesson in the chat: nobody can play it there. If you must stop, the draft is kept: tell the person that "continue" is enough to go on.')
  expect(last(howToMend([{ at: 'pages[4].input.body' }, { at: 'pages[2].input' }], { id: 'loops', pages: 3 }))).toMatch(/with pages "at": 2, "at": 4 only\. The other one is kept\./)
  expect(last(howToMend([{ at: 'pages' }, { at: 'pages[1].input.body' }], { id: 'loops', pages: 6 }))).toMatch(/^Now call write_lesson for lessonId "loops" with the pages that change, or the whole lesson to add pages\./)
  expect(tidyPages([{ id: 'g', kind: 'fill-gaps', input: { answers: ['print'], extra: ['print', 'say'] } }])).toEqual([{ id: 'g', kind: 'fill-gaps', input: { answers: ['print'], extra: ['say'] } }])
  expect(tidyPages([{ id: 'q', kind: 'choose-one', input: { choices: [{ id: 'a', label: 'A', hint: '' }], hint: '' } }, { id: 'f', kind: 'fill-gaps', input: { mistakes: [{ put: '', say: 'x' }] } }])).toEqual([{ id: 'q', kind: 'choose-one', input: { choices: [{ id: 'a', label: 'A' }] } }, { id: 'f', kind: 'fill-gaps', input: { mistakes: [] } }])
  expect(tidyPages([{ id: 'k', kind: 'keypad', input: { form: 'number', mistakes: [{ put: '7', say: 'x' }, { entry: '4*3', say: 'y' }] } }])).toEqual([{ id: 'k', kind: 'keypad', input: { form: 'number', mistakes: [{ entry: '7', say: 'x' }] } }])
})

it('shows a program that was sent as words, and reads none of it as a sentence', () => {
  const java = 'int total = 0;\nfor (int i = 1; i <= 3; i++) {\n    total += i;\n}'
  const figure = (language: string, code: string) => ({ figure: { type: 'code', language, code } })
  expect(tidyPages([{ id: 'k', kind: 'keypad', before: java, prompt: 'What does total hold at the end?', sameAs: '6' }], 'Loops in Java')).toMatchObject([{ before: [figure('java', java)], input: { prompt: 'What does total hold at the end?' } }])
  expect(tidyPages([{ id: 'k', kind: 'keypad', prompt: 'def double(n):\n    return n * 2\n\nprint(double(4))\n\nWhat does it show?', sameAs: '8' }], 'Python functions')).toMatchObject([{ before: [figure('python', 'def double(n):\n    return n * 2\nprint(double(4))')], input: { prompt: 'What does it show?' } }])
  // Words are left as words, and so is everything in a course that is about no language.
  for (const [text, topic] of [['A till shows 4.', 'Python'], ['x = 3', 'Solving equations']] as const) expect(JSON.stringify(tidyPages([{ id: 'k', kind: 'keypad', before: text, prompt: 'What now?', sameAs: '4' }], topic))).not.toContain('figure')
})

it('puts small slips right that change nothing a learner sees', () => {
  const tidy = (kind: string, input: object) => (tidyPages([{ id: 'p', kind, input }], 'Python') as { input: object }[])[0]!.input
  expect(tidy('write-code', { code: '# Here', tests: [{ run: '', has: 'print(', prints: 'Hi' }], notes: [{ on: 'print', say: 'x' }, { on: '# Here', say: 'y' }] })).toMatchObject({ tests: [{ prints: 'Hi' }], notes: [{ on: '# Here', say: 'y' }] })
  expect(tidy('keypad', { form: 'number', pad: 'calculator' })).toEqual({ form: 'number' })
  expect(tidy('choose-one', { choices: [{ id: 'a', label: 'A', shows: 'x' }] })).toEqual({ choices: [{ id: 'a', label: 'A' }] })
})

it('leaves out a field that does not exist, unless something is missing that it may stand for', () => {
  const page = (input: object) => withoutExtras([{ kind: 'put-in-order', input }], lessonTypes) as { input: object }[]
  const good = order.input as { items: object[]; prompt: string }
  expect(page({ ...good, distinct: true })).toEqual([{ kind: 'put-in-order', input: good }])
  expect(page({ prompt: 'Order these.', things: good.items })[0]!.input).toHaveProperty('things')
  const code = { ...OWN_QUIZ, level: 'easy' }
  expect(withoutExtras([{ kind: 'write-code', input: code }], lessonTypes)).toEqual([{ kind: 'write-code', input: OWN_QUIZ }])
})

it('shows pages of the learner\'s own that pass', () => {
  for (const own of [OWN_QUIZ, OWN_SITE]) expect(workPage('write-code', own)).toMatchObject({ ok: true })
})

describe('the level of a course', () => {
  it('is taken from the key or from what is said of the learner, when an older MCP cannot send it', () => {
    expect(levelOf({ subject: 'maths', key: 'maths-middle-school-ab12' })).toBe('middle-school')
    expect(levelOf({ subject: 'maths', key: 'maths-ab12', learner: 'A first-year university student' })).toBe('university')
    expect(levelOf({ subject: 'science', learner: 'Somebody in 7th grade' })).toBe('middle-school')
    expect(levelOf({ subject: 'science', learner: 'a 12 year old' })).toBe('middle-school')
    expect(levelOf({ subject: 'history', learner: 'Curious' })).toBe('high-school')
    expect(levelOf({ subject: 'coding', learner: 'Never wrote a line' })).toBe('beginner')
  })

  it('stays on the course', () => {
    expect(courseOf({ ...plan(), level: 'high-school' }, []).level).toBe('high-school')
    expect(courseOf({ ...plan(), level: undefined }, [])).not.toHaveProperty('level')
  })

  it('takes the words of its level as known, but not the ones the course is about', () => {
    const page = told(`The denominator stands below. ${'It says how many equal parts there are, because one whole was cut. '.repeat(6)}`)
    const said = (level: Level, taught: { word: string; means: string }[] = []) => {
      const one = plan()
      const maths: Plan = { ...one, subject: 'maths', level, lessons: one.lessons.map((lesson, n) => ({ ...lesson, words: n === 1 ? taught : [] })) }
      return lessonProblems(maths, { lessons: [prior] }, { id: maths.lessons[0]!.id, name: 'x', pages: [page] } as LessonDoc).map(({ code }) => code)
    }
    expect(said('middle-school')).toContain('word-unexplained')
    expect(said('high-school')).not.toContain('word-unexplained')
    expect(said('high-school', [{ word: 'denominator', means: 'the number below' }])).toContain('word-unexplained')
  })

  it('gives a lesson with several things to teach pages, and keeps a workspace for putting them together', () => {
    const by = (kinds: string, teach: string | string[]) => {
      const made = checkPlan({ ...input(lesson('All', { by: `${kinds}: finish the game`, teach })), topic: 'Python' })
      return made.ok ? made.plan.lessons[0]!.by : made.problems
    }
    expect(by('write-code and workspace', ['a random number', 'if and else', 'a loop'])).toBe('write-code: finish the game')
    expect(by('workspace', ['a random number', 'if and else', 'a loop'])).toBe('read-code or run-code or write-code: finish the game')
    expect(by('workspace', 'a loop')).toBe('workspace: finish the game')
  })

  it('lets a page that tells be as short as one sentence, and never an essay', () => {
    const codes = (page: PageDoc, level: Level = 'beginner') => lessonProblems({ ...plan(), level }, { lessons: [written('make-it-talk', ask(), order, read('Each line runs in turn.'), ask(), ask())] }, { id: 'give-it-a-name', name: 'x', pages: [page] } as LessonDoc).map(({ code }) => code).filter(code => /^telling|^not-ex|^says-|^to-the-/.test(code))
    expect(codes(told('It prints.'))).toEqual([])
    expect(codes(told('word '.repeat(80)))).toEqual([])
    expect(codes(told('word '.repeat(81)))).toEqual(['says-several'])
    expect(codes(told('word '.repeat(121)), 'university')).toEqual(['says-several'])
    expect(codes(told('```python\nscore = 0\nprint(score)\n```'))).toEqual(['says-nothing'])
    expect(codes(told('Pick the one thing they need for the next question: a loop runs lines again.'))).toEqual(['to-the-writer'])
    // A worked sum and a program are shown, not told.
    expect(codes(told(`${'word '.repeat(40)}\n\n${'$2x + 3 = 11$\n'.repeat(9)}\n\`\`\`python\n${'print(1)\n'.repeat(9)}\`\`\``))).toEqual([])
    expect(codes({ id: 'a', kind: 'keypad', input: { prompt: 'How many?', sameAs: '3' } } as PageDoc)).toEqual(['not-explained'])
    // The one who mends it no longer has the plan before them.
    expect(lessonProblems(plan(), { lessons: [written('make-it-talk', ask(), order, read('Each line runs in turn.'), ask(), ask())] }, { id: 'give-it-a-name', name: 'x', pages: [ask()] } as LessonDoc).find(({ code }) => code === 'not-explained')!.message).toContain('Why does the text show without its quotes?')
  })

  it('sends back a question with a story before it or a fact after it, and lets a short sentence say what a word means', () => {
    const codes = (prompt: string, ...before: string[]) => found(written('make-it-talk', { ...ask(prompt), before: before.map(text => ({ text })) } as PageDoc)).filter(one => /question-(?:long|not-last)|asked-first/.test(one))
    expect(codes('What does it show?', `A shop opens. Mia buys tea. She pays ${'and waits '.repeat(16)}.`)).toEqual(['pages[0] question-long'])
    expect(codes('What does it show?', 'A shop opens. Mia buys tea. She pays.')).toEqual([])
    expect(codes('What does it show? The shop is open.')).toEqual(['pages[0] question-not-last'])
    expect(codes('A **variable** is a name for a value. Which line has a variable?')).toEqual([])
  })

  it('wants two new words at most on a page that tells', () => {
    const codes = (page: PageDoc, { before = ask(), knows = [] as string[], course = [] as LessonDoc[] } = {}) =>
      lessonProblems({ ...plan(), knows }, { lessons: course.length ? course : [prior] }, written('make-it-talk', before, page, ask())).filter(({ code }) => code === 'many-new-words').map(({ at, message }) => `${at} ${message}`)
    const three = read('Pay in dollars is **nominal**. What it buys is **real**, your **purchasing power**.')
    expect(codes(three)).toEqual(['pages[1] This page brings 3 new words: "nominal", "real", "purchasing power". 2 is the most.'])
    expect(codes(three, { before: { ...ask(), before: [{ text: '**Nominal** pay is counted in dollars.' }] } as PageDoc })).toEqual([])
    expect(codes(three, { knows: ['purchasing power'] })).toEqual([])
    expect(codes(three, { course: [written('older', read('**Real** pay is what it buys.'))] })).toEqual([])
    // Forms of one word, a unit, a sign and a number are not words to learn one by one.
    expect(codes(read('A **circuit** with a gap is an **open circuit**, and without one a **closed circuit**. **Voltage** is counted in **volts (V)**, **V** or **12**.'))).toEqual([])
  })

  it('lets a lesson open by saying what it is, and still wants at least as many pages to do as pages they read, with told pages in a row as one', () => {
    const doing = Array.from({ length: 6 }, () => ask())
    const later = (...pages: PageDoc[]) => lessonProblems(plan(), { lessons: [written('make-it-talk', ask(), order, read('Each line runs in turn.'), ask(), ask())] }, written('give-it-a-name', ...pages)).map(problem => problem.code).filter(code => /^opens|^tells/.test(code))
    expect(later(read('It prints.'), ...doing)).toEqual([])
    expect(later(ask(), read('It prints.'), ...doing)).toEqual([])
    expect(later(ask(), read('It prints.'), ask(), read('It stops.'), ask(), ask())).toEqual([])
    expect(later(read('It prints.'), ask(), read('It stops.'), ask())).toEqual(['tells-more'])
    expect(later(ask(), read('It prints.'), read('It stops.'), ask(), ask())).toEqual([])
    expect(later(ask(), read('word '.repeat(45)), read('word '.repeat(46)), ask())).toContain('tells-more')
    expect(later(ask(), ...['One.', 'Two.', 'Three.', 'Four.'].map(said => read(said)), ...doing)).toEqual(['tells-more'])
    expect(later(ask(), read('It prints.'), ask(), read('It stops.'), ...doing)).toEqual([])
  })

  it('accepts a worked example followed by practice and still catches unexplained tasks', () => {
    const gaps = { id: 'g', kind: 'fill-gaps', input: { prompt: 'Print Hi.', language: 'java', text: 'System.out.___("Hi");', answers: ['println'], extra: ['say'] } } as PageDoc
    const example = read('System.out.println("Hello"); prints Hello on its own line. The quotes mark the text to print.')
    const problems = (...pages: PageDoc[]) => lessonProblems(plan(), null, written('make-it-talk', ...pages)).map(problem => problem.code)
    expect(problems(example, gaps)).toEqual([])
    expect(problems(gaps, example, { ...gaps, id: 'again' })).toEqual([])
    expect(problems(gaps)).toContain('lesson-short')
    expect(problems(gaps, { ...gaps, id: 'again' })).toContain('not-explained')
  })
})

it('reads ÷ in a line of tiles, where its reader knows only the sign from maths', () => {
  const [page] = tidyPages([{ kind: 'build-from-tiles', prompt: 'Build it.', line: '? ÷ ? = 300', tiles: ['600', '÷ 2'], mistakes: [{ tiles: ['600', '÷ 5'], say: 'No.' }] }]) as { input: object }[]
  expect(page!.input).toMatchObject({ line: '? \\div ? = 300', tiles: ['600', '\\div 2'], mistakes: [{ tiles: ['600', '\\div 5'] }] })
})

it('knows the refused pages by their kinds when they come back without a number', () => {
  const page = (kind: string, id: string) => ({ id, kind, input: { why: id } })
  const draft = { pages: [page('keypad', 'a'), page('text', 'b'), page('put-in-order', 'c'), page('keypad', 'd'), page('text', 'e')], words: [], refused: [3, 2] }
  const both = mendPages(draft as never, [{ kind: 'put-in-order', why: 'new c' }, { kind: 'keypad', why: 'new d' }])
  expect('pages' in both && both.pages.map(one => (one as { input: { why: string } }).input.why)).toEqual(['a', 'b', 'new c', 'new d', 'e'])
  for (const sent of [[{ kind: 'text', why: 'x' }, { kind: 'keypad', why: 'y' }], [{ kind: 'put-in-order', why: 'x' }]]) expect(mendPages(draft as never, sent)).toHaveProperty('fix')
})

it('puts a program in an explanation in its marks when they were forgotten', () => {
  const body = (said: string, topic = 'Java loops') => (tidyPages([{ kind: 'text', body: said }], topic) as any)[0].input.body
  expect(body('A while loop checks first:\n\nint n = 1;\nwhile (n < 3) {\n  n++;\n}\n\nIt stops at 3.')).toBe('A while loop checks first:\n\n```java\nint n = 1;\nwhile (n < 3) {\n  n++;\n}\n```\n\nIt stops at 3.')
  for (const said of ['A loop repeats.\nIt stops when the test is false.', '- Start: `i = 0`\n- Step: `i++`', 'Look:\n\n```java\nint n = 1;\n```']) expect(body(said)).toBe(said)
  expect(body('x = 2\ny = 3', 'Quadratics')).toBe('x = 2\ny = 3')
})

it('shows code above a question as code when it came as plain words', () => {
  const above = (before: unknown, topic = 'Loops in Java') => (tidyPages([{ kind: 'keypad', prompt: 'What prints last?', before, sameAs: '9' }], topic) as PageDoc[])[0]!.before
  const loop = 'for (int i = 1; i < 10; i++) {\n    System.out.println(i);\n}'
  const shown = [{ figure: { type: 'code', language: 'java', code: loop } }]
  for (const sent of [loop, [loop], [{ text: loop }], `\`\`\`java\n${loop}\n\`\`\``]) expect(above(sent)).toEqual(shown)
  expect(above('n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1', 'Python')).toMatchObject([{ figure: { language: 'python' } }])
  // Words stay words, also beside code and in a course about anything else.
  for (const said of ['The loop runs while i is below 10.', `Read this loop.\n${loop}`]) expect(JSON.stringify(above(said) ?? '')).not.toContain('figure')
  expect(JSON.stringify(above('x = 4', 'Straight lines') ?? '')).not.toContain('figure')
})

it('lets an AI be rid of the pages of a refused lesson', () => {
  const page = (kind: string, id: string) => ({ id, kind, input: { body: id } })
  const draft = { pages: [page('text', 'a'), page('read-code', 'b'), page('keypad', 'c')], words: [], refused: [] }
  const workspace = { kind: 'workspace', input: { teach: 'All of it.' } }
  // Told that a workspace is the only page of its lesson, it sends just that, numbered or not.
  expect(mendPages(draft as never, [workspace])).toEqual({ pages: [workspace], mended: false })
  expect(mendPages(draft as never, [{ at: 0, ...workspace }])).toEqual({ pages: [workspace], mended: false })
  expect(mendPages(draft as never, [{ at: 0, ...workspace }, { at: 1, drop: true }, { at: 2, drop: true }])).toEqual({ pages: [workspace], mended: true })
  // The one it sent before is mended, and stands alone too.
  const both = { ...draft, pages: [page('text', 'a'), page('workspace', 'w')] }
  for (const at of [{}, { at: 1 }]) expect(mendPages(both as never, [{ ...at, ...workspace }])).toEqual({ pages: [{ id: 'w', kind: 'workspace', input: { body: 'w', teach: 'All of it.' } }], mended: true })
  // A lesson of one page is mended by its fields, like any other.
  expect(mendPages({ ...draft, pages: [page('workspace', 'w')] } as never, [{ at: 0, hints: ['Look.'] }])).toEqual({ pages: [{ id: 'w', kind: 'workspace', input: { body: 'w', hints: ['Look.'] } }], mended: true })
})

it('keeps a name made of capitals for the lesson that explains it, and reads "or" as the small word', () => {
  const about = (word: string) => ({
    subject: 'coding', topic: 'How a website is found', learner: 'new to it', name: 'Finding a Website', goal: 'Say how a name becomes a page.', description: 'Work out a new case alone.', knows: [], later: [],
    lessons: ['First', 'Second'].map((name, n) => ({ id: name.toLowerCase(), name, can: 'say it', teach: 'x', by: 'keypad: x', trap: 'x', words: n ? [{ word, means: 'x' }] : [] })),
  }) as never
  const lesson = (body: string) => ({ id: 'first', name: 'First', pages: [{ id: 'a', kind: 'text', input: { body } }] }) as never
  const early = (word: string, body: string) => lessonProblems(about(word), null, lesson(body), []).filter(one => one.message.includes('is not explained until')).length
  expect(early('DNS', 'The browser asks DNS for the number.')).toBe(1)
  expect(early('OR', 'It opens by name or by number.')).toBe(0)
  expect(early('browser', 'Open the browser.')).toBe(0)
})

it('matches the runtime to the current unit and keeps usable alternatives', () => {
  const planned = (by: string) => input(lesson('Print a total', { by }))
  expect(codes(planned('write-code: print a total'))).toContain('wrong-language')
  expect(codes(planned('workspace: print a total'))).toEqual([])
  const mixed = checkPlan({ ...planned('workspace or write-code: print a total'), unit: 'JavaScript' })
  expect(mixed.ok && mixed.plan.lessons[0]?.by).toBe('write-code: print a total')
  expect(codes({ ...planned('run-code: test a condition'), unit: 'Python' })).toEqual([])
  expect(codes({ ...planned('run-code: test a condition'), topic: 'Loops', subtype: 'JavaScript', name: 'Loops in Practice' })).toContain('wrong-language')
})

it('keeps guided programming explanations with the editable example without exposing the solution', () => {
  const planWithCode = { ...plan(), topic: 'JavaScript' }
  const problems = (teach?: string) => lessonProblems(planWithCode, null, written('make-it-talk', {
    id: 'p', kind: 'write-code', input: { ...PROGRAM_PAGE, teach },
  })).map(problem => problem.code)
  expect(problems('An age of 12 is exactly the cutoff. Check whether 12 belongs with the younger children or the adults.')).toEqual([])
  expect(problems()).toContain('not-explained')
  expect(problems('   ')).toContain('lesson-short')
  expect(problems('word '.repeat(121))).toEqual(['telling-long'])
  expect(problems('Copy this.\n```javascript\n' + PROGRAM_PAGE.solution + '\n```')).toContain('code-answer-shown')
})

it('makes a typed \\n in words a new line, and a program in a prompt a block of code', () => {
  const sent = { kind: 'choose-one', input: { prompt: 'scores = {"Maya": 88, "Liam": 92}\\nprint(scores["Sam"])\\n\\nWhat happens when this runs?', choices: [{ id: 'a', label: 'Prints 0' }, { id: 'b', label: 'Stops with KeyError' }], answer: 'b', why: 'Sam is not a key.\\nSo it stops.' } }
  const [page] = tidyPages([sent], 'Python') as { before?: { figure?: { code: string } }[]; input: { prompt: string; why: string } }[]
  expect(page!.input.prompt).toBe('What happens when this runs?')
  expect(page!.before?.[0]?.figure?.code).toBe('scores = {"Maya": 88, "Liam": 92}\nprint(scores["Sam"])')
  expect(page!.input.why).toBe('Sam is not a key.\nSo it stops.')
  // Inside code marks, maths or quotes it is the two characters.
  expect(linesInWords('Print `"a\\nb"` and "c\\nd", with $\\nabla f$ and \\(\\neq\\).\\nNext.')).toBe('Print `"a\\nb"` and "c\\nd", with $\\nabla f$ and \\(\\neq\\).\nNext.')
})
