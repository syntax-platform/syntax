---
subject: code
topics: java\s*script|typescript|\b[jt]s\b|node
---

# JavaScript

Lesson 1 is the opening: what JavaScript is, what this course will teach, then one print. It is not a lesson named Printing Text. A five-lesson ticket machine then stores a value, calculates a total, checks with if and else, and ends on the whole machine. Templates, comparisons and the rest wait in later, in this order.

Syntax runs this one, so the learner runs real code from the first lesson on. W3Schools has a page for each of these under "JavaScript".

One new thing a lesson. A ticket machine grows through part 1: each lesson adds the line it teaches, and a line that is not needed yet waits. The main page is read-code. End each lesson with a write-code page. There they write or change one to three lines of the machine, and running it shows what it prints. On the first print, `code` is empty. After that, earlier lines stand in `code`. The values they do not write stand in `above`, and a test puts others in with `when`, so the program has to work for all of them. Until they write a function, tests use `prints`, because there is no function to call yet. A lesson that has not taught `if` must not use it.

## Part 1: First programs
1. Printing Text. `console.log("Welcome!")`, quotes round text. Common mistake: forgetting the quotes. (JS Output)
2. Storing Values in Variables. `let film = "Up"`, print it, change it. Common mistake: `film` against `"film"`, and a second `let` to change it. (JS Let)
3. Calculating a Total. `let total = price * seats`. Common mistake: a total does not follow when the price changes later. (JS Arithmetic)
4. Putting Values in a Sentence. They guess what `"You pay total"` prints, and only then meet `${total}` between backticks. Common mistake: ordinary quotes print `${total}` as it stands. (JS String Templates)
5. Comparing Numbers. `age < 12` is `true` or `false`, then `>=`. Common mistake: 12 is not less than 12. (JS Comparisons)
6. If and Else. `if` and `else` with their braces. First they guess what a finished one prints for a child and for an adult; they write one after that. Common mistake: a line after the braces always runs. (JS If Else)
7. Checking if Two Things Are Equal. `===`, and `else if` for a third price. Common mistake: `=` stores, `===` asks. (JS Comparisons)
8. Writing a Function. `function priceFor(age)`, its `return`, and calling it twice. Common mistake: no `return` gives `undefined`. (JS Functions)
9. Building the Ticket Machine. Every line so far, put together and run by the learner.

The last lesson of a course, short or long, is the whole program with every line met so far, in the learner's hands: they order it, mend it, then write the missing lines and run it.

## Part 2: Many things
1. Arrays. `const`, and arrays: read, `push`, counting from 0. (JS Arrays)
2. Looping Over an Array. `for` and `for...of`. (JS For Of)
3. While Loops. `while` and the line that ends it. (JS While)
4. Arrow Functions. Arrow functions. (JS Arrow Function)
5. Changing Every Item. `map`. Common mistake: no `return` inside braces. (JS Array Iteration)
6. Filtering an Array. `filter`, then `find`. (JS Array Iteration)
7. Objects. Objects: names and values. (JS Objects)

## Part 3: A real page
1. Changing Text on a Page. `querySelector`, `textContent`. (JS HTML DOM)
2. Responding to Clicks. `addEventListener`. Common mistake: `run()` for `run`. (JS DOM EventListener)
3. Waiting for a Result. Promises, `async`, `await`. (JS Async)
4. Getting Data From the Web. `fetch` and JSON. (JS Fetch API)
