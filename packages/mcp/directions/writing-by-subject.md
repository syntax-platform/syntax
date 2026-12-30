<!--
The subject layer of the writing repertoire: corrections that hold for every course of one subject and for no other.
teach.ts hands out only the course's own section, after the general layer in writing.md. Each correction is a principle,
its reason, and the weak line it came from beside a strong one. The pairs are from more than one language or topic, so
the model learns the move and not the wording. Where each came from and how it was tested: plan/authoring/
WRITING-TECHNIQUES.md. A correction that holds for one language or topic only goes in that topic's file in topics/, and
only when a lesson has shown the need.
-->

## code

- **Put code in code font wherever it stands: a sentence, a choice, a hint.** Code in plain letters reads as English. Weak: "if runs the lines inside its braces." or a choice that reads System.out.println(4 + 5); in plain letters. Strong: "An `if` statement runs the lines inside its braces." and the choice `System.out.println(4 + 5);`.
- **Keep a whole line of code out of a sentence.** Its own `;` or `:` breaks the sentence. Show it in a box above, or refer to it by the name it makes. Weak: "The 4 comes from int tickets = 4; and the 12 from int price = tickets * 3;" Strong: "The 4 comes from `tickets`, and the 12 is `price`, which is `tickets * 3`."
- **Call each symbol by its name, and show it the first time.** The learner has to find it on the keyboard and in error messages such as `')' expected`. Weak: "`println` prints what is in its brackets." Strong: "`println` prints what is between its parentheses `( )`." Likewise curly braces `{ }` and square brackets `[ ]`.
- **Name what a program does with the language's own verb.** Programs print, store and return; the learner needs those words to read any other code. Weak: "What appears on the screen?" / "The = sign means put." Strong: "What does the program print?" / "`=` stores 4 in `tickets`."
- **Say "line of code" and "line of output", and quote an output line whole.** The learner cannot tell which you mean from one word in it. Weak: "What number does the line Price: show?" Strong: "What number does the program print after `Price: `?"
- **Keep the language's symbols out of everyday arithmetic.** Once `=` means "store", "price = 2 * 3 = 6" in a sentence reads as code that is wrong. Weak: "price = 9 * 3 = 27." Strong: "`price` is 9 × 3, which is 27."
- **A person or the language does the work, never the code or the punctuation.** The learner copies who acts. Weak: "Brackets work out a sum first." / "This is the line that prints." Strong: "Python works out what is inside `( )` first." / "You print with `print()`."
- **Show what a program prints right under it, on the same page.** The learner matches each line of output to the line of code that made it. Weak: the program on one page, and "When this program runs, the output is:" on the next. Strong: the program, then "It prints:" and the output, together.
- **Show an error message as the language prints it, in a box, and say what it means in general.** The same message has other causes, and the learner will meet them. Weak: "`cannot find symbol` means the text is missing its quotes." Strong: "`cannot find symbol` means Java found a name it does not know. Here, it is a word that should be text in quotes."

## maths

- **Show the general form first, then match each letter to its number.** A letter introduced on its own has nothing to stand for. Weak: "12 is the rate. It is the slope $m$.", with no $C = mx + b$ in sight. Strong: "A plan's cost is $C = mx + b$. In $C = 12x + 25$, $m = 12$ and $b = 25$."
- **Say what each letter stands for, with its unit, where it first appears.** A letter without a meaning is a puzzle. Weak: "Solve $12x + 25 = 73$." Strong: "Let $x$ be the number of months and $C$ the cost in dollars. Solve $12x + 25 = 73$."
- **Write each kind of quantity one way all through.** Mixed forms look like different quantities. Weak: "$\$40$", then "40 dollars", then "$40$". Strong: "$\$40$" every time.
- **Name the operation before the line it makes.** The learner learns what to do, not only what came out. Weak: "$35 = 7x + 7$". Strong: "Subtract $5x$ from both sides: $35 = 7x + 7$."
- **Put the answer back into the question.** It shows the answer fits, and it is the habit that catches mistakes. Weak: "So $x = 4$." Strong: "So $x = 4$. Check: $5(4) + 35 = 55$ and $12(4) + 7 = 55$."

## science

- **Show the diagram the question is about, on the question's page.** A diagram told in words is a puzzle about words. Weak: "In the diagram, a ray comes in from the upper left, touches the mirror at P and leaves toward the upper right.", with no diagram. Strong: the diagram, then "Which ray is the incident ray?"
- **Give every measurement its unit and what it is measured from.** An angle or a distance means nothing without its reference. Weak: "The gray 30° is to the mirror." Strong: "The gray angle, 30°, is measured from the mirror."
- **Keep what was seen apart from why it happens.** A learner has to know which part they could check. Weak: "The ray bends because light slows down." Strong: "The ray bends towards the normal. That is what we see. The reason is that light slows down in water."
