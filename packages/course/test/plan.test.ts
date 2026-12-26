import { describe, expect, it } from 'vitest'
import { LEVELS, type LessonDoc, type Level, type PageDoc } from '../src/index.js'
import { applyOps } from '../src/ops.js'
import { courseKinds } from '../src/parts/index.js'
import { offeredOf } from '../src/offered.js'
import { workPage } from '../src/work/index.js'
import { OWN_QUIZ, OWN_SITE, PROGRAM_PAGE, SUBJECT_KEYS, afterLesson, checkPlan, cluesMended, courseOf, flatPage, howToMend, howToPlan, keyOf, laidOutOps, lessonProblems, levelOf, mendPages, orderFor, planGoesOn, planKept, tidyPages, withoutExtras, wayOf, wordsMet, type Plan, type PlanInput } from '../src/plan.js'

const kinds = offeredOf(courseKinds())
const lesson = (name: string, more: Partial<NonNullable<PlanInput['lessons']>[number]> = {}) => ({ name, can: 'print a message', asks: 'Why does the text show without its quotes?', teach: 'println shows text', words: [], trap: 'forgetting the quotes', ...more })
const input = (...lessons: ReturnType<typeof lesson>[]): PlanInput => ({ subject: 'code', topic: 'Java', learner: 'never wrote code', name: 'Make Java Decide', goal: 'Write small programs that decide and repeat.', lessons })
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
const order = { id: 'o', kind: 'put-in-order', input: kinds.get('put-in-order')!.example } as PageDoc
const written = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
const found = (one: LessonDoc, course: LessonDoc[] = [], extra = [] as { word: string; means: string }[]) => lessonProblems(plan(), { lessons: course }, one, extra).map(problem => `${problem.at} ${problem.code}`)

