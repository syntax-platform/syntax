// Pages an AI is shown while it writes, in the form it sends them. They stand beside the rules, whose tests prove each one.
export const SENTENCE = {
  prompt: 'Say what the sign means.', text: 'The pool closes ___ 9, so at 9:10 it is ___.', answers: ['at', 'shut'], extra: ['open'],
  mistakes: [{ put: 'open', say: 'You have people swimming at 9:10. Is that before 9, or after?' }], why: '9:10 is after 9.',
}

/** A page as an AI sends it. The reason stands first, so that an AI that copies the order works the answer out before it
 *  settles on one. What Syntax fills in is left out: it would be read once and written on every page. */
export function asSent(kind: string, input: Record<string, unknown>): Record<string, unknown> {
  const { worked: _, prompt, why, whyRight, ...rest } = input as Record<string, any>
  const reason = why ?? whyRight
  const right = kind === 'choose-one' ? [rest.answer] : kind === 'choose-many' ? rest.answers : undefined
  if (right) {
    delete rest.answer
    delete rest.answers
    rest.choices = rest.choices.map(({ id, ...choice }: Record<string, any>) => ({ ...choice, ...(right.includes(id) ? { right: true } : {}) }))
  }
  if (kind === 'match-pairs') rest.pairs = rest.pairs.map(({ id: _, ...pair }: Record<string, any>) => pair)
  if (kind === 'put-in-order') rest.items = rest.items.map(({ label }: Record<string, any>) => label)
  if (kind === 'keypad' && (rest.form === 'number' || rest.form === 'any')) delete rest.form
  return { ...(prompt ? { prompt } : {}), ...(reason ? { why: reason } : {}), ...rest }
}
export const flatPage = (kind: string, input: Record<string, unknown>, before: readonly object[] = []) => {
  const parts = before.map(part => ('text' in part ? part.text : 'figure' in part ? part.figure : part))
  return { kind, ...(parts.length ? { before: parts.length === 1 && typeof parts[0] === 'string' ? parts[0] : parts } : {}), ...asSent(kind, input) }
}

export const CIRCUIT_PAGES = [
  { prompt: 'Light the hall and leave the kitchen dark.', circuit: true, controls: [{ name: 'main' }, { name: 'left' }, { name: 'right' }], results: [{ name: 'kitchen', formula: 'main and left' }, { name: 'hall', formula: 'main and right' }], goal: 'hall and not kitchen', why: 'Each lamp needs a whole loop, and both loops pass through main.' },
  { prompt: 'Make exactly 1 A flow through two or more 3 Ω bulbs in a row.', controls: [{ name: 'battery', min: 3, max: 12, step: 3, unit: 'V' }, { name: 'bulbs', min: 1, max: 4 }], results: [{ name: 'current', formula: 'battery / (3 * bulbs)', unit: 'A' }], goal: 'current = 1 and bulbs >= 2', why: 'Every bulb in the row adds its resistance, so the battery has to push harder.' },
  { prompt: 'Make the thin wire give off exactly 8 W of heat.', controls: [{ name: 'batteries', min: 1, max: 9 }, { name: 'key', label: 'Switch' }], results: [{ name: 'amps', label: 'Current in both', formula: 'if(key, batteries / 3, 0)', unit: 'A' }, { name: 'copper', label: 'Heat in the copper', formula: 'amps ^ 2 * 0.01', unit: 'W' }, { name: 'thin', label: 'Heat in the thin wire', formula: 'amps ^ 2 * 4.5', unit: 'W' }], goal: 'thin = 8', why: 'The same current runs through both. The thin wire holds it back far more, so the heat comes out there.' },
]

