import { describe, expect, it } from 'vitest'
import { keypadEntry, roundedLine, type KeypadInput } from '../src/parts/keypad/declaration.js'
import { asTyped, cursorLast, entryLatex, readTyped } from '../src/parts/keypad/entry.js'
import { courseLessonTypes } from '../src/parts/index.js'
import { tidyPages } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const ask = (sameAs: string, more: object = {}) => ({ prompt: 'How long is it?', sameAs, form: 'rounded', ...more })
function made(input: object): KeypadInput {
  const page = workPage('keypad', input as Record<string, unknown>)
  if (!page.ok) throw new Error(JSON.stringify(page))
  return page.input as unknown as KeypadInput
}
const refused = (input: object) => { const page = workPage('keypad', input as Record<string, unknown>); return page.ok ? 'taken' : JSON.stringify(page) }
const type = (q: KeypadInput, text: string) => {
  const out = keypadEntry.act(q, keypadEntry.begin(q), { action: 'write', text })
  if (!out.ok) throw new Error(out.fix)
  return out.value
}
const reply = (q: KeypadInput, text: string) => { const v = keypadEntry.judge(q, type(q, text))!; return v.outcome === 'right' ? 'right' : v.note }

describe('a rounded answer', () => {
  const pole = made(ask('12 \\sin(35^\\circ)', { to: 1 }))

  it('takes the number, more of its places, and the calculation', () => {
    for (const text of ['6.9', '6.88', '6.883', '12*sin(35)', '12sin(35)', 'sin(35)*12', '12cos(55)']) expect(reply(pole, text), text).toBe('right')
  })

  it('names the usual slips', () => {
    expect(reply(pole, '7')).toMatch(/to 1 decimal place/)
    expect(reply(pole, '6.8')).toMatch(/next digit/)
    expect(reply(pole, '-5.1')).toMatch(/radians/)
    expect(reply(pole, '9.8')).toMatch(/\\cos/)
    expect(reply(pole, '12*tan(35)')).toMatch(/\\tan/)
    expect(reply(pole, '20.9')).toMatch(/dividing/)
    expect(reply(pole, '3')).toBe('That is less than the answer.')
    expect(reply(pole, '0/0')).toMatch(/no value/)
  })

  it('puts the author\'s own reply first', () => {
    const q = made(ask('12 \\sin(35^\\circ)', { mistakes: [{ entry: '12 \\cos(35)', say: 'That is the ground.' }, { entry: '7', say: 'One more place.' }] }))
    for (const text of ['9.8', '9.83', '12cos(35)']) expect(reply(q, text), text).toBe('That is the ground.')
    expect(reply(q, '7')).toBe('One more place.')
  })

  it('works angles, circles and roots out', () => {
    const ramp = made(ask('\\tan^{-1}(\\frac{1.5}{8})', { to: 0 }))
    expect(reply(ramp, '11')).toBe('right')
    expect(reply(ramp, 'atan(1.5/8)')).toBe('right')
    expect(reply(ramp, '1.5/8')).toMatch(/ratio/)
    expect(reply(ramp, '79.4')).toMatch(/wrong way round/)
    // Both the inverse cosine and the sides swapped round to 79.
    expect(reply(ramp, '79')).toBe('That is more than the answer.')
    const rug = made(ask('\\pi \\times 4^2'))
    expect(reply(rug, '50.3')).toBe('right')
    expect(reply(rug, 'pi*4^2')).toBe('right')
    const side = made(ask('\\sqrt{3^2 + 5^2}'))
    expect(reply(side, '5.8')).toBe('right')
    expect(reply(side, '34')).toMatch(/still squared/)
    expect(reply(made(ask('12 \\tan(45^\\circ)')), '12')).toBe('right')
  })

  it('says what a calculation comes to, and shows the answer both ways', () => {
    expect(roundedLine(pole, keypadEntry.begin(pole))).toBe('to 1 decimal place')
    expect(roundedLine(pole, type(pole, '12sin(35)'))).toBe('= 6.8829… ≈ 6.9')
    expect(roundedLine(pole, type(pole, '6.9'))).toBe('to 1 decimal place')
    expect(roundedLine({ ...pole, prompt: 'How tall is it, to the nearest tenth?' }, type(pole, '6.9'))).toBe('')
    expect(keypadEntry.answerInWords(pole)).toBe('$12\\sin(35{}^{\\circ}) \\approx 6.9$')
    expect(keypadEntry.judge(pole, keypadEntry.reveal(pole, keypadEntry.begin(pole)))!.outcome).toBe('right')
  })

  it('takes only the number on a pad for numbers', () => {
    const q = made(ask('12 \\sin(35^\\circ)', { pad: 'numbers' }))
    expect(reply(q, '6.9')).toBe('right')
    expect(keypadEntry.act(q, keypadEntry.begin(q), { action: 'write', text: '12*sin(35)' }).ok).toBe(false)
    expect(keypadEntry.answerInWords(q)).toBe('$6.9$')
  })

  it('refuses a question that cannot be judged, and says what to write', () => {
    expect(refused({ ...ask('12 \\sin(35)'), form: 'number' })).toMatch(/keypad-rounded/)
    expect(refused(ask('12 \\sin(x)'))).toMatch(/keypad-rounded/)
    expect(refused({ prompt: 'How many?', sameAs: '3 \\times 4', form: 'number', to: 1 })).toMatch(/keypad-rounded/)
    expect(refused(ask('\\sin^{-1}(3)'))).toMatch(/no value/)
    expect(refused(ask('12 \\sin(35)', { mistakes: [{ entry: '6.9', say: 'No.' }] }))).toMatch(/keypad-correct-mistake/)
  })

  it('is a page a lesson can hold, with its answer kept', () => {
    const lessonType = courseLessonTypes().get('keypad')!
    expect(lessonType.input.safeParse(pole).success).toBe(true)
    expect(lessonType.question!.answer.safeParse(type(pole, '12sin(35)')).success).toBe(true)
  })

  it('reads every way a sine is written, and gives it back', () => {
    for (const text of ['\\sin(35^\\circ)', '\\sin 35^\\circ', '\\sin{35°}', 'sin(35)', '\\sin\\left(35^{\\circ}\\right)']) expect(asTyped(readTyped(text)), text).toBe('sin(35)')
    for (const text of ['\\sin^{-1}(0.5)', '\\arcsin(0.5)', 'asin(0.5)', 'arcsin(0.5)', 'sin^-1(0.5)']) expect(asTyped(readTyped(text)), text).toBe('asin(0.5)')
    expect(entryLatex(cursorLast(readTyped('asin(0.5)')).entry)).toBe('\\sin^{-1}(0.5)')
  })

  it('puts the form right when only the calculation was written', () => {
    const [page] = tidyPages([{ id: 'a', kind: 'keypad', input: { prompt: 'How tall?', sameAs: '12 \\sin(35^\\circ)', form: 'number' } }]) as { input: { form: string } }[]
    expect(page!.input.form).toBe('rounded')
  })
})
