# choose-one

The learner picks one answer. Use it to have them predict something, or judge somebody else's work.

## Example

```json
{
  "kind": "choose-one",
  "prompt": "One ramp rises 1 m over 4 m. Another rises 2 m over 10 m. Which is steeper?",
  "why": "If the first ramp were twice as long, it would rise 2 m over 8 m. The other one takes 10 m to rise the same 2 m, so it climbs more slowly.",
  "choices": [
    { "label": "1 m over 4 m", "right": true },
    { "label": "2 m over 10 m", "hint": "This ramp does rise more. It is also a lot longer, and you have to compare both." },
    { "label": "They are the same", "hint": "The rise is doubled, from 1 to 2. The length is more than doubled, from 4 to 10." }
  ]
}
```

Each wrong choice comes from a real mistake: looking only at the rise, or noticing the doubling and stopping there. Each has a `hint` that answers that mistake.

## Other uses

**Find a mistake.** "Somebody went from $7x = 4x + 12$ to $11x = 12$. What went wrong?"

**Match a graph to its rule.** Give each choice only a `graph`, such as `"x^2 - 4"`, and no `label`. Syntax draws the graphs and shows what is wrong with the one they pick, so no `hint` is needed.

## Check before you send it

- The choices have the same form and about the same length. The unit is on all of them or none.
- Somebody could believe each wrong choice. If you can only think of two good choices, use two.
- There is no "all of the above" or "none of these".
