# workspace

The learner writes a longer program with files and tests, as a whole lesson. Use it when a function or several files are the point.

```json
{
  "kind": "workspace",
  "title": "A Function That Answers",
  "teach": "`print` shows a value on the screen, and then the program can't use it again. **`return`** hands the value back to the line that called the function.\n\n```\ndef double(n):\n    return n * 2\n\ntotal = double(4) + 1\nprint(total)\n```\n\nHere `double(4)` becomes 8, so `total` is 9.",
  "prompt": "Finish `ticket_price`. It is given an `age`.\n\n- Under 12, return 5.\n- For everybody else, return 9.",
  "language": "python",
  "files": [{
    "name": "main.py",
    "code": "def ticket_price(age):\n    # Write your code here\n    pass\n\n\nprint(ticket_price(8) + ticket_price(40))",
    "solution": "def ticket_price(age):\n    if age < 12:\n        return 5\n    return 9\n\n\nprint(ticket_price(8) + ticket_price(40))"
  }],
  "tests": [
    { "run": "ticket_price(8)", "gives": 5 },
    { "run": "ticket_price(40)", "gives": 9 },
    { "run": "ticket_price(12)", "gives": 9, "hint": "Somebody who is 12 is not under 12." },
    { "run": "ticket_price(11)", "gives": 5, "hidden": true }
  ],
  "why": "`return` hands the price back to the line that asked for it, so that line can add two prices together. With `print` there would be nothing to add."
}
```

- `teach` explains one new thing with a sample. The sample isn't the answer to the task.
- `solution` stands in the file the learner works in, and is that whole file, finished. Syntax runs it before it saves the page.
- Ask for 3 to 10 lines. Test the ordinary case, then the one people get wrong, then a hidden one.
- Everything the tests need has to be in `prompt`.
- The next lesson can start from this program. Put its solution into the new file.
