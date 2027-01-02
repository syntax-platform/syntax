/** The page a first lesson of Python opens on: it asks nothing, and shows the program it is about. */
export const introduction = {
  kind: 'introduction',
  before: [{ figure: { type: 'code', language: 'python', code: 'name = input("Your name? ")\nprint("Hi,", name)' } }],
  input: {
    title: 'What Is Python?',
    case: 'A program asks for your name, you type Ana, and it answers "Hi, Ana" at once.',
    what: 'That program is two lines of **Python**, a language for giving a computer instructions. The computer follows them one line at a time, from the top.',
    course: 'By the end you can write a program like it yourself. We start with one line that shows a word, and each new line is shown working before you write it.',
  },
}
