# put-in-order

The learner puts three to six things in order. Use it for lines of code, or causes that lead to each other.

```json
{
  "kind": "put-in-order",
  "prompt": "Build a program that asks the question and then replies.",
  "language": "python",
  "items": [
    "answer = input(\"Capital of France? \")",
    "if answer == \"Paris\":",
    "    print(\"Yes!\")",
    "else:",
    "    print(\"It is Paris.\")"
  ],
  "why": "Python can only check an answer it already has, so the question comes first. Each message goes under the line that decides when it is shown."
}
```

- Write the items in the right order. Syntax mixes them.
- Only one order may work. If two lines could change places, change one of them or use another type.
- Don't use it for the steps of a maths method. Give a problem and ask for the answer.
