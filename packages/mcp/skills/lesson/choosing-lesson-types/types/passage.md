# passage

The learner reads a longer text, a screen at a time, then answers questions on it. Use it for texts over about 120 words.

```json
{
  "kind": "passage",
  "title": "The Fox and the Grapes",
  "author": "Aesop",
  "source": "Fables, retold",
  "text": "One hot day a fox came to a vine that hung over a high branch. The grapes on it were just turning ripe.\n\nThe fox took a few steps back, ran and jumped, and only just missed them. It tried a second time, and a third, and the grapes still hung too high.\n\nAt last the fox gave up. It walked away with its nose in the air and said, \"I am sure they are sour.\""
}
```

- Send the whole text. Syntax divides it to fit the screen.
- Don't repeat the text in the questions. To point at a part, copy its exact words into the question's `mark`.
- Use your own text, one the person gave you, or one whose author died more than 70 years ago.
- Ask what the words show. "Why does the fox call the grapes sour?" needs the story, and "What did the fox see?" only needs one line of it.
