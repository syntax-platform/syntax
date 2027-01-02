import { expect, it } from 'vitest'
import type { LessonDoc, PageDoc } from '../src/doc.js'
import { checkPlan, lessonProblems, mendPages, taughtBy, withPractice, withProgramAbove, type PlannedStep, type PlanInput } from '../src/plan.js'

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

it('asks a lesson about lines that meet for a graph', () => {
  const keypad = { id: 'k', kind: 'keypad', input: { prompt: 'Where do $y = x + 1$ and $y = 2x - 1$ cross? Give $x$.', sameAs: '2', form: 'number', whyRight: 'At $x = 2$ both give 3.' } } as PageDoc
  const named = text('Both lines give 3 at $x = 2$, so they meet there. That place is the **point of intersection**.')
  expect(codes('maths', 'Linear systems', 1, [keypad, named])).toContain('pages no-graph')
  const drawn = { ...keypad, before: [{ plot: { x: { min: 0, max: 5 }, y: { min: 0, max: 5 }, curves: [{ name: 'a', formula: 'x + 1' }, { name: 'b', formula: '2x - 1' }] } }] } as PageDoc
  expect(codes('maths', 'Linear systems', 1, [drawn, named])).not.toContain('pages no-graph')
  expect(codes('maths', 'Sets', 1, [text('The numbers in both sets are the **intersection** of A and B.')])).not.toContain('pages no-graph')
})

it('wants one new thing of code a page, and lets a lesson end on what the job gained', () => {
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('for n in range(3):\n    if n > 1:\n        print(n)')])).toContain('pages[1] two-new-in-code')
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('for n in range(3):\n    print(n)'), program('for n in range(3):\n    if n > 1:\n        print(n)')])).not.toContain('pages[2] two-new-in-code')
  // One sentence on what the job gained may end a lesson.
  expect(codes('coding', 'Python', 1, [program('print("Hi")'), program('print("Bye")'), text('Your app can now say hello and goodbye.')])).not.toContain('pages[2] ends-telling')
})

