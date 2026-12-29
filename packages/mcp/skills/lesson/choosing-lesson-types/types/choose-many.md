# choose-many

Use when several claims may hold at once. Make each claim independently testable from the evidence.

```json
{
  "kind": "choose-many",
  "prompt": "Which of these print 6?",
  "why": "Without quotes, Python sees numbers and does the sum. With quotes it sees text, so it repeats or joins the characters and never adds them up.",
  "choices": [
    { "label": "`print(2 * 3)`", "right": true },
    { "label": "`print(\"2\" * 3)`", "hint": "The quotes make 2 a piece of text. Times 3 writes that text three times." },
    { "label": "`print(4 + 2)`", "right": true },
    { "label": "`print(\"4\" + \"2\")`", "hint": "Both are text, so `+` puts one after the other." }
  ]
}
```

- Syntax tells the learner to choose all that apply, so the question needn't.
- Leave at least one wrong choice, and give each wrong one a `hint`.
- Work out every choice yourself. One you forgot to mark will reject a right answer.
