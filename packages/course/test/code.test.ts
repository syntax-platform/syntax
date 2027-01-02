import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { checkCourse } from '../src/check.js'
import { findAll } from '../src/parts/core/code.js'
import { LessonEngine } from '../src/lesson.js'
import { courseLessonTypes, placeNotes, startingCode, type WriteCodeAnswer, type WriteCodeInput } from '../src/parts/index.js'
import { pythonInWords } from '../src/parts/code/python-words.js'
import { wholeCode, type CodeTask } from '../src/parts/code/run.js'
import { ASKING_PAGE, PROGRAM_PAGE } from '../src/plan.js'
import { runCode, workCourse, workPage } from '../src/work/index.js'

const lessonTypes = courseLessonTypes()
const example = lessonTypes.get('write-code')!.example as WriteCodeInput
const written = () => { const { worked, ...rest } = structuredClone(example); return rest }

describe('a program tried with other values', () => {
  const page = PROGRAM_PAGE as unknown as CodeTask

  it('passes the answer that decides, and not one that prints what is wanted', () => {
    expect(runCode(page, PROGRAM_PAGE.solution)).toMatchObject({ right: true, passed: 3, printed: ['Child'] })
    const printed = runCode(page, 'console.log("Child")')
    expect(printed).toMatchObject({ right: false, passed: 1 })
    expect(printed.note).toBe('When `age` is `30`, the program prints something else. Compare the two.')
    expect(runCode(page, PROGRAM_PAGE.solution.replace('<', '<=')).note).toContain('12 is not under 12')
  })

  it('changes the line above, never one of the learner\'s, and still finds the line that stopped', () => {
    const shadow = 'function other() {\n  let age = 1\n  return age\n}\nconsole.log(other() + age)'
    expect(runCode({ ...page, tests: [{ when: { age: 30 }, prints: '31' }] }, shadow).right).toBe(true)
    const stops = runCode({ ...page, tests: [{ when: { age: 30 }, prints: '' }] }, 'if (age > 20) {\n  nothing()\n}')
    expect(stops.tests[0]!.stopped!.line).toBe(3)
    const typed = { language: 'typescript', above: 'let name: string = "Ana" // the player', tests: [{ when: { name: 'Bo "B"' }, run: 'name.length', gives: 6 }] } as CodeTask
    expect(runCode(typed, 'console.log(name)').right).toBe(true)
  })

  it('needs a plain value above to change', () => {
    const says = (above: string | undefined) => lessonTypes.get('write-code')!.input.safeParse({ ...PROGRAM_PAGE, above, worked: { ran: '' } }).error?.issues.some(({ message }) => message.includes('gives `age` a plain value'))
    expect([says('let age = 8'), says('let age = 4 + 4'), says(undefined)]).toEqual([false, true, true])
    expect(workPage('write-code', PROGRAM_PAGE).ok).toBe(true)
  })
})

