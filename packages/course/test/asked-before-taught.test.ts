// The light warning for a question about something not yet explained: true flags, things it must not flag, and how
// the level and the subject change what counts.
import { describe, expect, it } from 'vitest'
import type { LessonDoc, PageDoc } from '../src/doc.js'
import { askedBeforeTaught } from '../src/teaching/warnings.js'
import { registerSubject, subjectTeaching } from '../src/teaching/index.js'

const page = (id: string, kind: string, input: object, before?: PageDoc['before']): PageDoc => ({ id, kind, input, ...(before ? { before } : {}) })
const lesson = (id: string, ...pages: PageDoc[]): LessonDoc => ({ id, name: id, pages })
const java = { way: 'code', topic: 'Java basics', level: 'beginner' as const, knows: [], taught: [] }
const flagged = (problems: { at: string; message: string }[]) => problems.map(({ at, message }) => `${at} ${/`([^`]+)`/.exec(message)?.[1]}`)

const readsPrint = page('r', 'read-code', { language: 'java', code: 'System.out.println("Hello");', notes: [{ on: 'println', say: 'println prints the text in the quotes.' }] })
const asksPrint = page('q1', 'choose-one', { prompt: 'What does `System.out.println("Tickets");` print?', choices: [{ id: 'a', label: 'Tickets' }, { id: 'b', label: '"Tickets"' }], answer: 'a', why: 'The quotes are not printed.' })
const asksInt = page('q2', 'choose-one', { prompt: 'What does `int total = 5;` keep?', choices: [{ id: 'a', label: '5' }, { id: 'b', label: 'total' }], answer: 'a', why: 'int keeps a whole number.' })

describe('a question about code nobody explained yet', () => {
  it('is flagged in a beginner course, on the page that asks', () => {
    expect(flagged(askedBeforeTaught(java, [], lesson('one', readsPrint, asksPrint, asksInt)))).toEqual(['pages[2] int'])
  })

  it('is a note that the lesson can be saved with, and says how to mend it or go on', () => {
    const [warning] = askedBeforeTaught(java, [], lesson('one', readsPrint, asksInt))
    expect(warning).toMatchObject({ code: 'asked-unseen', at: 'pages[1]' })
    expect(warning!.message).toBe('This page asks about `int`, which no page before it explains, and this course starts at beginner.')
    expect(warning!.fix).toMatch(/^If that is what you meant, carry on\. If not, explain it on a page before this one with edit_course/)
  })

  it('is not flagged once a page has explained it, in this lesson or an earlier one, or the record says it was taught', () => {
    const explains = page('t', 'text', { body: '`int` keeps a whole number: `int total = 5;` keeps 5.' })
    expect(askedBeforeTaught(java, [], lesson('one', readsPrint, explains, asksInt))).toEqual([])
    expect(askedBeforeTaught(java, [lesson('earlier', explains)], lesson('one', readsPrint, asksInt))).toEqual([])
    expect(askedBeforeTaught({ ...java, taught: ['int keeps a whole number'] }, [lesson('earlier', readsPrint)], lesson('one', asksInt))).toEqual([])
    // Words right above the question count as explaining it.
    const withWords = page('q', 'choose-one', { ...asksInt.input as object }, [{ text: '`int` means a whole number.' }])
    expect(askedBeforeTaught(java, [], lesson('one', readsPrint, withWords))).toEqual([])
  })

  it('never looks at words that only explain: a text page, a hint, the reason after the answer, the answer key', () => {
    const talks = page('t', 'text', { body: 'Later you will meet `for` loops and `while` loops.' })
    const hintOnly = page('q', 'choose-one', { prompt: 'What prints?', choices: [{ id: 'a', label: 'Hi' }, { id: 'b', label: 'Bye' }], answer: 'a', why: 'Unlike a `for` loop, this runs once.', hint: 'No `while` here.' })
    expect(askedBeforeTaught(java, [], lesson('one', talks, hintOnly))).toEqual([])
    // An English word in a choice is not code: only what is in backticks is.
    const english = page('q', 'choose-one', { prompt: 'When does it print?', choices: [{ id: 'a', label: 'Only if there are tickets, or else never' }, { id: 'b', label: 'Always' }], answer: 'a', why: 'x' })
    expect(askedBeforeTaught(java, [], lesson('one', readsPrint, english))).toEqual([])
  })

  it('leaves out the lines every Java program has, which the first lesson names for later', () => {
    const traces = page('k', 'keypad', { prompt: 'What does it print?', sameAs: '12' }, [{ figure: { type: 'code', language: 'java', code: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println(4 * 3);\n  }\n}' } }])
    expect(flagged(askedBeforeTaught(java, [], lesson('one', readsPrint, traces)))).toEqual([])
    const typed = page('w', 'write-code', { prompt: 'Make it print the total.', language: 'java', code: 'public class Main {\n  public static void main(String[] args) {\n  }\n}', solution: 'public class Main {\n  public static void main(String[] args) {\n    for (int i = 0; i < 3; i++) System.out.println(i);\n  }\n}', tests: [] })
    expect(flagged(askedBeforeTaught(java, [], lesson('one', readsPrint, typed)))).toEqual(['pages[1] int'])
    expect(askedBeforeTaught(java, [], lesson('one', readsPrint, typed))[0]!.message).toMatch(/`int`, `\+\+`, `<`|`int`, `\+\+`|`int`/)
  })

  it('in a course whose lessons stand alone, counts only the pages before it in the same lesson', () => {
    const explains = page('t', 'text', { body: '`int` keeps a whole number: `int total = 5;` keeps 5.' })
    const alone = { ...java, order: 'standalone' as const }
    // An earlier lesson explained int, but a learner may open this lesson first.
    expect(flagged(askedBeforeTaught(alone, [lesson('earlier', readsPrint, explains)], lesson('one', readsPrint, asksInt)))).toEqual(['pages[1] int'])
    expect(askedBeforeTaught(alone, [lesson('earlier', explains)], lesson('one', readsPrint, asksInt))[0]!.message)
      .toBe('This page asks about `int`, which no page before it in this lesson explains, and every lesson of this course stands alone.')
    // The record of earlier lessons does not count either; what the learner knows coming in still does.
    expect(flagged(askedBeforeTaught({ ...alone, taught: ['int keeps a whole number'] }, [], lesson('one', readsPrint, asksInt)))).toEqual(['pages[1] int'])
    expect(askedBeforeTaught({ ...alone, knows: ['`int` whole numbers'] }, [], lesson('one', readsPrint, asksInt))).toEqual([])
    // The same lesson explaining it first is enough.
    expect(askedBeforeTaught(alone, [], lesson('one', readsPrint, explains, asksInt))).toEqual([])
    // A course written in order, open or not, still counts every earlier lesson.
    for (const order of ['in-order', 'open'] as const) expect(askedBeforeTaught({ ...java, order }, [lesson('earlier', explains)], lesson('one', readsPrint, asksInt))).toEqual([])
  })

  it('is warned of once in a course, not on every page after', () => {
    expect(flagged(askedBeforeTaught(java, [], lesson('one', readsPrint, asksInt, { ...asksInt, id: 'again' })))).toEqual(['pages[1] int'])
  })

  it('takes the level into account: an intermediate course may assume the basics, and not what comes later', () => {
    const intermediate = { ...java, level: 'intermediate' as const }
    expect(askedBeforeTaught(intermediate, [], lesson('one', asksInt))).toEqual([])
    const asksReturn = page('q', 'choose-one', { prompt: 'What does `return total;` do?', choices: [{ id: 'a', label: 'Hands back total' }, { id: 'b', label: 'Prints it' }], answer: 'a', why: 'x' })
    expect(flagged(askedBeforeTaught(intermediate, [], lesson('one', asksReturn)))).toEqual(['pages[0] return'])
    expect(askedBeforeTaught({ ...java, level: 'professional' }, [], lesson('one', asksReturn))).toEqual([])
  })

  it('knows each language by its own first steps: Python has its own', () => {
    const python = { ...java, topic: 'Python for beginners' }
    const asks = page('q', 'choose-one', { prompt: 'What does `print(len("cat"))` show?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: 'cat' }], answer: 'a', why: 'x' })
    expect(flagged(askedBeforeTaught(python, [], lesson('one', asks)))).toEqual(['pages[0] print'])
    expect(askedBeforeTaught(python, [], lesson('one', asks))[0]!.message).toMatch(/`print`, `len`/)
    // A language Syntax has no first steps for is not checked, rather than checked badly.
    expect(askedBeforeTaught({ ...java, topic: 'Rust' }, [], lesson('one', asks))).toEqual([])
  })
})

describe('the same rule in maths and science', () => {
  const maths = { way: 'maths', topic: 'Right triangles', level: 'middle-school' as const, knows: [], taught: [] }
  const asksSine = page('k', 'keypad', { prompt: 'Find $x$ when $x = 10\\sin(30°)$.', sameAs: '5' })

  it('flags maths notation by level: sine in middle school, not at university', () => {
    expect(flagged(askedBeforeTaught(maths, [], lesson('one', asksSine)))).toEqual(['pages[0] sine, cosine and tangent'])
    expect(askedBeforeTaught({ ...maths, level: 'university' }, [], lesson('one', asksSine))).toEqual([])
    const roots = page('k', 'keypad', { prompt: 'What is $\\sqrt{49}$?', sameAs: '7' })
    expect(flagged(askedBeforeTaught(maths, [], lesson('one', roots)))).toEqual(['pages[0] square roots'])
    expect(askedBeforeTaught({ ...maths, level: 'high-school' }, [], lesson('one', roots))).toEqual([])
  })

  it('never flags the hidden answer, or maths that a page explained', () => {
    const hidden = page('k', 'keypad', { prompt: 'A side is 10 and the angle is 30°. How long is the short side?', sameAs: '10 \\sin(30°)' })
    expect(askedBeforeTaught(maths, [], lesson('one', hidden))).toEqual([])
    const told = page('t', 'text', { body: 'The sine of an angle, $\\sin$, is the opposite side over the longest side.' })
    expect(askedBeforeTaught(maths, [], lesson('one', told, asksSine))).toEqual([])
  })

  it('checks nothing in science yet, where it has no notation of its own', () => {
    const optics = page('q', 'choose-one', { prompt: 'The ray meets the mirror at `25°` to the surface. What is the angle to the normal?', choices: [{ id: 'a', label: '65°' }, { id: 'b', label: '25°' }], answer: 'a', why: 'x' })
    expect(askedBeforeTaught({ ...maths, way: 'science', topic: 'SNC2D optics' }, [], lesson('one', optics))).toEqual([])
  })
})

describe('a new subject', () => {
  it('plugs in with a definition of its own, and the warning uses it with no change elsewhere', () => {
    expect(subjectTeaching('chemistry')).toBeUndefined()
    registerSubject({
      key: 'chemistry',
      pages: [['keypad', 'work out a mass'], ['choose-one', 'predict a product']],
      notation: () => ({ marked: /`([^`]+)`/g, fields: new Set(), terms: [{ name: 'moles', find: /\bmol\b/, tier: 'basic' }, { name: 'equilibrium arrows', find: /⇌/, tier: 'later' }] }),
      assumes: level => (level === 'university' ? ['basic'] : []),
    })
    const asks = page('q', 'choose-one', { prompt: 'How many `mol` of water is `18 g`, and what does `⇌` mean?', choices: [{ id: 'a', label: '1' }, { id: 'b', label: '18' }], answer: 'a', why: 'x' })
    const course = { way: 'chemistry', topic: 'Moles', level: 'high-school' as const, knows: [], taught: [] }
    expect(flagged(askedBeforeTaught(course, [], lesson('one', asks)))).toEqual(['pages[0] moles'])
    expect(askedBeforeTaught({ ...course, level: 'university' }, [], lesson('one', asks))[0]!.message).toMatch(/`equilibrium arrows`/)
    expect(subjectTeaching('chemistry')!.pages[0]![0]).toBe('keypad')
  })

  it('has every subject Syntax teaches registered, each with the pages it is learned by', () => {
    for (const key of ['code', 'maths', 'science', 'language', 'history', 'writing', 'other', 'puzzles']) expect(subjectTeaching(key)?.pages.length, key).toBeGreaterThan(0)
  })
})

