import { expect, it } from 'vitest'
import type { LessonDoc, PageDoc } from '../src/doc.js'
import { checkPlan, lessonProblems, taughtBy, type PlannedStep, type PlanInput } from '../src/plan.js'

const planned = (subject: string, topic: string) => {
  const lesson = (name: string) => ({ name, can: 'do it', asks: 'Why does it work?', teach: 'it works', words: [], trap: 'a slip' })
  const done = checkPlan({ subject, topic, learner: 'never did it', level: 'beginner', name: `Start ${topic}`, goal: 'Do it alone.', description: 'Work out a new case alone.', learn: ['One', 'Two'], lessons: [lesson('First Steps'), lesson('Next Steps')] } as PlanInput)
  if (!done.ok) throw new Error(done.problems[0]!.message)
  return done.plan
}
const text = (body: string) => ({ id: body.slice(0, 6), kind: 'text', input: { body } }) as PageDoc
const program = (code: string, prompt = 'What does it show?') => ({ id: code.slice(0, 6), kind: 'choose-one', before: [{ figure: { type: 'code', language: 'python', code } }], input: { prompt, answer: 'a', choices: [{ id: 'a', label: 'Hi' }, { id: 'b', label: 'Bye', hint: 'x' }] } }) as PageDoc
const reading = (code: string) => ({ id: 'read', kind: 'read-code', input: { language: 'python', code, notes: [] } }) as PageDoc
const codes = (subject: string, topic: string, n: number, pages: PageDoc[], before: LessonDoc[] = []) => {
  const plan = planned(subject, topic)
  return lessonProblems(plan, { lessons: before }, { id: plan.lessons[n]!.id, name: 'x', pages }).map(({ at, code }) => `${at} ${code}`)
}

it('refuses a question about input() before any page shows it working', () => {
  const asks = program('guess = input("Guess: ")\nprint(guess)')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), asks])).toContain('pages[1] input-unseen')
  expect(codes('coding', 'Python', 1, [reading('guess = input("Guess: ")\nprint(guess)'), asks])).not.toContain('pages[1] input-unseen')
  const told = { ...asks, before: [{ text: '`input()` stops and waits until you type, and gives back what you typed.' }, ...asks.before!] } as PageDoc
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), told])).not.toContain('pages[1] input-unseen')
})

it('keeps a first lesson of code to print and one more thing', () => {
  const crowded = [program('print("Hi")'), program('name = input("Name? ")\nprint(int(name))')]
  expect(codes('coding', 'Python', 0, crowded)).toContain('pages first-lesson-crowded')
  expect(codes('coding', 'Python', 0, [program('print("Hi")'), program('name = "Sam"\nprint(name)')])).not.toContain('pages first-lesson-crowded')
  expect(codes('coding', 'Python', 1, crowded)).not.toContain('pages first-lesson-crowded')
  for (const code of ['name = input("Name? ")\nprint(name)', 'for n in range(3):\n    print("Hi")', 'temp = 5\nif temp < 10:\n    print("Coat")']) expect(codes('coding', 'Python', 0, [program(code)])).not.toContain('pages first-lesson-crowded')
})

it('asks a lesson about lines that meet for a graph', () => {
  const keypad = { id: 'k', kind: 'keypad', input: { prompt: 'Where do $y = x + 1$ and $y = 2x - 1$ cross? Give $x$.', sameAs: '2', form: 'number', whyRight: 'At $x = 2$ both give 3.' } } as PageDoc
  const named = text('Both lines give 3 at $x = 2$, so they meet there. That place is the **point of intersection**.')
  expect(codes('maths', 'Linear systems', 1, [keypad, named])).toContain('pages no-graph')
  const drawn = { ...keypad, before: [{ plot: { x: { min: 0, max: 5 }, y: { min: 0, max: 5 }, curves: [{ name: 'a', formula: 'x + 1' }, { name: 'b', formula: '2x - 1' }] } }] } as PageDoc
  expect(codes('maths', 'Linear systems', 1, [drawn, named])).not.toContain('pages no-graph')
  expect(codes('maths', 'Sets', 1, [text('The numbers in both sets are the **intersection** of A and B.')])).not.toContain('pages no-graph')
})

it('marks a page that points back instead of saying what they did', () => {
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), text('In that example, the quotes were left off the screen.')])).toContain('pages[1] points-back')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), text('That worked because Python read the line.')])).toContain('pages[1] points-back')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), text('You found the one value that works in both lines.')])).not.toContain('pages[1] points-back')
  expect(codes('maths', 'Linear equations', 1, [text('Take 3 from both sides. This works because both sides are the same number.')])).not.toContain('pages[0] points-back')
})

it('wants something to do soon, one telling page at a time, and one new thing of code a page', () => {
  const long = text(`${'The screen shows what the program says, one line after another. '.repeat(7)}`)
  expect(codes('coding', 'Python', 1, [long, program('print("Hi")')])).toContain('pages[1] late-to-do')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), text('It shows Hi.'), text('Then it stops.'), program('print("Bye")')])).toContain('pages[2] told-in-a-row')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('for n in range(3):\n    if n > 1:\n        print(n)')])).toContain('pages[1] two-new-in-code')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('for n in range(3):\n    print(n)'), program('for n in range(3):\n    if n > 1:\n        print(n)')])).not.toContain('pages[2] two-new-in-code')
  // One sentence on what the job gained may end a lesson.
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('print("Bye")'), text('Your app can now say hello and goodbye.')])).not.toContain('pages[2] ends-telling')
})

