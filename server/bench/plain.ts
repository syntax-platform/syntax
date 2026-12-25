// A course as plain parts, the same for every maker. The marker reads this and nothing else, so where a course came
// from cannot be seen in its shape: no kinds, no ids, no names of a product, one way of writing quotes and dashes.
import { builtInKinds, type CourseDoc, type PageDoc } from '@syntax-platform/course'

export interface Option { text: string; right?: boolean; reply?: string }
export type Part =
  | { say: string }
  /** A figure, code or anything that is looked at or played with, in words. */
  | { show: string }
  | {
    ask: string
    /** What the learner's hands do. */
    does: string
    options?: Option[]
    right: string
    /** Replies to wrong answers that are not a list of options. */
    wrong?: { when: string; reply: string }[]
    /** The reply to every other wrong answer. */
    otherwise?: string
    /** Nobody could see what a wrong answer gets, so it is not held against the course. */
    unseen?: true
    why?: string
  }
export type Question = Extract<Part, { ask: string }>
export interface Plain { name: string; about?: string; lessons: { name: string; pages: Part[][] }[] }

const PRODUCTS = /\b(syntax|brand)(?=\s+(course|lesson|app))\s*/gi

/** One way of writing for everybody. */
export function clean(text: string, products: RegExp = PRODUCTS): string {
  return text.replace(products, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s*\u2014\s*/g, ', ').replace(/\u2013/g, '-')
    .replace(/\$\$/g, '$').replace(/(?![\u2660-\u2667])\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/^#+\s*(.+)$/gm, '**$1**').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

const code = (text: string, notes: { on: unknown; say: string; try?: { put: string; see: string } }[] = []) =>
  `Code:\n${text}${notes.map(note => `\nNote on \`${String(note.on)}\`: ${note.say}${note.try ? ` Switch it to \`${note.try.put}\`: ${note.try.see}` : ''}`).join('')}`

function plot(q: Record<string, any>): string {
  const list = (name: string, items: any[] | undefined, say: (one: any) => string) => (items?.length ? `${name}: ${items.map(say).join('; ')}. ` : '')
  return `A graph, ${q.x?.label ?? 'x'} from ${q.x?.min ?? -5} to ${q.x?.max ?? 5}, ${q.y?.label ?? 'y'} from ${q.y?.min ?? -5} to ${q.y?.max ?? 5}. ${
    list('Curves', q.curves, c => c.label ?? c.formula)}${list('Sliders', q.sliders, s => `${s.label ?? s.name} ${s.min} to ${s.max}, starts at ${s.start}`)}${
    list('Points', q.points, p => `${p.label ?? p.name} at (${p.x}, ${p.y})${p.drag && p.drag !== 'none' ? ', can be dragged' : ''}`)}${list('Shapes', q.shapes, s => `${s.shape} of ${JSON.stringify(s.of)}`)}${q.caption ? `Caption: ${q.caption}` : ''}`.trim()
}

function above(part: Record<string, any>): Part {
  if (part.text) return { say: part.text }
  if (part.plot) return { show: plot(part.plot) }
  if (part.picture) return { show: `A picture: ${part.alt}` }
  if (part.figure?.type === 'code') return { show: code(part.figure.code, part.figure.notes) }
  if (part.figure) return { show: `A bar chart, ${part.figure.title}: ${part.figure.bars.map((bar: any) => `${bar.label} ${bar.value}${part.figure.unit ? ` ${part.figure.unit}` : ''}`).join(', ')}.` }
  return { show: `A moving picture: ${JSON.stringify(part)}` }
}

/** What the learner would type. `sameAs` is the maths it is worked out from, such as "0 + 1", and never the answer. */
const typed = (row: any[] = []): string => row.map(item => (typeof item === 'string' ? item : item.box === 'fraction' ? item.rows.map(typed).join('/') : `${item.box}(${item.rows.map(typed).join(', ')})`)).join('')

const KINDS = builtInKinds()
/** A page whose answer Syntax works out itself: its own right answer, its own reason, and what it says of one wrong try. */
function workedOut(page: PageDoc, wrongTry: (begin: any) => unknown): Pick<Question, 'right' | 'why' | 'otherwise'> {
  const { question } = KINDS.get(page.kind)!
  const verdict = question!.judge(page.input, wrongTry(question!.begin(page.input)))
  const note = verdict && 'note' in verdict ? verdict.note : undefined
  return { right: question!.rightWords(page.input), why: question!.why(page.input) || undefined, otherwise: note && `what is not true yet, such as: ${note}` }
}
const swapsOf = (n: number) => Array.from({ length: n }, (_, a) => Array.from({ length: n - a - 1 }, (__, b) => [a, a + b + 1] as const)).flat()
/** Syntax takes every order that does the same, and the reader has to know it. */
function otherOrders(page: PageDoc): string {
  const items = (page.input as { items: { id: string; label: string }[] }).items
  const taken = swapsOf(items.length).filter(([a, b]) => {
    const order = items.map((item, i) => items[i === a ? b : i === b ? a : i]!.id)
    return KINDS.get(page.kind)!.question!.judge(page.input, order)?.outcome === 'right'
  })
  return taken.length ? `. Also taken as right: ${taken.map(([a, b]) => `"${items[a]!.label}" and "${items[b]!.label}" the other way round`).join('; ')}` : ''
}
const control = (c: any) => `${c.label ?? c.name} (${c.choices ? c.choices.join(', ') : c.min === undefined ? 'on or off' : `${c.min} to ${c.max}${c.unit ? ` ${c.unit}` : ''}, in steps of ${c.step ?? 1}`})`
const thing = (r: any) => `${r.label ?? r.name}${r.unit ? `, in ${r.unit}` : ''} = ${r.formula}`

function main(page: PageDoc): Part[] {
  const q = page.input as Record<string, any>
  const options = (right: (id: string) => boolean): Option[] => q.choices.map((c: any) => (right(c.id) ? { text: c.label, right: true } : { text: c.label, reply: c.hint }))
  const ask = (does: string, right: string, more: Partial<Question> = {}): Part => ({ ask: q.prompt, does, right, otherwise: q.hint, why: q.why ?? q.whyRight, ...more })
  const replies = (when: string) => q.mistakes?.map((m: any) => ({ when: [m[when]].flat().join(', '), reply: m.say }))
  switch (page.kind) {
    case 'text': return [{ say: `${q.title ? `**${q.title}**\n` : ''}${q.body}` }]
    case 'read-code': return [{ say: `${q.title ? `**${q.title}**\n` : ''}${q.body ?? ''}` }, { show: code(q.code, q.notes) }]
    case 'choose-one': return [ask('pick one', q.choices.find((c: any) => c.id === q.answer)?.label ?? q.answer, { options: options(id => id === q.answer) })]
    case 'choose-many': return [ask('pick all that fit', q.choices.filter((c: any) => q.answers.includes(c.id)).map((c: any) => c.label).join('; '), { options: options(id => q.answers.includes(id)) })]
    case 'match-pairs': return [ask('match pairs', q.pairs.map((p: any) => `${p.left} = ${p.right}`).join('; '))]
    case 'put-in-order': return [ask('put in order (shown mixed up)', `${q.items.map((i: any) => i.label).join(' > ')}${otherOrders(page)}`)]
    case 'fill-gaps': return [{ show: q.text }, ask(`fill the gaps from tiles: ${[...q.answers, ...q.extra ?? []].sort().join(' | ')}`, [q.answers, ...q.also ?? []].map((way: string[]) => way.join(' | ')).join('   or   '), { wrong: replies('put') })]
    case 'keypad': return [ask(`type the answer${q.before ? ` after ${q.before}` : ''}${q.after ? ` before ${q.after}` : ''}`, `${typed(q.worked?.shown) || q.sameAs} (or anything equal to it${q.form && !['any', 'number'].includes(q.form) ? `, written as: ${q.form}` : ''})`, { wrong: replies('entry'), otherwise: 'a line worked out from the maths, such as whether it is too large or too small' })]
    case 'build-from-tiles': return [ask(`build ${q.line}${q.equalTo ? ` so that it equals ${q.equalTo}` : ''} from tiles: ${q.tiles.join(' | ')}`, `any placing that is true`, { wrong: replies('tiles') })]
    case 'plot': return q.goal ? [{ show: plot(q) }, ask('move things on the graph until it is right', q.goal.say)] : [{ say: q.prompt }, { show: `${plot(q)} The learner plays with it, and nothing is asked.` }]
    case 'write-code': return [{ show: code([q.above, q.code, q.below].filter(Boolean).join('\n')) }, ask('write code, which is run and tested', q.solution, { wrong: q.tests?.filter((t: any) => t.hint).map((t: any) => ({ when: `fails ${t.run ?? 'the test'}`, reply: t.hint })) })]
    case 'change-and-see': return [
      { show: `${q.circuit ? 'A circuit with a battery and lamps' : 'Results'} that ${q.cover ? 'stay hidden while the learner sets things, and show only after Check' : 'change at once with what the learner sets'}. Worked out as: ${q.results.map(thing).join('; ')}.` },
      ...(q.play ? [{ show: `A button, "Try It 20 Times", that really tries the chance "${q.play}" at random: 20 dots fill in or stay empty, with the count, and the running total of all tries so far. It comes out differently each time.` }] : []),
      ask(`change ${q.controls.map(control).join('; ')}`, '', workedOut(page, begin => begin)),
    ]
    case 'solve-clues': return [
      { show: `Clues: ${q.clues.join('; ')}.` },
      ask(`put each in its place, from ${[...q.things].sort().join(' | ')} into ${q.places.join(' | ')}`, '', workedOut(page, () => [...q.things].reverse())),
    ]
    default: return [{ show: JSON.stringify(q) }]
  }
}

export function fromCourse(course: CourseDoc, lessons = 6): Plain {
  return { name: course.name, about: course.description, lessons: course.lessons.slice(0, lessons).map(lesson => ({ name: lesson.name, pages: lesson.pages.map(page => [...(page.before ?? []).map(above), ...main(page)]) })) }
}

const write = (part: Part): string => {
  if ('say' in part) return part.say
  if ('show' in part) return `[On screen] ${part.show}`
  return [
    `[Question, ${part.does}] ${part.ask}`,
    ...(part.options ?? []).map(option => `  - ${option.text}${option.right ? '  (right)' : option.reply ? `  (wrong, reply: ${option.reply})` : '  (wrong)'}`),
    ...(part.options ? [] : [`  Right: ${part.right}`]),
    ...(part.wrong ?? []).map(wrong => `  If ${wrong.when}: ${wrong.reply}`),
    ...(part.otherwise ? [`  Any other wrong answer: ${part.otherwise}`] : []),
    ...(part.unseen ? ['  (What a wrong answer gets here could not be seen.)'] : []),
    ...(part.why ? [`  Afterwards: ${part.why}`] : []),
  ].join('\n')
}

/** The course for a reader. Lesson 2 page 3 is 2.3, so a fault can be found again. */
export const asText = (course: Plain): string => clean([
  `COURSE: ${course.name}${course.about ? `\n${course.about}` : ''}`,
  ...course.lessons.map((lesson, l) => `LESSON ${l + 1}: ${lesson.name}\n\n${lesson.pages.map((page, p) => `${l + 1}.${p + 1}\n${page.map(write).join('\n')}`).join('\n\n')}`),
].join('\n\n'))