export const CHANCE_PAGE = {
  prompt: 'Put in 2 red balls or more, and make red exactly 25% likely.', controls: [{ name: 'red', min: 1, max: 5 }, { name: 'blue', min: 1, max: 9 }],
  results: [{ name: 'win', label: 'Chance of red', formula: '100 * red / (red + blue)', unit: '%' }], play: 'win', goal: 'win = 25 and red >= 2',
  why: 'The share of red sets the chance. The chance holds still, and the count still changes from one go to the next.',
}
/** The first programs have no function to call, so they are tested by what they print, once for each case. */
export const PROGRAM_PAGE = {
  prompt: 'Print `Child` when `age` is under 12, and `Adult` when it is not.', language: 'javascript', above: 'let age = 8', code: '// Write the check here',
  solution: 'if (age < 12) {\n  console.log("Child")\n} else {\n  console.log("Adult")\n}',
  tests: [{ prints: 'Child' }, { when: { age: 30 }, prints: 'Adult' }, { when: { age: 12 }, prints: 'Adult', hint: '12 is not under 12. Which sign leaves it out?' }],
  why: 'Only one of the two blocks runs, and 12 is not less than 12.',
}
/** The same page in Python, with a program that asks its player. */
export const ASKING_PAGE = {
  prompt: 'Ask for the capital of France. Print `Yes!` for Paris, and `No` for anything else.', language: 'python', code: '# Write the quiz here',
  solution: 'answer = input("Capital of France? ")\nif answer == "Paris":\n    print("Yes!")\nelse:\n    print("No")',
  tests: [{ types: ['Paris'], prints: 'Yes!' }, { types: ['Rome'], prints: 'No' }, { types: ['paris'], prints: 'No', hint: 'A small p is another letter to Python. Compare with "Paris".' }],
  why: '`==` compares what was typed with "Paris", and only one of the two blocks runs.',
}
/** What an AI is shown for write-code before a later lesson: print, with no `if` to copy. */
export const PRINT_PAGE = {
  prompt: 'Print `Lost property`, then print `Desk 2` under it.', language: 'python', code: '# Write your code here',
  solution: 'print("Lost property")\nprint("Desk 2")',
  tests: [{ prints: 'Lost property\nDesk 2' }],
  why: 'Each print shows the words in its quotes. The second print starts a new line, so Desk 2 shows under Lost property.',
}
export const PRINT_JS = {
  prompt: 'Print `Lost property`, then print `Desk 2` under it.', language: 'javascript', code: '// Write your code here',
  solution: 'console.log("Lost property")\nconsole.log("Desk 2")',
  tests: [{ prints: 'Lost property\nDesk 2' }],
  why: 'Each line shows the words in its quotes. The second line starts a new line, so Desk 2 shows under Lost property.',
}
/** And a web page, which is looked at instead of run. */
export const SITE_PAGE = {
  prompt: 'Add a link that says `Our menu` and leads to `menu.html`.', language: 'html', above: '<h1>Daily Bread</h1>\n<p>Baked at 6 every morning.</p>', code: '<!-- Write the link here -->',
  solution: '<a href="menu.html">Our menu</a>',
  tests: [{ find: 'a', text: 'Our menu', hint: 'What people press goes between the two tags.' }, { find: 'a', has: { href: 'menu.html' }, hint: 'Where it leads goes in `href`, inside the first tag.' }],
  why: 'The words between the tags are what people see, and `href` says where a press leads.',
}
/** What a course that makes something ends on: one of the learner's own. Any passes that is a quiz, or a page. */
export const OWN_QUIZ = {
  prompt: 'Make a quiz about something you like. Ask one question, then reply to a right answer and to a wrong one.', language: 'python', code: '# Your quiz goes here',
  solution: 'answer = input("What do cats drink? ")\nif answer == "water":\n    print("Yes!")\nelse:\n    print("No, water.")',
  tests: [{ types: ['7'] }], why: 'It asks, waits, and replies to what is typed. Hand it to a friend: this quiz is yours.',
}
export const OWN_SITE = {
  prompt: 'Make a page about something you like: a heading, a sentence and a list of three things.', language: 'html', above: '<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n</head>\n<body>', code: '<!-- Your page goes here -->', below: '</body>\n</html>',
  solution: '<h1>My garden</h1>\n<p>I grow things to eat.</p>\n<ul>\n  <li>Beans</li>\n  <li>Mint</li>\n  <li>Plums</li>\n</ul>',
  tests: [{ find: 'h1' }, { find: 'p' }, { find: 'li', count: 3 }], why: 'Press Save Page, then open the file. It is a real web page, and it is yours.',
}

export const ROUNDED_PAGE = { prompt: 'A 12 m wire runs from the top of a pole to the ground and makes an angle of 35° with the ground. How tall is the pole?', sameAs: '12 \\sin(35^\\circ)', form: 'rounded', to: 1, after: '\\text{m}', whyRight: 'The pole is opposite the angle and the wire is the hypotenuse, so $\\sin(35^\\circ) = \\frac{h}{12}$.' }

export const TYPED_PAGES = {
  side: { before: [{ plot: { x: { min: -1, max: 12 }, y: { min: -1, max: 9 }, axes: false, shapes: [
    { shape: 'segment', of: [[0, 0], [8, 0]], label: '8' }, { shape: 'segment', of: [[8, 0], [8, 6]], label: '6' }, { shape: 'angle', of: [[0, 0], [8, 0], [8, 6]] },
    { shape: 'segment', of: [[0, 0], [8, 6]], label: 'c', dashed: true }, { shape: 'segment', of: [[0, 0], ['0.8 * answer', '0.6 * answer']] },
  ] } }], input: { prompt: 'How long is side $c$?', before: 'c =', sameAs: '\\sqrt{8^2 + 6^2}', form: 'number', mistakes: [{ entry: '14', say: '8 + 6 is the way along the two short sides. Straight across is shorter.' }], whyRight: '$8^2 + 6^2 = 100$, and $10^2 = 100$ too.' } },
  line: { before: [{ plot: { x: { min: -3, max: 5 }, y: { min: -3, max: 7 }, curves: [{ formula: 'answer' }], points: [{ name: 'A', x: 0, y: 1, drag: 'none' }, { name: 'B', x: 2, y: 5, drag: 'none' }] } }],
    input: { prompt: 'Which line goes through both points?', before: 'y =', sameAs: '2x + 1', mistakes: [{ entry: '4x + 1', say: 'It climbs 4 in 2 steps, so how much in one?' }], whyRight: 'It starts at 1 and climbs 2 for every step.' } },
}