describe('what counts as explained', () => {
  const java = { way: 'code', topic: 'Java basics', level: 'beginner' as const, knows: [], taught: [] }
  const asksFor = page('q', 'choose-one', { prompt: 'How many times does `for (int i = 0; i < 3; i++)` run?', choices: [{ id: 'a', label: '3' }, { id: 'b', label: '4' }], answer: 'a', why: 'x' })
  const explainsInt = page('t', 'text', { body: '`int i = 0` keeps a whole number, and `i++` adds one to it.' })
  it('needs code in use for a keyword that is also an everyday word: "for" in a sentence does not explain a for loop', () => {
    const english = page('t', 'text', { body: 'Programs are written for people as much as for computers.' })
    expect(flagged(askedBeforeTaught(java, [], lesson('one', explainsInt, english, asksFor)))).toEqual(['pages[2] for'])
    const shown = page('r', 'read-code', { language: 'java', code: 'for (int i = 0; i < 2; i++) {\n  System.out.println(i);\n}', notes: [{ on: 'for', say: 'The block runs once for each value of i.' }] })
    expect(askedBeforeTaught(java, [], lesson('one', explainsInt, shown, asksFor))).toEqual([])
  })
  it('takes the plain words that name maths notation as explaining it', () => {
    const maths = { way: 'maths', topic: 'Right triangles', level: 'middle-school' as const, knows: [], taught: [] }
    const told = page('t', 'text', { body: 'The sine of an angle is the opposite side over the longest side.' })
    const asks = page('k', 'keypad', { prompt: 'Find $10\\sin(30°)$.', sameAs: '5' })
    expect(askedBeforeTaught(maths, [], lesson('one', told, asks))).toEqual([])
  })
})
