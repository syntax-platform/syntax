# A whole code lesson: While Loops

The new thing is `while`, which repeats lines for as long as something is true. The common mistake is to forget the line that changes the number, so the program never stops.

Page 3 teaches the word "loop", so it is sent with the lesson in `words`: lines that run again and again.

They read a program first, then change one, repair one, and write one on the last page.

```json
[
  {
    "kind": "keypad",
    "before": [{ "type": "code", "language": "python", "code": "left = 5\nleft = left - 1\nleft = left - 1\nprint(left)" }],
    "prompt": "What does this program print?",
    "sameAs": "5 - 1 - 1",
    "form": "number",
    "mistakes": [
      { "entry": "4", "say": "You took 1 away once. The program has that line twice." },
      { "entry": "5", "say": "`left` was 5 on the first line. Two more lines change it before the print." }
    ],
    "why": "Each `left = left - 1` takes the number stored in `left`, makes it 1 smaller and stores it again. That happens twice before the print, so 5 becomes 4 and then 3."
  },
  {
    "kind": "run-code",
    "prompt": "Make it print 3, 2, 1 and then Go.",
    "language": "python",
    "code": "left = 3\nwhile left > 0:\n    print(left)\n    left = left - ___\nprint(\"Go\")",
    "holes": [
      { "answer": "1", "others": [
        { "put": "2", "say": "It printed 3 and then 1. Subtracting 2 went past the 2." },
        { "put": "3", "say": "It printed 3 and then Go. After subtracting 3 there was nothing left to count." }
      ] }
    ],
    "why": "After each number, Python goes back to the `while` line and checks again. `left` goes from 3 to 2 to 1 to 0, and 0 is not more than 0, so Python moves on to Go."
  },
  {
    "kind": "text",
    "body": "Python checked `left > 0` before every number. While that was true it ran the two lines underneath, and when `left` reached 0 it went on to Go.\n\nLines that repeat like this are a **`while` loop**."
  },
  {
    "kind": "keypad",
    "before": [{ "type": "code", "language": "python", "code": "left = 10\nwhile left > 0:\n    print(left)\n    left = left - 2" }],
    "prompt": "How many lines does this program print?",
    "sameAs": "10 \\div 2",
    "form": "number",
    "mistakes": [
      { "entry": "10", "say": "That would be right if `left` went down by 1. Look at the last line." },
      { "entry": "6", "say": "You counted a line for 0. When `left` is 0, Python checks `left > 0` and stops." }
    ],
    "why": "`left` goes down by 2 each time, so the program prints 10, 8, 6, 4 and 2. Then `left` is 0 and the check fails, so 0 is never printed."
  },
  {
    "kind": "choose-one",
    "before": [{ "type": "code", "language": "python", "code": "left = 3\nwhile left > 0:\n    print(left)\nprint(\"Go\")" }],
    "prompt": "This program prints 3 again and again and never reaches Go. Why?",
    "why": "The check asks whether `left` is more than 0. No line under `while` changes `left`, so it is 3 at every check and the answer is always yes.",
    "choices": [
      { "label": "`left` never changes", "right": true },
      { "label": "`left` starts too high", "hint": "Try it with 1. It would print 1 again and again." },
      { "label": "Go is in the wrong place", "hint": "Go should come after the countdown, and it does. Python never gets that far." }
    ]
  },
  {
    "kind": "run-code",
    "prompt": "The countdown should end with 1, then say Go. Fill in the check.",
    "language": "python",
    "code": "left = 3\nwhile left ___ 0:\n    print(left)\n    left = left - 1\nprint(\"Go\")",
    "holes": [
      { "answer": ">", "others": [
        { "put": "<", "say": "3 is not less than 0, so the first check fails and only Go is printed." },
        { "put": ">=", "say": "0 passes this check too, so the program prints 3, 2, 1 and 0 before Go." }
      ] }
    ],
    "why": "The program should print 1 but not 0. With `>`, 1 passes the check because it is more than 0, and 0 fails because it isn't more than itself."
  },
  {
    "kind": "write-code",
    "prompt": "Count down from `start` to 1, one number on each line. Then print `Go`.",
    "language": "python",
    "above": "start = 3",
    "code": "# Write your code here",
    "solution": "while start > 0:\n    print(start)\n    start = start - 1\nprint(\"Go\")",
    "tests": [
      { "prints": "3\n2\n1\nGo" },
      { "when": { "start": 5 }, "prints": "5\n4\n3\n2\n1\nGo" },
      { "when": { "start": 1 }, "prints": "1\nGo", "hint": "This was tried with `start` at 1. It should print 1 once and then Go." }
    ],
    "why": "The check runs before every number, so the loop stops by itself when `start` reaches 0. That is why the same program works from 3, from 5 and from 1."
  }
]
```
