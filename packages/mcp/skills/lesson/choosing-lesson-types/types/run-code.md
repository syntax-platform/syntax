# run-code

The learner finishes a short Python program and watches it run. Use it for the main idea of a code lesson.

```json
{
  "kind": "run-code",
  "prompt": "A plant grows 5 cm a week. How many weeks must the loop run to reach 50?",
  "language": "python",
  "code": "height = 0\nfor week in range(___):\n    height = height + 5\n    print(height)",
  "holes": [
    { "answer": "10", "others": [
      { "put": "9", "say": "It ran 9 times and stopped at 45." },
      { "put": "11", "say": "It ran 11 times and went past 50, to 55." }
    ] }
  ],
  "why": "Each time the loop runs, it adds 5 to the height that is already there. Ten fives make 50, so it has to run ten times."
}
```

- Every wrong answer has to run and print something different. The reply says what it printed.
- Use three to eight lines and one or two gaps.
- Print inside the loop, so they can see each time it runs.