describe('what an AI is told before it plans', () => {
  it('gives each subject its own way of teaching, and a key that shows it was read', () => {
    const keys = SUBJECT_KEYS.map(subject => keyOf(subject, 'beginner'))
    expect(new Set(keys).size).toBe(keys.length)
    for (const subject of SUBJECT_KEYS) {
      const text = howToPlan({ subject, topic: 'x', level: 'beginner' })
      expect(text).toContain(keyOf(subject, 'beginner'))
      // One answer an AI reads whole. A tool's answer is cut off at 25,000 tokens in some apps, and skimmed long before.
      expect(text.length, subject).toBeLessThan(9000)
    }
  })

  it('has the person asked first when the request leaves too much open, and never twice', () => {
    for (const request of ['open', 'school'] as const) {
      const text = howToPlan({ subject: 'maths', topic: 'x', request })
      expect(text).toMatch(/just start[\s\S]*task sheet[\s\S]*request "ready"/)
      expect(text).not.toContain(keyOf('maths', 'high-school'))
    }
    expect(howToPlan({ subject: 'maths', topic: 'x', request: 'ready' })).not.toContain('## Ask')
    // An older MCP cannot send it, so its AI is told when to ask along with the rest.
    expect(howToPlan({ subject: 'maths', topic: 'x' })).toMatch(/## Ask[\s\S]*## Plan/)
  })

  it('offers the rover to who asks for one, or for loops, also under a topic as wide as Python', () => {
    const offers = (learner: string, topic = 'Python') => howToPlan({ subject: 'code', topic, learner, request: 'ready' }).includes('drive-rover (')
    expect(offers('Wants a rover driving on roads')).toBe(true)
    expect(offers('New to while loops and if statements')).toBe(true)
    expect(offers('Knows lists, wants dictionaries')).toBe(false)
    expect(offers('Wants to know if it suits them')).toBe(false)
  })

  it('never hands Claude a question about the level, and hands it to every other app', () => {
    for (const request of ['open', 'school', undefined] as const) {
      const asked = (app?: string) => howToPlan({ subject: 'other', topic: 'guitar', request }, app).split('## Plan')[0]!
      for (const app of ['Claude', 'Claude Code', 'claude.ai']) {
        expect(asked(app)).not.toMatch(/\*\*Level|beginner, intermediate|elementary, middle/)
        expect(asked(app)).toMatch(/Never ask for a level, grade, year or age[\s\S]*they can change it/)
        expect(asked(app)).toMatch(/just start[\s\S]*task sheet/)
      }
      for (const app of ['ChatGPT', 'Gemini', undefined]) expect(asked(app)).toContain('**Level:**')
    }
  })

  it('knows the order of lessons for the topics asked for most', () => {
    const first = (subject: Parameters<typeof orderFor>[0], topic: string) => orderFor(subject, topic)?.split('\n')[0]
    expect(first('code', 'Java for beginners')).toBe('# Java')
    expect(first('code', 'JavaScript')).toBe('# JavaScript')
    expect(first('code', 'Python 3')).toBe('# Python')
    expect(first('code', 'HTML & CSS')).toBe('# HTML and CSS')
    expect(first('code', 'Rust')).toBeUndefined()
    expect(first('language', 'Korean')).toBe('# The first two parts, for any language')
    expect(first('maths', 'solving quadratic equations')).toBe('# Quadratics')
    expect(first('maths', 'linear equations')).toBe('# Linear equations')
    expect(first('maths', 'topology')).toBeUndefined()
  })
})

describe('checkPlan', () => {
  it('keeps a good plan, with an id for every lesson', () => {
    expect(plan().lessons.map(one => one.id)).toEqual(['make-it-talk', 'give-it-a-name', 'go-round-again'])
  })

  it('names what makes a weak one', () => {
    expect(codes({ ...input(), name: undefined })).toEqual(['plan-empty'])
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

  it('wants to know the page each lesson is learned by, and enough of them that move', () => {
    const science = (...by: (string | undefined)[]) => codes({ ...input(...by.map((one, n) => lesson(`Step ${n}`, { by: one }))), subject: 'science' })
    expect(science('change-and-see: add bulbs', 'keypad: work out the current')).toEqual([])
    expect(science('keypad: work it out', 'keypad: work it out')).toEqual(['plan-nothing-moves'])
    expect(science('change-and-see: add bulbs', undefined)).toEqual(['plan-no-page'])
    // An older MCP cannot send it.
    expect(science(undefined, undefined)).toEqual([])
  })

  it('wants the question a learner would ask, and hands it to the one who writes the lesson', () => {
    const { asks: _, ...unasked } = lesson('Loops')
    expect(codes(input(unasked as ReturnType<typeof lesson>))).toEqual(['plan-no-question'])
    expect(codes(input(lesson('Loops', { asks: 'Show that a loop repeats.' })))).toEqual(['plan-no-question'])
    // An older MCP has no field for it, so the question may open the answer.
    const done = checkPlan(input({ ...unasked, teach: 'Why does 9.2 stay on the screen? `print` ran before the change.' } as ReturnType<typeof lesson>))
    if (!done.ok) throw new Error(done.problems[0]!.message)
    expect(done.plan.lessons[0]).toMatchObject({ asks: 'Why does 9.2 stay on the screen?', teach: '`print` ran before the change.' })
    expect(afterLesson(done.plan, 'c', { lessons: [] })).toContain('they wonder: "Why does 9.2 stay on the screen?"')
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

  it('wants half the answers made, and few words on a page', () => {
    expect(found(written('make-it-talk', ask(), ask(), ...good.slice(2)))).toEqual(['pages[1] mostly-picks'])
    // Half, rounded up.
    expect(found(written('make-it-talk', ...good, ask()))).toEqual([])
    expect(found(written('make-it-talk', { ...ask(), before: [{ text: 'word '.repeat(88) }] } as PageDoc, ...good.slice(1)))).toEqual(['pages[0] question-long', 'pages[0] asking-long'])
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
    const spanish = { ...plan(), goal: 'Escribe un programa que saluda.' }
    spanish.lessons = spanish.lessons.map(lesson => ({ ...lesson, can: 'escribir un saludo' }))
    const puzzle: PageDoc = { id: 'c', kind: 'solve-clues', input: { prompt: '¿Quién va primero?', things: ['Ana', 'Leo', 'Eva', 'Sol'], places: ['1', '2', '3', '4'], clues: ['Ana is not next to Eva', 'Leo is 1 or 2'] } }
    const codesOf = (from: Plan) => lessonProblems(from, null, written('make-it-talk', ...good, puzzle)).map(({ code }) => code)
    expect(codesOf(spanish)).toEqual(['clues-in-english'])
    expect(codesOf(plan())).toEqual([])
    const logic = { ...spanish, subject: 'maths' as const, topic: 'logic puzzles' }
    expect(planKept(logic, 'c1', null, courseKinds())).not.toContain('solve-clues')
    expect(planKept({ ...logic, goal: 'Solve any puzzle of this kind alone.' }, 'c1', null, courseKinds())).toContain('solve-clues')
  })

  it('holds a lesson to the page its plan says it is learned by, until one was tried', () => {
    const planned = plan()
    planned.lessons[0]!.by = 'change-and-see: set the price'
    const codesOf = () => lessonProblems(planned, null, written('make-it-talk', ...good)).map(problem => problem.code)
    expect(codesOf()).toEqual(['not-learned-by'])
    // Two kinds named: either will do.
    planned.lessons[0]!.by = 'keypad or put-in-order: change-and-see would do as well'
    expect(codesOf()).toEqual([])
    planned.lessons[0]!.by = 'change-and-see: set the price'
    planned.drafts = { 'make-it-talk': { pages: [{ kind: 'change-and-see' }], words: [] } }
    expect(codesOf()).toEqual([])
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
    expect(found(written('make-it-talk', ...good, program({})))).toEqual([])
    expect(found(written('make-it-talk', ...good, program({ tests: [{ prints: 'Child' }] })))).toEqual(['pages[5] one-case'])
    expect(found(written('make-it-talk', ...good, program({ solution: 'console.log(age)', tests: [{ prints: '8' }] })))).toEqual(['pages[5] one-case'])
    expect(found(written('make-it-talk', ...good, program({ solution: 'age = 9\nconsole.log(age)', tests: [{ prints: '9' }] })))).toEqual([])
    // A value the test wants and the page never says can only be guessed.
    const site = (prompt: string) => found(written('make-it-talk', ...good, program({ prompt, language: 'html', above: undefined, code: '', solution: '<h1>Our menu</h1>', tests: [{ find: 'h1', text: 'Our menu' }] })))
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
    const sorts = (subject: Plan['subject'], prompt: string) => lessonProblems({ ...plan(), subject }, { lessons: [] }, written('make-it-talk', ...good, { ...order, input: { ...order.input as object, prompt } })).map(({ code }) => code)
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
    // Said with the words beside it: it may stand in a choice, where nobody looks for it.
    expect(lessonProblems(plan(), { lessons: [] }, written('make-it-talk', ask(), read('Put it in a variable.'), ...doing)).map(problem => problem.message)).toEqual(['"variable" is not explained until "Give It a Name". It stands in "Put it in a variable.".'])
    // Explained in this lesson, in an earlier one, or sent along with its meaning. In code it is only a name.
    expect(found(written('go-round-again', ask(), read('A loop runs lines again. A variable counts.'), ...doing))).toEqual([])
    expect(found(written('make-it-talk', ask(), read('A compiler turns it into something the computer can run.'), ...doing), [], [{ word: 'compiler', means: 'what turns your code into a program' }])).toEqual([])
    expect(found(written('make-it-talk', ask(), read('Leave `class` and `static` for later.'), ...doing))).toEqual([])
  })

  it('wants a new word explained before it is asked about', () => {
    expect(found(written('give-it-a-name', ask('Which one is a variable?'), read('A variable is a name for a value.'), ...doing))).toEqual(['pages[0] word-asked-first'])
    // A planned word that never comes is still new to the learner in the next lesson.
    expect(found(written('give-it-a-name', ...good))).toEqual([])
    expect(wordsMet(written('give-it-a-name', ...good), [variable])).toEqual([])
    expect(wordsMet(written('give-it-a-name', read('A variable is a name.')), [variable])).toEqual([variable])
  })

  it('wants lessons of a fair length that end on something to try, and not all alike', () => {
    expect(found(written('make-it-talk', ...good.slice(1, 4)))).toEqual(['pages lesson-short'])
    expect(found(written('make-it-talk', ...good, ...good, ...good))).toContain('pages lesson-long')
    expect(found(written('make-it-talk', ask(), ...doing, read('That is all.')))).toEqual(['pages[4] ends-telling'])
    const same = ['a', 'b', 'c'].map(id => written(id, ...good))
    expect(found(written('make-it-talk', ...good), same.slice(2))).toEqual([])
    expect(found(written('make-it-talk', ...good), same)).toEqual(['pages one-mould'])
    expect(found(written('make-it-talk', ask(), told('word '.repeat(112)), ...doing))).toEqual(['pages[1] telling-long'])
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
  const edited = (...ops: object[]) => { const done = applyOps(course as never, laidOutOps(ops) as never, kinds); return done.ok ? done.course.lessons[0]!.pages : done }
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
  const works = (one: ReturnType<typeof page>) => kinds.get('solve-clues')!.input.safeParse(one.input).success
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
  expect(tidy('put-in-order', { items: ['Same', 'Other', 'Same'] })).toEqual({ items: [{ id: 'same', label: 'Same' }, { id: 'other', label: 'Other' }, { id: 'same-3', label: 'Same' }] })
  expect(tidy('put-in-order', { items: ['a = 1', 'print(a)', 'print("b")', '# the end'] })).toMatchObject({ items: [{}, {}, { label: 'print("b")' }] })
  expect(tidy('match-pairs', { pairs: [{ left: 'A', right: 'B', hint: '' }] })).toEqual({ pairs: [{ id: 'a', left: 'A', right: 'B' }] })
  expect(tidy('keypad', { sameAs: '\\frac{3}{4}' })).toMatchObject({ form: 'number' })
  expect(tidy('keypad', { sameAs: '3(x + 4)' })).not.toHaveProperty('form')
  expect(tidy('fill-gaps', { answers: ['a'], extra: [], mistakes: [{ put: 'b', say: 'x' }] })).toMatchObject({ extra: ['b'] })
  // Two marked right on a page with one answer is for the AI to settle.
  expect(tidy('choose-one', { choices: [{ label: 'Hi', right: true }, { label: 'Ho', right: true }] })).not.toHaveProperty('answer')
  // What was sent the long way stays as it is.
  const long = ask().input
  expect(tidy('choose-one', long as object)).toEqual(long)
  // Every example an AI is shown passes as it is shown.
  for (const { kind, example } of kinds.list()) {
    const sent = tidyPages([{ id: 'p', ...flatPage(kind, example as Record<string, unknown>) }]) as PageDoc[]
    expect(workPage(kind, sent[0]!.input).ok || kinds.get(kind)!.input.safeParse(sent[0]!.input).success, kind).toBe(true)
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

it('teaches a topic with the pages it uses, and a beginner with the first part', () => {
  expect(['Ordering logic puzzles', 'Logic', 'Riddles'].map(topic => wayOf('maths', topic))).toEqual(['puzzles', 'puzzles', 'puzzles'])
  expect([wayOf('maths', 'Logic gates'), wayOf('maths', 'Percentages'), wayOf('code', 'Logic puzzles in Python')]).toEqual(['maths', 'maths', 'code'])
  const kept = (subject: Plan['subject'], topic: string) => planKept({ ...plan(), subject, topic }, 'c1', null, kinds)
  expect(kept('maths', 'Logic puzzles')).toContain('solve-clues')
  expect(kept('maths', 'Logic puzzles')).not.toMatch(/build-from-tiles|plot|change-and-see/)
  expect(kept('maths', 'Percentages')).not.toMatch(/build-from-tiles|- plot/)
  expect(kept('maths', 'Quadratic equations')).toMatch(/- build-from-tiles[\s\S]*- plot/)
  expect(howToPlan({ subject: 'maths', topic: 'Logic puzzles', request: 'ready' })).toMatch(/They solve, on every page[\s\S]*# Logic puzzles/)
  expect(kept('science', 'Electric circuits')).not.toMatch(/- plot|- solve-clues/)
  const python = (learner: string) => orderFor('code', 'Python', learner)!
  expect(python('A beginner')).toMatch(/Part 1: [\s\S]*Later parts: Many things; Your own tools\.$/)
  expect(python('Knows lists and loops well')).toContain('Go Through Them')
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
  expect(mendPages(undefined, pages.slice(1))).toEqual({ pages: pages.slice(1), mended: false })
  expect(howToMend([{ at: 'pages' }, { at: 'pages[1].input.body' }])).toMatch(/"at": 1 [\s\S]*whole lesson only to add pages/)
  expect(howToMend([{ at: 'pages[1].input.body' }])).toContain('Do not send the other pages again.')
  expect(tidyPages([{ id: 'g', kind: 'fill-gaps', input: { answers: ['print'], extra: ['print', 'say'] } }])).toEqual([{ id: 'g', kind: 'fill-gaps', input: { answers: ['print'], extra: ['say'] } }])
  expect(tidyPages([{ id: 'q', kind: 'choose-one', input: { choices: [{ id: 'a', label: 'A', hint: '' }], hint: '' } }, { id: 'f', kind: 'fill-gaps', input: { mistakes: [{ put: '', say: 'x' }] } }])).toEqual([{ id: 'q', kind: 'choose-one', input: { choices: [{ id: 'a', label: 'A' }] } }, { id: 'f', kind: 'fill-gaps', input: { mistakes: [] } }])
  expect(tidyPages([{ id: 'k', kind: 'keypad', input: { form: 'number', mistakes: [{ put: '7', say: 'x' }, { entry: '4*3', say: 'y' }] } }])).toEqual([{ id: 'k', kind: 'keypad', input: { form: 'number', mistakes: [{ entry: '7', say: 'x' }] } }])
})

it('leaves out a field that does not exist, unless something is missing that it may stand for', () => {
  const page = (input: object) => withoutExtras([{ kind: 'put-in-order', input }], kinds) as { input: object }[]
  const good = order.input as { items: object[]; prompt: string }
  expect(page({ ...good, distinct: true })).toEqual([{ kind: 'put-in-order', input: good }])
  expect(page({ prompt: 'Order these.', things: good.items })[0]!.input).toHaveProperty('things')
  const code = { ...OWN_QUIZ, level: 'easy' }
  expect(withoutExtras([{ kind: 'write-code', input: code }], kinds)).toEqual([{ kind: 'write-code', input: OWN_QUIZ }])
})

it('hands out the next lesson each time, and the last look at the end', () => {
  const one = plan()
  const first = planKept(one, 'c1', null, kinds)
  expect(first).toContain('lessonId "make-it-talk"')
  // The longest thing an AI reads, so it stays short, and quotes that travel as two signs stay out of it. Maths has one page more, with a picture to take hold of.
  for (const subject of SUBJECT_KEYS) for (const level of LEVELS) expect(JSON.stringify(planKept({ ...one, subject, level }, 'c1', null, kinds)).length, subject).toBeLessThan(subject === 'maths' ? 11_800 : 11_000)
  expect(planKept({ ...one, subject: 'science', topic: 'Electric circuits' }, 'c1', null, kinds)).toContain('circuit:true')
  expect(planGoesOn(one, 'c1', { lessons: [written('make-it-talk', order)] }, kinds)).toContain('variable (a name for a value the program keeps)')
  // Two lessons never open and end alike, because the next one is told how this one did.
  expect(afterLesson(one, 'c1', { lessons: [written('make-it-talk', order, ask())] })).toContain('Last time it opened on put-in-order and ended on choose-one: this one opens and ends on others.')
  expect(afterLesson(one, 'c1', { lessons: [written('make-it-talk', order)] })).toMatch(/1 of 3 lessons made[\s\S]*lessonId "give-it-a-name"[\s\S]*New words: variable\./)
  // The last lesson of a course that makes something ends on one of the learner's own, and only the last.
  const upTo = (n: number, topic: string) => afterLesson({ ...one, subject: 'code', topic }, 'c1', { lessons: one.lessons.slice(0, n).map(({ id }) => written(id, order)) })
  expect(upTo(2, 'Python')).toContain("one of the learner's own")
  expect(upTo(2, 'HTML and CSS')).toContain('Save Page')
  expect(upTo(1, 'Python') + upTo(2, 'Java')).not.toContain("one of the learner's own")
  for (const own of [OWN_QUIZ, OWN_SITE]) expect(workPage('write-code', own)).toMatchObject({ ok: true })
  expect(afterLesson(one, 'c1', { lessons: one.lessons.map(({ id }) => written(id, order)) })).toContain('Every planned lesson is made')
})

describe('the level of a course', () => {
  it('hands out the ways of the level that was chosen, and of no other', () => {
    const told = howToPlan({ subject: 'maths', topic: 'Derivatives', level: 'elementary', request: 'ready' })
    expect(told).toMatch(/## This level: Elementary[\s\S]*No letters for numbers/)
    expect(told).not.toContain('Definitions are exact')
    expect(told).not.toContain('apples')
    const kept = planKept({ ...plan(), subject: 'maths', level: 'university' }, 'c1', null, kinds)
    expect(kept).toContain('telescoping')
    expect(kept).toContain('It is for Middle School; yours takes the steps, terms and questions of University.')
    // A new chat has not read what the plan was made with.
    expect(planGoesOn({ ...plan(), level: 'university' }, 'c1', { lessons: [] }, kinds)).toContain('Definitions are exact')
  })

  it('is taken from the key or from what is said of the learner, when an older MCP cannot send it', () => {
    expect(levelOf({ subject: 'maths', key: keyOf('maths', 'middle-school') })).toBe('middle-school')
    expect(levelOf({ subject: 'maths', key: 'maths-ab12', learner: 'A first-year university student' })).toBe('university')
    expect(levelOf({ subject: 'science', learner: 'Somebody in 7th grade' })).toBe('middle-school')
    expect(levelOf({ subject: 'science', learner: 'a 12 year old' })).toBe('middle-school')
    expect(levelOf({ subject: 'history', learner: 'Curious' })).toBe('high-school')
    expect(levelOf({ subject: 'code', learner: 'Never wrote a line' })).toBe('beginner')
    expect(howToPlan({ subject: 'maths', topic: 'x' })).toContain('You did not say a level')
    expect(howToPlan({ subject: 'maths', topic: 'x', level: 'university' })).not.toContain('You did not say a level')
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
      return lessonProblems(maths, null, { id: maths.lessons[0]!.id, name: 'x', pages: [page] } as LessonDoc).map(({ code }) => code)
    }
    expect(said('middle-school')).toContain('word-unexplained')
    expect(said('high-school')).not.toContain('word-unexplained')
    expect(said('high-school', [{ word: 'denominator', means: 'the number below' }])).toContain('word-unexplained')
  })

  it('lets a page that tells be as short as one sentence, and never an essay', () => {
    const codes = (page: PageDoc, level: Level = 'beginner') => lessonProblems({ ...plan(), level }, null, { id: 'make-it-talk', name: 'x', pages: [page] } as LessonDoc).map(({ code }) => code).filter(code => /^telling|^not-ex/.test(code))
    expect(codes(told('It prints.'))).toEqual([])
    expect(codes(told('word '.repeat(60)))).toEqual([])
    expect(codes(told('word '.repeat(61)))).toEqual(['telling-long'])
    expect(codes(told('word '.repeat(61)), 'university')).toEqual(['telling-long'])
    expect(codes({ id: 'a', kind: 'keypad', input: { prompt: 'How many?', sameAs: '3' } } as PageDoc)).toEqual(['not-explained'])
    // The one who mends it no longer has the plan before them.
    expect(lessonProblems(plan(), null, { id: 'make-it-talk', name: 'x', pages: [ask()] } as LessonDoc).find(({ code }) => code === 'not-explained')!.message).toContain('Why does the text show without its quotes?')
  })

  it('sends back a question with a story before it or a fact after it, and lets a short sentence say what a word means', () => {
    const codes = (prompt: string, ...before: string[]) => found(written('make-it-talk', { ...ask(prompt), before: before.map(text => ({ text })) } as PageDoc)).filter(one => /question-(?:long|not-last)|asked-first/.test(one))
    expect(codes('What does it show?', 'A shop opens. Mia buys tea. She pays.')).toEqual(['pages[0] question-long'])
    expect(codes('What does it show? The shop is open.')).toEqual(['pages[0] question-not-last'])
    expect(codes('A **variable** is a name for a value. Which line has a variable?')).toEqual([])
  })

  it('wants two new words at most on a page that tells', () => {
    const codes = (page: PageDoc, { before = ask(), knows = [] as string[], course = [] as LessonDoc[] } = {}) =>
      lessonProblems({ ...plan(), knows }, { lessons: course }, written('make-it-talk', before, page, ask())).filter(({ code }) => code === 'many-new-words').map(({ at, message }) => `${at} ${message}`)
    const three = read('Pay in dollars is **nominal**. What it buys is **real**, your **purchasing power**.')
    expect(codes(three)).toEqual(['pages[1] This page brings 3 new words: "nominal", "real", "purchasing power". 2 is the most.'])
    expect(codes(three, { before: { ...ask(), before: [{ text: '**Nominal** pay is counted in dollars.' }] } as PageDoc })).toEqual([])
    expect(codes(three, { knows: ['purchasing power'] })).toEqual([])
    expect(codes(three, { course: [written('older', read('**Real** pay is what it buys.'))] })).toEqual([])
    // Forms of one word, a unit, a sign and a number are not words to learn one by one.
    expect(codes(read('A **circuit** with a gap is an **open circuit**, and without one a **closed circuit**. **Voltage** is counted in **volts (V)**, **V** or **12**.'))).toEqual([])
  })

  it('has them try before it tells, and do three pages for each page they read', () => {
    const doing = Array.from({ length: 6 }, () => ask())
    const codes = (...pages: PageDoc[]) => found(written('make-it-talk', ...pages)).map(one => one.split(' ')[1]).filter(code => /^opens|^tells/.test(code!))
    expect(codes(read('It prints.'), ...doing)).toEqual(['opens-telling'])
    expect(codes(ask(), read('It prints.'), ...doing)).toEqual([])
    expect(codes(ask(), read('It prints.'), ask(), read('It stops.'), ask(), ask())).toEqual(['tells-more'])
    expect(codes(ask(), read('It prints.'), ask(), read('It stops.'), ...doing)).toEqual([])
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

it('keeps a name made of capitals for the lesson that explains it, and reads "or" as the small word', () => {
  const about = (word: string) => ({
    subject: 'code', topic: 'How a website is found', learner: 'new to it', name: 'Finding a Website', goal: 'Say how a name becomes a page.', knows: [], later: [],
    lessons: ['First', 'Second'].map((name, n) => ({ id: name.toLowerCase(), name, can: 'say it', teach: 'x', by: 'keypad: x', trap: 'x', words: n ? [{ word, means: 'x' }] : [] })),
  }) as never
  const lesson = (body: string) => ({ id: 'first', name: 'First', pages: [{ id: 'a', kind: 'text', input: { body } }] }) as never
  const early = (word: string, body: string) => lessonProblems(about(word), null, lesson(body), []).filter(one => one.message.includes('is not explained until')).length
  expect(early('DNS', 'The browser asks DNS for the number.')).toBe(1)
  expect(early('OR', 'It opens by name or by number.')).toBe(0)
  expect(early('browser', 'Open the browser.')).toBe(0)
})