describe('notes inside code', () => {
  it('finds nothing for an empty quote, and ends', () => {
    expect(findAll('total = 0', '')).toEqual([])
  })

  const code = 'let total = 0\nfor (const n of list) {\n  total += n\n}\nreturn total'

  it('finds quoted code, a repeated quote by number, and lines', () => {
    const places = placeNotes(code, [
      { on: 'total += n', say: 'a' },
      { on: 'total', nth: 3, say: 'b' },
      { on: 2, through: 4, say: 'c' },
    ])
    expect(places.map(p => [code.slice(p.from, p.to), p.firstLine, p.lastLine])).toEqual([
      ['total += n', 3, 3], ['total', 5, 5], ['for (const n of list) {\n  total += n\n}', 2, 4],
    ])
  })

  it('finds a whole word before the same letters inside another', () => {
    const line = '// Write one line here\nreturn n'
    const [place] = placeNotes(line, [{ on: 'n', say: 'a' }])
    expect([place!.from, place!.firstLine]).toEqual([line.length - 1, 2])
  })

  it('forgives different spaces and line breaks in a quote', () => {
    const [place] = placeNotes(code, [{ on: 'for (const n of list) { total += n', say: 'a' }])
    expect([place!.firstLine, place!.lastLine]).toEqual([2, 3])
  })

  it('leaves out a note whose code the learner took away, and keeps the numbers of the others', () => {
    expect(placeNotes('return total', [{ on: 'let total', say: 'a' }, { on: 'return total', say: 'b' }]).map(p => p.index)).toEqual([1])
  })

  it('points at line 1 for an empty first line and never outside the code', () => {
    for (const on of [1, 2, 3]) {
      const [place] = placeNotes('\n  \nx', [{ on, say: 'a' }])
      expect(place!.from).toBeLessThanOrEqual(place!.to)
      expect(place!.firstLine).toBe(on)
    }
  })

  it('says how often a quote appears', () => {
    const course = { schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [
      { id: 'p', kind: 'text', before: [{ figure: { type: 'code', code, notes: [{ on: 'total', say: 'x' }] } }], input: { body: 'Read.' } },
    ] }] }
    expect(checkCourse(course, lessonTypes).problems).toHaveLength(1)
    const page = (on: string, nth?: number) => lessonTypes.get('read-code')!.input.safeParse({ language: 'python', code, notes: [{ on, nth, say: 'x' }] })
    expect(page('total').error!.issues[0]!.message).toContain('3 times')
    expect(page('total', 2).success).toBe(true)
    expect(page('total', 9).success).toBe(false)
  })
})

describe('running code', () => {
  const task: CodeTask = { language: 'javascript', tests: [{ run: 'f(2)', gives: 4 }] }
  const note = (code: string, patch: Partial<CodeTask> = {}) => runCode({ ...task, ...patch }, code).note

  it('passes right code however it is written', () => {
    for (const code of ['function f(n) { return n * 2 }', 'const f = n => n + n', 'const f = async n => n * 2']) expect(runCode(task, code).right).toBe(true)
    expect(runCode({ language: 'typescript', tests: task.tests }, 'type N = number\nfunction f(n: N): N {\n  return n * 2\n}').right).toBe(true)
  })

  it('compares values, not how they are held, and forgives the last digits of a decimal', () => {
    const gives = (run: string, value: unknown) => runCode({ language: 'javascript', tests: [{ run, gives: value }] }, '').right
    expect(gives('0.1 + 0.2', 0.3)).toBe(true)
    expect(gives('({ b: [1, 2], a: null })', { a: null, b: [1, 2] })).toBe(true)
    expect(gives('[1, 2]', { 0: 1, 1: 2 })).toBe(false)
    expect(gives('"4"', 4)).toBe(false)
    expect(gives('[1, 2, 3]', [1, 2])).toBe(false)
  })

  it('compares what is printed, without the spaces at the end of a line', () => {
    const prints = (code: string, text: string) => runCode({ language: 'javascript', tests: [{ prints: text }] }, code)
    expect(prints('console.log("a ")\nconsole.log(1, [2])', 'a\n1 [2]').right).toBe(true)
    expect(prints('console.log("A")', 'a').note).toBe('Almost. It shows `A`, and it should show `a`.')
    // The slip that was made comes before a hint that has to cover them all.
    const hinted = (code: string, hint: string, text = 'Go!\nHi, Ana!') => runCode({ language: 'javascript', tests: [{ prints: text, hint }] }, code).note
    expect(hinted('console.log("Go!")\nconsole.log("Hi Ana!")', 'Check the quotes and the signs.')).toBe('Almost. It shows `Hi Ana!`, and it should show `Hi, Ana!`.')
    expect(hinted('console.log("Go!")', 'Check the quotes and the signs.')).toBe('Check the quotes and the signs.')
    expect(hinted('console.log("go!")\nconsole.log("Hi, Ana!")', 'Revisa las comillas.')).toBe('Revisa las comillas.')
    for (const [got, wanted] of [['-5', '5'], ['3.5', '35']]) expect(hinted(`console.log("${got}")`, 'Work the number out again.', wanted)).toBe('Work the number out again.')
    expect(prints('', 'a').note).toContain('prints nothing yet')
  })

  it('gives each test the program fresh, and hears only what its own call prints', () => {
    const run = runCode({ language: 'javascript', tests: [{ run: 'add()', gives: 1 }, { run: 'add()', gives: 1, prints: 'now 1' }] },
      'let n = 0\nconsole.log("start")\nfunction add() { n += 1; console.log("now " + n); return n }')
    expect(run.right).toBe(true)
    expect(run.printed).toEqual(['start'])
  })

  it('names the line and says what to do in plain words', () => {
    expect(note('const f = n => {\n  return n * m\n}')).toMatch(/There is no `m` on line 2\./)
    expect(note('function f(n) {\n  return n * * 2\n}')).toMatch(/stops making sense on line 2/)
    expect(note('function f(n) {\n  return n * 2')).toMatch(/opened and never closed/)
    expect(note('function f(n) {\n  n * 2\n}')).toMatch(/gives nothing back\. A function answers with `return`/)
    expect(note('const f = n => String(n * 2)')).toMatch(/is text\. It should be a number/)
    expect(note('function f(n) {\n  return f(n)\n}')).toMatch(/keeps calling itself/)
  })

  it('stops a loop that never ends, and still runs the next program', () => {
    expect(note('function f(n) {\n  while (true) {}\n}')).toMatch(/Does the loop on line 2 ever end/)
    expect(runCode(task, 'const f = n => n * 2').right).toBe(true)
  })

  it('counts lines over the whole program when some of it is fixed', () => {
    const fixed = { above: 'const RATE = 2\n', below: 'console.log(f(1))' }
    expect(wholeCode(fixed, 'X')).toBe('const RATE = 2\n\nX\nconsole.log(f(1))')
    expect(note('const f = n => n * rate', fixed)).toMatch(/line 3/)
  })

  it('has no way out: no files, no network, no timers', () => {
    const names = ['process', 'require', 'fetch', 'setTimeout', 'XMLHttpRequest', 'document', 'self']
    expect(runCode({ language: 'javascript', tests: [{ run: `[${names.map(name => `typeof ${name}`).join(', ')}]`, gives: names.map(() => 'undefined') }] }, '').right).toBe(true)
  })
})