it('begins a course with its introduction', () => {
  const intro = { id: 'intro', kind: 'introduction', before: [{ figure: { type: 'code', language: 'python', code: 'print("Hi")' } }], input: { title: 'What Is Python?', case: 'The music app on your phone keeps hundreds of songs and plays the next one when a song ends.', what: 'An app like that is a program: lines the computer follows from the top, one at a time.', course: 'By the end, you will write a small playlist app of your own.' } } as PageDoc
  const shown = text('`print("Hi")` shows Hi on the screen. The quotes mark where the text starts and stops, so they do not show.')
  expect(codes('coding', 'Python', 0, [intro, shown, program('print("Hi")'), program('print("Bye")')])).not.toContain('pages[0] course-page')
  expect(codes('coding', 'Python', 0, [shown, program('print("Hi")'), program('print("Bye")')])).toContain('pages[0] course-page')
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

it('refuses a plan whose step uses what no step before taught, and leaves how each step is done to the pages', () => {
  const sent = (...steps: PlannedStep[]) => ({ subject: 'maths', topic: 'Quadratics', learner: 'grade 10', level: 'high-school', name: 'Moving Parabolas', goal: 'Write the equation of y = x^2 moved 3 left and 4 down.', description: 'Graph and write any parabola.', learn: ['One', 'Two'], job: 'Every question of the quadratics unit test.', from: 'Grade 9: plotting points.', lessons: [{ name: 'Reading the Vertex', can: 'read a vertex', asks: 'Where is its lowest point?', words: [], trap: 'the sign', steps }] }) as PlanInput
  const found = (input: PlanInput) => { const done = checkPlan(input); return done.ok ? [] : done.problems.map(({ code, message }) => `${code}: ${message}`) }
  expect(found(sent(...vertexSteps))).toEqual([])
  // What the grade before taught is never assumed: "from" does not count as taught.
  expect(found(sent({ ...vertexSteps[0]!, uses: ['plotting a point'] }, ...vertexSteps.slice(1)))).toEqual(['plan-uses-untaught: Step 1 of "Reading the Vertex" uses "plotting a point", and no step before it teaches that.'])
  // A label in the plan proves nothing. The pages are held to "shown, together, alone" instead.
  expect(found(sent(vertexSteps[0]!, vertexSteps[2]!))).toEqual([])
  expect(taughtBy(sent(...vertexSteps).lessons!)[0]![1]!.uses).toEqual([{ use: 'The Vertex From Vertex Form', by: { lesson: 0, step: 0 } }])
})

it('wants a school course to say what it starts from, and to end on a question with its numbers', () => {
  const lesson = (name: string) => ({ name, can: 'do it', asks: 'Why does it work?', words: [], trap: 'a slip', steps: vertexSteps })
  const codesOf = (more: Partial<PlanInput>) => { const done = checkPlan({ subject: 'maths', topic: 'Quadratics', learner: 'grade 10', level: 'high-school', name: 'Moving Parabolas', goal: 'Write the equation of y = x^2 moved 3 left and 4 down.', description: 'Graph and write any parabola.', learn: ['One', 'Two'], job: 'Every question of the quadratics unit test.', from: 'Grade 9: plotting points, slope and y = mx + b.', lessons: [lesson('Moving a Parabola'), lesson('Opening Downward')], ...more } as PlanInput); return done.ok ? [] : done.problems.map(({ code }) => code) }
  expect(codesOf({})).toEqual([])
  expect(codesOf({ from: undefined })).toEqual(['plan-no-from'])
  expect(codesOf({ goal: 'Understand how parabolas move around the grid.' })).toEqual(['plan-goal-vague'])
})


it('shows a thing in code before a question asks it, and has it done together before it is written alone', () => {
  const intro = { id: 'i', kind: 'introduction', before: [{ figure: { type: 'code', language: 'python', code: 'import random\nsecret = random.randint(1, 10)\nguess = int(input())' } }], input: { title: 'What Is Python?', case: 'A game.', what: 'A program.', course: 'A course.' } } as PageDoc
  const write = (solution: string, code = '') => ({ id: 'w', kind: 'write-code', input: { prompt: 'Write it.', language: 'python', code, solution, tests: [{ prints: '' }] } }) as PageDoc
  const loop = 'n = 3\nwhile n > 0:\n    n = n - 1'
  const shown = text(`\`while\` asks its question again after every round, and runs the lines under it while the answer is yes. Here \`n\` goes 3, 2, 1 and 0, and then it stops.\n\n\`\`\`python\n${loop}\n\`\`\``)
  const gap = { id: 'g', kind: 'run-code', input: { prompt: 'Finish it.', language: 'python', code: 'n = 3\n___ n > 0:\n    n = n - 1', holes: [{ answer: 'while' }] } } as PageDoc
  // The introduction's picture teaches nothing: each thing after it still comes one at a time.
  expect(codes('coding', 'Python', 0, [intro, text('```python\nimport random\nguess = int(input())\n```\nIt reads a number.')])).toContain('pages[1] two-new-in-code')
  // Shown, then written whole at once: nothing stood between seeing and doing. Two or three lines they read whole are
  // only read again, and a page between would be nearly the same page twice.
  const longer = 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'
  expect(codes('coding', 'Python', 1, [shown, write(longer)])).toContain('pages[1] alone-too-soon')
  expect(codes('coding', 'Python', 1, [shown, write(loop)]).filter(one => /alone/.test(one))).toEqual([])
  expect(codes('coding', 'Python', 1, [shown, gap, write(loop)]).filter(one => /alone|shown|two-new/.test(one))).toEqual([])
  // All but one line already there is doing it together.
  expect(codes('coding', 'Python', 1, [shown, write(loop, 'n = 3\n\n    n = n - 1')]).filter(one => /alone|shown|two-new/.test(one))).toEqual([])
  // A question on a thing no page showed.
  expect(codes('coding', 'Python', 1, [gap])).toContain('pages[0] asked-before-shown')
  // Each part was seen, and never the one inside the other.
  const check = text('`if` runs the line under it only when its question is yes.\n\n```python\nn = 5\nif n > 3:\n    print("big")\n```')
  const both = write('n = 3\nwhile n > 0:\n    if n == 2:\n        print("two")\n    n = n - 1')
  expect(codes('coding', 'Python', 1, [shown, gap, check, both])).toContain('pages[3] asked-before-shown')
  const together = text('A check can sit inside a loop, and then it asks its question every round.\n\n```python\nfor n in range(4):\n    if n > 1:\n        print(n)\n```')
  expect(codes('coding', 'Python', 1, [shown, gap, check, together, both]).filter(one => /shown|two-new/.test(one))).toEqual([])
})

it('says why lines are pushed in where they first come, outside a hint', () => {
  const block = (words: string) => text(`${words}\n\n\`\`\`python\nn = 5\nif n > 3:\n    print("big")\n\`\`\``)
  expect(codes('coding', 'Python', 1, [block('`if` runs the `print` only when its question is yes.')])).toContain('pages[0] indent-unsaid')
  expect(codes('coding', 'Python', 1, [block('`if` runs the lines pushed in under it only when its question is yes.')])).not.toContain('pages[0] indent-unsaid')
  expect(codes('coding', 'Python', 1, [block('The line under the colon is indented four spaces: it belongs to the `if`.')])).not.toContain('pages[0] indent-unsaid')
})

it('makes the page where they write one part with the rest of the program there, from the program it is missing for', () => {
  const plan = planned('coding', 'Python')
  const shown = text('`while` asks its question again after every round, and runs the lines pushed in under it while the answer is yes.\n\n```python\nn = 3\nwhile n > 0:\n    n = n - 1\n```')
  const check = text('`if` runs the lines pushed in under it only when its question is yes.\n\n```python\nn = 5\nif n > 3:\n    print("big")\n```')
  const game = 'secret = 9\nguess = 0\nwhile guess != secret:\n    guess = int(input("Guess: "))\n    if guess < secret:\n        print("Too low")\nprint("You got it!")'
  const alone = { id: 'w', kind: 'write-code', input: { prompt: 'Write the game.', language: 'python', code: '', solution: game, tests: [{ types: ['3', '9'], prints: 'Too low\nYou got it!' }], why: 'It asks until 9.' } } as PageDoc
  const lesson = { id: plan.lessons[1]!.id, name: 'x', pages: [shown, check, alone] }
  const made = withPractice(plan, { lessons: [] }, lesson)!
  // Neither `while` nor `if` was practised before, so each gets its own line to write, at most two.
  expect(made.pages.map(page => page.id)).toEqual([shown.id, check.id, 'w-practice-1', 'w-practice-2', 'w'])
  // With nothing to run the programs they read, it is the program of the page itself, and each says what its own line does.
  expect(made.pages[2]!.input).toMatchObject({ prompt: 'Write the missing line. It starts with `while`.', solution: game, tests: alone.input.tests, why: '`while guess != secret:` runs the lines pushed in under it again and again, as long as `guess != secret` is true.' })
  expect((made.pages[3]!.input as { why: string }).why).toBe('`if guess < secret:` runs the lines pushed in under it only when `guess < secret` is true.')
  expect((made.pages[3]!.input as { code: string }).code).toBe('secret = 9\nguess = 0\nwhile guess != secret:\n    guess = int(input("Guess: "))\n    # Write this line\n        print("Too low")\nprint("You got it!")')
  expect(made.notes[1]).toBe('Page 4: Syntax added this page, because no page had them write `if` with the rest of the program there. It is the program of the page after it, with `if guess < secret:` left for them to write. Say its question in your own words if you like, with "at".')
  expect(lessonProblems(plan, { lessons: [] }, { ...lesson, pages: made.pages }).map(({ code }) => code)).not.toContain('alone-too-soon')
  // Nothing to make where nothing is written alone too soon, or in a language with no comment to leave.
  expect(withPractice(plan, { lessons: [] }, { ...lesson, pages: [shown, check] })).toBeNull()
  expect(withPractice(plan, { lessons: [] }, { ...lesson, pages: [shown, check, { ...alone, input: { ...alone.input, language: 'html' } } as PageDoc] })).toBeNull()
})

it('puts a page with "new": true in before the one it names, and takes "new": false or null as a change to the page there', () => {
  const draft = { pages: [{ id: 'a', kind: 'text', input: { body: 'One.' } }, { id: 'b', kind: 'text', input: { body: 'Two.' } }], words: [] }
  const added = mendPages(draft, [{ at: 1, new: true, kind: 'text', input: { body: 'Between.' } }])
  expect('pages' in added && added.pages.map(page => (page as { input: { body: string } }).input.body)).toEqual(['One.', 'Between.', 'Two.'])
  for (const no of [false, null]) {
    const changed = mendPages(draft, [{ at: 1, new: no, kind: 'text', input: { body: 'Two, again.' } }])
    expect('pages' in changed && changed.pages).toEqual([draft.pages[0], { id: 'b', kind: 'text', input: { body: 'Two, again.' } }])
  }
})

it('practises on the program they read, so that the page where they write it alone is still theirs to work out', async () => {
  const { runCode } = await import('../src/work/code.js')
  const plan = planned('coding', 'Python')
  const read = 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'
  const shown = text(`\`while\` asks its question again after every round, and runs the lines pushed in under it while the answer is yes.\n\n\`\`\`python\n${read}\n\`\`\``)
  const alone = { id: 'w', kind: 'write-code', input: { prompt: 'Count down from 6 in twos.', language: 'python', code: '', solution: 'n = 6\nwhile n > 0:\n    print(n)\n    n = n - 2', tests: [{ prints: '6\n4\n2' }], why: 'It takes 2 each round.' } } as PageDoc
  const made = withPractice(plan, { lessons: [] }, { id: plan.lessons[1]!.id, name: 'x', pages: [shown, alone] }, (task, code) => runCode(task as Parameters<typeof runCode>[0], code))!
  expect(made.pages[1]!.input).toMatchObject({ code: 'n = 3\n# Write this line\n    print(n)\n    n = n - 1', solution: read, tests: [{ prints: '3\n2\n1' }] })
  expect(made.notes[0]).toContain('It is the program they read on page 1, with `while n > 0:` left for them to write.')
})

it('puts the program a question speaks of above it, when "the loop above" stands on a page with none', () => {
  const loop = 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1'
  const pages = [text('`print` shows a line.\n\n```python\nn = 3\nprint(n)\n```'), text(`\`while\` runs its lines again.\n\n\`\`\`python\n${loop}\n\`\`\``), { id: 'q', kind: 'choose-one', input: { prompt: 'How many lines does the loop above print?', answer: 'a', why: 'It runs three times.', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '4', hint: 'At 0 it stops.' }] } } as PageDoc]
  const { pages: out, notes } = withProgramAbove(pages)
  expect(out[2]!.before).toEqual([{ figure: { type: 'code', language: 'python', code: loop } }])
  expect(notes).toEqual(['Page 3: Syntax put the program of page 2 above its question, because it speaks of "the loop above".'])
  // One that holds its program is left as it is.
  expect(withProgramAbove([pages[1]!, { ...pages[2]!, before: [{ figure: { type: 'code', language: 'python', code: loop } }] } as PageDoc]).notes).toEqual([])
})

it('asks for the exact line a test wants printed, as "Welcome!" for "a welcome message"', () => {
  const write = (prompt: string) => ({ id: 'w', kind: 'write-code', input: { prompt, language: 'python', code: '', solution: 'print("Welcome!")\nprint(2 + 3)', tests: [{ prints: 'Welcome!\n5' }], why: 'It greets, then adds.' } }) as PageDoc
  expect(codes('coding', 'Python', 1, [write('Print a welcome message, then 2 + 3.')])).toContain('pages[0] not-asked-for')
  expect(codes('coding', 'Python', 1, [write('Print `Welcome!`, then 2 + 3.')]).filter(one => /not-asked-for/.test(one))).toEqual([])
})
