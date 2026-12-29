# keypad

Ask for a calculated result. State units and precision. Derive each expected mistake from a specific wrong step.

## Example

```json
{
  "kind": "keypad",
  "prompt": "A £50 shirt is 20% off. What do you pay, in pounds?",
  "sameAs": "50 - 0.2 \\times 50",
  "form": "number",
  "mistakes": [
    { "entry": "30", "say": "You took £20 off. 20% means 20 out of every £100, and this shirt costs £50." },
    { "entry": "10", "say": "£10 is the discount. The question asks what you pay." }
  ],
  "why": "20% is £20 for every £100. The shirt costs half of that, so the discount is half as much, £10. You pay what is left:\n$50 - 10 = 40$"
}
```

## The fields

- `sameAs`: the calculation, with the numbers from the question. Syntax works out the answer from it. Don't write `40` here, because then nobody checks your sum.
- `form`: how the answer has to be written. Without it, they could type the question back and be marked right.
- `mistakes`: one or two wrong answers you expect, each with a reply. Make the mistake yourself to check that it gives that answer.

| The question asks for | `form` |
| --- | --- |
| a number | `number` |
| a fraction | `fraction` |
| brackets multiplied out | `expanded` |
| a factored expression | `factored` |
| a length, angle or circle that isn't a whole number | `rounded`, and the number of decimal places in `to` |

## Check before you send it

- The answer isn't already on the page. "A bulb takes 2 A. How much current flows through it?" only asks them to copy the 2. Ask how much current leaves a battery with two of those bulbs side by side.
- The question says which unit to use.
- The answer needs no logarithm. Sine, cosine, tangent and π work only with `rounded`.
- No letter is called e or i, because those already mean something in maths.
