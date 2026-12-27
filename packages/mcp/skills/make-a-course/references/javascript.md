---
subject: code
topics: java\s*script|typescript|\b[jt]s\b|node
---

# JavaScript

Syntax runs this one, so the learner runs real code from the first lesson on. W3Schools has a page for each of these under "JavaScript".

One new thing a lesson. A ticket machine grows through part 1: each lesson adds the line it teaches, and a line that is not needed yet waits. End each lesson with a write-code page. There they write or change one to three lines of the machine, and running it shows what it prints. The values stand in `above`, and a test puts others in with `when`, so the program has to work for all of them. Until lesson 8 its tests use `prints`, because there is no function to call yet.

## Part 1: First programs
1. Make It Talk. `console.log("Welcome!")`, quotes round text. Trap: forgetting the quotes. (JS Output)
2. Give It a Name. `let film = "Up"`, print it, change it. Trap: `film` against `"film"`, and a second `let` to change it. (JS Let)
3. Add It Up. `let total = price * seats`. Trap: a total does not follow when the price changes later. (JS Arithmetic)
4. Say It in a Sentence. They guess what `"You pay total"` prints, and only then meet `${total}` between backticks. Trap: ordinary quotes print `${total}` as it stands. (JS String Templates)
5. Is It True? `age < 12` is `true` or `false`, then `>=`. Trap: 12 is not less than 12. (JS Comparisons)
6. Decide. `if` and `else` with their braces. First they guess what a finished one prints for a child and for an adult; they write one after that. Trap: a line after the braces always runs. (JS If Else)
7. Is It the Same? `===`, and `else if` for a third price. Trap: `=` stores, `===` asks. (JS Comparisons)
8. Name Your Code. `function priceFor(age)`, its `return`, and calling it twice. Trap: no `return` gives `undefined`. (JS Functions)
9. The Whole Machine. Every line so far, put together and run by the learner.

The last lesson of a course, short or long, is the whole program with every line met so far, in the learner's hands: they order it, mend it, then write the missing lines and run it.

## Part 2: Many things
1. Hold Many. `const`, and arrays: read, `push`, counting from 0. (JS Arrays)
2. Go Through Them. `for` and `for...of`. (JS For Of)
3. Repeat While. `while` and the line that ends it. (JS While)
4. Short Functions. Arrow functions. (JS Arrow Function)
5. Change Every One. `map`. Trap: no `return` inside braces. (JS Array Iteration)
6. Keep Some. `filter`, then `find`. (JS Array Iteration)
7. Describe a Thing. Objects: names and values. (JS Objects)

## Part 3: A real page
1. Find It on the Page. `querySelector`, `textContent`. (JS HTML DOM)
2. Answer a Click. `addEventListener`. Trap: `run()` for `run`. (JS DOM EventListener)
3. Wait for It. Promises, `async`, `await`. (JS Async)
4. Ask Another Computer. `fetch` and JSON. (JS Fetch API)