it('begins a course with a page about it that asks nothing, and counts the reading after it', () => {
  const about = text('Python is how people write the programs behind apps and games. By the end you will write a small program that asks your name and answers you. Each lesson shows you one thing, does it with you, and then hands it over.')
  const shown = text('`print("Hi")` shows Hi on the screen. The quotes mark where the text starts and stops, so they do not show.')
  expect(codes('coding', 'Python', 0, [about, shown, program('print("Hi")'), program('print("Bye")')]).filter(found => /course-page|late-to-do|told-in-a-row/.test(found))).toEqual([])
  expect(codes('coding', 'Python', 0, [program('print("Hi")'), shown, program('print("Bye")')])).toContain('pages[0] course-page')
  expect(codes('coding', 'Python', 0, [text('Python.'), shown, program('print("Hi")')])).toContain('pages[0] course-page')
})

const vertexSteps: PlannedStep[] = [
  { do: 'Show $y = (x - 2)^2 + 1$ and find its vertex, each step with its reason.', way: 'shown', teaches: 'the vertex from vertex form', uses: [], because: 'They see it done once before any of it is theirs.' },
  { do: 'The x of the vertex of $y = (x + 3)^2 + 2$ is theirs.', way: 'together', teaches: 'the vertex from vertex form', uses: ['The Vertex From Vertex Form'], because: 'One step of it, the one with the sign.' },
  { do: 'Drag the vertex of $y = (x - 4)^2 - 3$ into place.', way: 'alone', teaches: 'the vertex from vertex form', uses: [], because: 'All of it, once both steps were theirs.' },
]

it('asks for a running job and the steps of every lesson, once a plan sends them', () => {
  const lesson = (name: string, steps?: PlannedStep[]) => ({ name, can: 'do it', asks: 'Why does it work?', words: [], trap: 'a slip', ...(steps ? { steps } : {}) })
  const steps = vertexSteps
  const sent = (job: string | undefined, ...lessons: ReturnType<typeof lesson>[]) => ({ subject: 'coding', topic: 'Python', learner: 'never did it', level: 'beginner', name: 'Start Python', goal: 'Do it alone.', description: 'Work out a new case alone.', learn: ['One', 'Two'], ...(job ? { job } : {}), lessons }) as PlanInput
  const codesOf = (input: PlanInput) => { const done = checkPlan(input); return done.ok ? [] : done.problems.map(({ code }) => code) }
  expect(codesOf(sent('A playlist app that keeps songs.', lesson('Keeping Songs', steps), lesson('Counting Songs', steps)))).toEqual([])
  expect(codesOf(sent(undefined, lesson('Keeping Songs', steps), lesson('Counting Songs', steps)))).toEqual(['plan-no-job'])
  expect(codesOf(sent('A playlist app that keeps songs.', lesson('Keeping Songs', steps), lesson('Counting Songs')))).toEqual(['plan-no-steps'])
  const done = checkPlan(sent('A playlist app that keeps songs.', lesson('Keeping Songs', steps), lesson('Counting Songs', steps)))
  expect(done.ok && done.plan.job).toBe('A playlist app that keeps songs.')
})

it('refuses a plan whose step uses what no step before taught, or is done alone before it was shown and done together', () => {
  const sent = (...steps: PlannedStep[]) => ({ subject: 'maths', topic: 'Quadratics', learner: 'grade 10', level: 'high-school', name: 'Moving Parabolas', goal: 'Write the equation of y = x^2 moved 3 left and 4 down.', description: 'Graph and write any parabola.', learn: ['One', 'Two'], job: 'Every question of the quadratics unit test.', from: 'Grade 9: plotting points.', lessons: [{ name: 'Reading the Vertex', can: 'read a vertex', asks: 'Where is its lowest point?', words: [], trap: 'the sign', steps }] }) as PlanInput
  const found = (input: PlanInput) => { const done = checkPlan(input); return done.ok ? [] : done.problems.map(({ code, message }) => `${code}: ${message}`) }
  expect(found(sent(...vertexSteps))).toEqual([])
  // What the grade before taught is never assumed: "from" does not count as taught.
  expect(found(sent({ ...vertexSteps[0]!, uses: ['plotting a point'] }, ...vertexSteps.slice(1)))).toEqual(['plan-uses-untaught: Step 1 of "Reading the Vertex" uses "plotting a point", and no step before it teaches that.'])
  expect(found(sent(vertexSteps[0]!, vertexSteps[2]!))).toEqual(['plan-alone-unshown: Step 2 of "Reading the Vertex" has them do "the vertex from vertex form" alone, and no step before did it together.'])
  expect(found(sent(vertexSteps[2]!))[0]).toMatch(/no step before showed it or did it together/)
  expect(taughtBy(sent(...vertexSteps).lessons!)[0]![1]!.uses).toEqual([{ use: 'The Vertex From Vertex Form', by: { lesson: 0, step: 0 } }])
})

it('wants a school course to say what it starts from, and to end on a question with its numbers', () => {
  const lesson = (name: string) => ({ name, can: 'do it', asks: 'Why does it work?', words: [], trap: 'a slip', steps: vertexSteps })
  const codesOf = (more: Partial<PlanInput>) => { const done = checkPlan({ subject: 'maths', topic: 'Quadratics', learner: 'grade 10', level: 'high-school', name: 'Moving Parabolas', goal: 'Write the equation of y = x^2 moved 3 left and 4 down.', description: 'Graph and write any parabola.', learn: ['One', 'Two'], job: 'Every question of the quadratics unit test.', from: 'Grade 9: plotting points, slope and y = mx + b.', lessons: [lesson('Moving a Parabola'), lesson('Opening Downward')], ...more } as PlanInput); return done.ok ? [] : done.problems.map(({ code }) => code) }
  expect(codesOf({})).toEqual([])
  expect(codesOf({ from: undefined })).toEqual(['plan-no-from'])
  expect(codesOf({ goal: 'Understand how parabolas move around the grid.' })).toEqual(['plan-goal-vague'])
})

