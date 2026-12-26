// How a line of whole numbers comes to what it does, a step at a time: "4 × 5 comes first and makes 20. Then 3 more is 23."
import { sumIn, sumInWords } from '../../figures/sum-line.js'

interface Term { minus: boolean; says: string; value: number; product: boolean }

const TERM = /\s*([+-]?)\s*(\d+(?:\s*(?:\\times|\\div)\s*\d+)*)\s*/y

/** The parts that are added and taken away, or null where there is anything but whole numbers and the four signs. */
function termsOf(side: string): Term[] | null {
  const plain = side.replace(/[{}]/g, ' ').replace(/\\cdot(?![a-z])/g, '\\times').trim()
  const terms: Term[] = []
  for (let read = 0; read < plain.length;) {
    TERM.lastIndex = read
    const found = TERM.exec(plain)
    if (!found || read > 0 !== !!found[1]) return null
    read = TERM.lastIndex
    const [first, ...rest] = found[2]!.split(/\s*(\\times|\\div)\s*/)
    let value = Number(first)
    for (let i = 0; i < rest.length; i += 2) value = rest[i] === '\\div' ? value / Number(rest[i + 1]) : value * Number(rest[i + 1])
    if (!Number.isInteger(value)) return null
    terms.push({ minus: found[1] === '-', says: `$${found[2]!.replace(/\s+/g, ' ')}$`, value, product: rest.length > 0 })
  }
  return terms.length ? terms : null
}

const list = (words: readonly (string | number)[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

function stepsOf(terms: readonly Term[]): string | null {
  const products = terms.filter(term => term.product)
  if (terms.length < 2) return null
  const total = terms.reduce((sum, { minus, value }) => sum + (minus ? -value : value), 0)
  const many = products.length > 1
  const first = `${list(products.map(one => one.says))} ${many ? 'come' : 'comes'} first and ${many ? 'make' : 'makes'} ${list(products.map(one => one.value))}.`
  const [a, b] = terms
  if (terms.length === 2 && !many && !b!.minus) return `${first} Then ${(a!.product ? b! : a!).value} more is ${total}.`
  if (terms.length === 2 && !many && a!.product) return `${first} Then ${b!.value} less is ${total}.`
  return `${first} Then $${terms.map(({ minus, value }, i) => `${minus ? '- ' : i ? '+ ' : ''}${value}`).join(' ')}$ is ${total}.`
}

/** `line` is the learner's whole line with its = sign. Null where one side is not a single number, or there is nothing to say. */
export function orderInWords(line: string): string | null {
  const sides = line.split('=').map(termsOf)
  if (sides.length !== 2 || !sides[0] || !sides[1]) return null
  const alone = (side: Term[]) => side.length === 1 && !side[0]!.product
  const [goal, built] = alone(sides[0]) ? [sides[0], sides[1]] : [sides[1], sides[0]]
  if (!alone(goal)) return null
  if (built.some(term => term.product)) return stepsOf(built)
  const walk = sumIn(line)
  return walk && walk.pieces.length > 1 ? sumInWords(walk, goal[0]!.value) : null
}