describe('the write-code page', () => {
  it('refuses a solution that fails its own tests, with the test and the value', () => {
    const result = workPage('write-code', { ...written(), solution: 'function double(n) {\n  return n + 2\n}' })
    expect(result.ok ? '' : result.fixes[0]).toContain('In tests[0], `double(4)` gives `6` (number) with the solution, and the test expects 8.')
  })

  it('refuses a page whose tests changed after the solution was run', () => {
    const input = lessonTypes.get('write-code')!.input
    expect(input.safeParse(example).success).toBe(true)
    expect(input.safeParse({ ...example, prompt: 'Other words.' }).success).toBe(true)
    expect(input.safeParse({ ...example, tests: [{ run: 'double(1)', gives: 3 }] }).error!.issues[0]!.message).toMatch(/has not been run/)
  })

  it('points another language at words beside the code', () => {
    const result = workPage('write-code', { ...written(), language: 'java' })
    expect(result.ok ? '' : result.fixes[0]).toContain('with the code beside the words')
  })

  it('is worked out with the rest of a course', () => {
    const course = { schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'write-code', input: written() }] }] }
    const worked = workCourse(course)
    expect(worked.problems).toEqual([])
    expect(checkCourse(worked.course, lessonTypes).ok).toBe(true)
  })

  const engine = () => new LessonEngine([{ id: 'p', kind: 'write-code', input: example }], lessonTypes)
  const answered = (code: string): WriteCodeAnswer => {
    const run = runCode(example, code)
    return { code, ran: { code, right: run.right, note: run.note } }
  }

  it('is judged only by a run of the code as it stands', () => {
    const player = engine()
    expect(player.read().canCheck).toBe(false)
    player.send({ type: 'answer', value: { code: example.solution } })
    expect(player.read().canCheck).toBe(true)
    expect(player.send({ type: 'check' }).phase).toBe('ask')
    player.send({ type: 'answer', value: { ...answered(example.solution), code: 'something else' } })
    expect(player.send({ type: 'check' }).phase).toBe('ask')
    player.send({ type: 'answer', value: answered(example.solution) })
    expect(player.send({ type: 'check' }).phase).toBe('right')
    const again = new LessonEngine([{ id: 'p', kind: 'write-code', input: example }], lessonTypes, { saved: player.save() })
    expect(again.read().phase).toBe('right')
  })

  it('never takes the work away: the answer is offered after two misses and shown only when asked', () => {
    const player = engine()
    const wrong = answered('function double(n) { return n }')
    for (let i = 0; i < 6; i++) {
      player.send({ type: 'answer', value: wrong })
      expect(player.send({ type: 'check' }).phase).toBe('hint')
    }
    expect(player.read()).toMatchObject({ misses: 2, canShowAnswer: true, answer: wrong })
    expect(player.read().tried).toHaveLength(1)
    expect(new LessonEngine([{ id: 'p', kind: 'write-code', input: example }], lessonTypes, { saved: player.save() }).read().phase).toBe('hint')
    const mended = new LessonEngine([{ id: 'p', kind: 'write-code', input: example }], lessonTypes, { saved: player.save() })
    mended.send({ type: 'answer', value: answered(example.solution) })
    expect(mended.send({ type: 'check' }), 'a run that does not pass costs nothing').toMatchObject({ phase: 'right', firstRight: ['p'], missedPages: [] })
    const shown = player.send({ type: 'show-answer' })
    expect(shown.phase).toBe('reveal')
    expect((shown.answer as WriteCodeAnswer).code).toBe(example.solution)
  })

  it('gives its hints in order', () => {
    expect(engine().read().help.map(({ step }) => step)).toEqual(example.hints)
    expect(engine().read().hint).toBe(example.hints![0])
    expect(startingCode(example)).toContain('console.log(double(4))')
  })

  it('is played from the command line, which runs the code before it checks', () => {
    const dir = mkdtempSync(join(tmpdir(), 'syntax-code-'))
    const file = join(dir, 'c.syntax')
    const cli = (args: string[], input = '') => spawnSync(process.execPath, [fileURLToPath(new URL('../dist/cli.js', import.meta.url)), ...args], { input, encoding: 'utf8' })
    writeFileSync(file, JSON.stringify({ schemaVersion: 1, kind: 'course', id: 'c', name: 'C', lessons: [{ id: 'l', name: 'L', pages: [{ id: 'p', kind: 'write-code', input: written() }] }] }))
    expect(cli(['check', file]).stdout).toContain('syntax-course work')
    expect(cli(['work', file]).stdout).toContain('Worked out 1 question')
    const lines = [{ action: 'write', code: 'function double(n) {\n  return n + 2\n}' }].map(line => JSON.stringify(line))
    const wrong = cli(['play', file], `${lines[0]}\ncheck\n`).stdout
    expect(wrong).toContain('Not yet.')
    expect(wrong).toContain('gives `6`')
    expect(wrong).not.toContain('n * 2')
    expect(cli(['play', file], `${JSON.stringify({ code: example.solution })}\ncheck\n`).stdout).toContain('> 8')
  })
})

