# What good technical teaching writing looks like

Read on 30 December 2026.

## W3Schools

[Python While Loops](https://www.w3schools.com/python/python_while_loops.asp), read for structure:

- One idea per section, named in the heading: The while Loop, The break Statement, The continue Statement, The else Statement.
- Each section opens with one sentence that says what the thing does and ends with a colon into the example: "With the break statement we can stop the loop even if the while condition is true:"
- Then a short example. Then at most one note on the mistake people make ("remember to increment i, or else the loop will continue forever"). Then Try it Yourself.
- No story, no welcome, no list of what the page will teach.
- **Syntax:** an Explain lesson is this shape: name, one-sentence meaning, worked example, the reason beside the line that causes it, the one trap, then the learner tries a change.

## Google Technical Writing One

[Course](https://developers.google.com/tech-writing/one): use terms consistently; prefer active voice; short, clear sentences; one topic per paragraph with a lead sentence; know what the audience already knows (the curse of knowledge); state the key point first.

- **Syntax:** one name for one thing across a lesson. The sentence that carries the reason comes first in its page.

## Signs of AI writing

[Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) (read through a mirror copy) lists the patterns editors use to spot generated text:

- Inflated significance: "plays a vital role", "is a testament to", "evolving landscape".
- Superficial "-ing" tails: "highlighting the importance of", "ensuring that".
- AI vocabulary in clusters: additionally, delve, crucial, pivotal, intricate, showcase.
- Avoiding "is": "serves as", "stands as", "boasts".
- Negative parallelism: "It's not just X, it's Y."
- Rule of three: triplets of adjectives that make shallow points look full.
- Elegant variation: renaming the same thing to avoid repetition.
- Bold headers with colons on every bullet, em dashes, emoji.

Teaching has its own versions, seen in the saved Syntax courses and the transcript:

- Announcing instead of teaching: "In this lesson you'll follow a countdown, fix the number it misses, then write a loop."
- Cheerleading: "Let's jump into the fun part!", "Great job!"
- A storyline the idea does not need: "skibidi program", "you're a detective".
- Vague action words: "put the discount logic into action", "apply the law of reflection".
- A definition with no case: "The intersection is where both lines meet and share the same coordinates."

- **Syntax:** the writing foundation names these with a weak and strong pair each. The server refuses only the mechanical ones it can see reliably (a lesson that opens by listing what it will teach; praise in feedback), and only with the exact sentence quoted.

## Feedback writing

[Shute, Focus on Formative Feedback (2008)](https://andymatuschak.org/files/papers/Shute%20-%202008%20-%20Focus%20on%20Formative%20Feedback.pdf): focus on the task, not the learner; elaborate, specific and clear; "Use praise sparingly, if at all"; "Avoid using progressive hints that always terminate with the correct answer"; give feedback after the attempt; low-achieving learners need directive feedback with the correct response and an explanation.

- **Syntax:** a wrong-answer reply names what the learner did ("The 25° is measured from the mirror"), where to look ("Start at the normal"), and the reason, without stating the answer. The explanation after a right answer says why, in one or two sentences.

## Calibration pairs from the pilot

These three pairs (from Course Authoring Pilot.md) are the standard:

| Moment | Weak | Strong |
| --- | --- | --- |
| Java discount | "Now put the discount logic into action." | "At four tickets, `tickets >= 5` is false, so the total stays at 12. At five, it's true. The program subtracts 2 from 15 and prints 13." |
| Reading an intersection | "The intersection is where both lines meet and share the same coordinates." | "At three visits, both plans cost $12. That's why both lines pass through (3, 12). The 3 counts visits. The 12 is the price." |
| Feedback on 25° | "Remember to apply the law of reflection." | "The 25° is measured from the mirror. Start at the normal instead. The mirror and the normal make a 90° corner, so the gap from the ray to the normal is 90° − 25° = 65°." |

What the strong lines share: real numbers from the case on screen, the reason tied to the exact line or label, each quantity named for what it means, no announcement and no praise.