describe('Python', () => {
  const python = (code: string, tests: CodeTask['tests'], above?: string) => runCode({ language: 'python', above, tests }, code)

  it('runs with what the player types, and shows the talk without judging the question', () => {
    const page = ASKING_PAGE as unknown as CodeTask
    expect(runCode(page, ASKING_PAGE.solution)).toMatchObject({ right: true, passed: 3, printed: ['Capital of France? Paris', 'Yes!'] })
    const printed = runCode(page, 'print("Yes!")')
    expect(printed).toMatchObject({ right: false, passed: 1 })
    expect(printed.note).toContain('When `Rome` is typed, the program prints something else.')
    expect(workPage('write-code', ASKING_PAGE).ok).toBe(true)
  })

  it('takes other values and calls functions, with values written as Python writes them', () => {
    expect(python('print(f"{name} is {age}")', [{ prints: 'Ana is 8' }, { when: { age: 30, name: 'Bo' }, prints: 'Bo is 30' }], 'name = "Ana"  # the player\nage = 8').right).toBe(true)
    const double = python('def double(n):\n    return n * 2', [{ run: 'double(0.1)', gives: 0.2 }, { run: 'double([1])', gives: [1, 1] }, { run: 'double("a")', gives: 'aa' }, { run: 'double(1) == 2', gives: true }])
    expect([double.right, double.tests.map(test => test.got)]).toEqual([true, ['0.2', '[1, 1]', "'aa'", 'True']])
    expect(python('def double(n):\n    print(n * 2)', [{ run: 'double(4)', gives: 8 }]).note).toBe('`double(4)` gives nothing back. A function answers with `return`.')
    expect(python('def yes():\n    return 1', [{ run: 'yes()', gives: true }]).note).toBe('`yes()` gives `1`, and it should give `True`.')
  })

  it('takes what input() shows before it waits as part of the output or not, whichever way the test is written', () => {
    const guess = 'guess = int(input("Guess: "))\nif guess < 7:\n    print("Too low")'
    expect(python(guess, [{ types: ['4'], prints: 'Too low' }]).right).toBe(true)
    expect(python(guess, [{ types: ['4'], prints: 'Guess: Too low' }]).right).toBe(true)
    expect(python(guess, [{ types: ['4'], prints: 'Too high' }]).right).toBe(false)
  })

  it('gives a test the numbers it says chance gives, however random was brought in', () => {
    const game = 'import random\nsecret = random.randint(1, 10)\nguess = 0\nwhile guess != secret:\n    guess = int(input("Guess: "))\n    if guess < secret:\n        print("Too low")\nprint("Got it")'
    expect(python(game, [{ random: [7], types: ['5', '7'], prints: 'Too low\nGot it' }, { random: [3], types: ['3'], prints: 'Got it' }]).right).toBe(true)
    expect(python(game, [{ random: [4], types: ['3', '4'], prints: 'Too high\nGot it' }]).right).toBe(false)
    expect(python('from random import choice\nprint(choice(["a", "b"]))', [{ random: ['b'], prints: 'b' }]).right).toBe(true)
  })

  it('takes any program of their own that asks and answers', () => {
    const own = (code: string) => python(code, [{ types: ['7', '7'] }]).note
    expect(own('a = input("Best pet? ")\nb = int(input("How many? "))\nif b > 5:\n    print("Wow")\nelse:\n    print("Nice")')).toBe('')
    expect(own('print("Hi")')).toBe('It asks nothing yet. A question is asked with `input()`.')
    expect(own('input("One? ")\nprint("Hi")')).toBe('It asks 1 question, and it should ask 2.')
    expect(own('input("One? ")\ninput("Two? ")')).toBe('It asks, and then says nothing back. Print a reply.')
    expect(own('input("1")\ninput("2")\ninput("3")')).toContain('nobody left to answer')
  })

  it('keeps a dictionary in order, and one test out of the next', () => {
    expect(python('ages = {"Cy": 1, "Ana": 2, "Bo": 3}\nages["Di"] = 4\nprint(list(ages))', [{ prints: "['Cy', 'Ana', 'Bo', 'Di']" }]).right).toBe(true)
    expect(python('seen = []\ndef add():\n    seen.append(1)\n    return len(seen)', [{ run: 'add()', gives: 1 }, { run: 'add()', gives: 1 }]).right).toBe(true)
  })

  it.each([
    ['print(Hello)', 'If it is text, put quotes round it'], ['Print("hi")', '`Print` on line 1 should be `print`'], ['prnt("hi")', 'Did you mean `print`?'],
    ['print("hi"', 'The `(` on line 1 is opened and never closed'], ['print("hi)', 'The text on line 1 is opened with a quote'], ["print('It's')", 'inside the text on line 1 ends it too early'],
    ['if 3 > 2\n    print("yes")', 'Line 1 needs a colon'], ['if 3 > 2:\nprint("yes")', 'Line 2 belongs to line 1'], ['x = 3\nif x = 3:\n    print(x)', 'write `==`'],
    ['x = 5\n  print(x)', 'Line 2 has spaces in front'], ['if True:\n    x = 1\n  y = 2', 'The spaces in front of line 3'], ['print("a" + 5)', 'is given text and a number'],
    ['int("seven")', "is given `'seven'`"], ['print("a" 5)', 'Something is missing between two parts of line 1'], ['x = 1\nx++', 'Write `+= 1`'], ['input()', 'nobody left to answer'],
    ['print(pet)\npet = "Cat"', '`pet` is used on line 1, but it only gets its value on line 2.'],
    ['while True:\n    pass', 'Does the loop on line 1 ever end?'], ['def go(n):\n    return go(n)\ngo(1)', 'keeps calling itself on line 2'],
  ])('says what is wrong with %j', (code, says) => {
    expect(python(code, [{ prints: 'x' }]).note).toContain(says)
  })

  it('never sends anybody to the line before the first', () => {
    expect(python('5 5', [{ prints: 'x' }]).note).toBe('Python cannot read line 1. Look there for a missing bracket, quote or colon.')
    expect(python('x = 1\n5 5', [{ prints: 'x' }]).note).toContain('on the line before')
  })

  it('answers when Python names a line past the last one written', () => {
    expect(pythonInWords({ name: 'SyntaxError', message: 'invalid syntax', line: 5 }, 'x = 5\n')).toContain('line 1')
    expect(pythonInWords({ name: 'SyntaxError', message: 'invalid syntax', line: 9 }, '')).toContain('line 1')
  })

  it('is in the server that is deployed and in the package, not only here', () => {
    expect(readFileSync(new URL('../../../Dockerfile', import.meta.url), 'utf8')).toContain('/app/packages/course/python/python.wasm ./packages/course/python/python.wasm')
    expect((JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { files: string[] }).files).toContain('python/python.wasm')
  })

  it('reaches nothing, and is stopped whatever it does', () => {
    const module = new WebAssembly.Module(readFileSync(new URL('../python/python.wasm', import.meta.url)))
    expect(WebAssembly.Module.imports(module).map(({ module: from, name }) => `${from}.${name}`).sort()).toEqual(['lesson.ask', 'lesson.late', 'lesson.say', 'lesson.seed'])
    for (const way of ['js', 'jsffi', 'os', 'sys', 'io']) expect(python(`import ${way}`, [{ prints: '' }]).stopped?.name).toBe('ImportError')
    for (const code of ['while True:\n  try:\n    while True: pass\n  except BaseException: pass', 'print(9**9**9)', 'print(pow(3, 10**1000, 10**1000 + 1))', 'print(("a"*10**6).count("a"*(5*10**5)+"b"))', 'print(f"{1:1000000000}")', 'print(sum(range(10**9)))']) {
      const began = Date.now()
      expect(python(code, [{ prints: '' }]).stopped).not.toBeNull()
      // On a busy computer the clock's own limit ends it, and a new thread is slow to start.
      expect(Date.now() - began).toBeLessThan(15_000)
    }
  })
})

it('shows the first difference when a countdown stops early, runs past zero or skips a value', () => {
  const task: CodeTask = {
    language: 'python', above: 'start = 3',
    tests: [{ prints: '3\n2\n1\n0' }, { when: { start: 1 }, prints: '1\n0' }],
  }
  const attempt = (condition: string, step = 1) => runCode(task, `n = start\nwhile ${condition}:\n    print(n)\n    n -= ${step}`)
  expect(attempt('n > 0').note).toBe('The program stops after `1`. The next line should be `0`.')
  expect(attempt('n >= -1').note).toContain('extra line at 5: `-1`')
  expect(attempt('n >= 0', 2).note).toContain('prints `1` on line 2. That line should be `2`.')
  expect(attempt('n >= 0')).toMatchObject({ right: true, passed: 2 })
  expect(runCode(task, 'print(3)\nprint(2)\nprint(1)\nprint(0)')).toMatchObject({ right: false, passed: 1 })
})
