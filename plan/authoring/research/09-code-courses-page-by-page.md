# How strong beginner code courses introduce ideas, page by page

**How this was read (2026-12-30):** a fetch tool that returns short exact excerpts. "..." marks a cut. Punctuation may differ slightly from the page.
**Not read:**
- freeCodeCamp's own lesson pages (they load with JavaScript and returned only the site tagline)
- freeCodeCamp's GitHub workshop-step files (the fetch service hit its limit three times)
- any freeCodeCamp lecture body
- Codecademy lesson text (needs a login; only its cheatsheet was read)
- Python for Everybody

## 1. W3Schools Java

| Page | Headings | First sentence does | Sentences before 1st box | Output shown |
|---|---|---|---|---|
| Get Started | Get Started With Java / Java Install / Java Quickstart | Orients: "At W3Schools, you can try Java without installing anything." | 2 | "Result:", "The output should read:" |
| Output | Print Text / Double Quotes / The Print() Method | Links back: "You learned from the previous chapter that you can use the `println()` method to output values or print text" | 1 | yes |
| Output Numbers | Print Numbers | Extends: "You can also use the println() method to print numbers." | 2 | yes |
| Comments | Single-line / Multi-line / Single or multi-line comments? | Defines: "Comments can be used to explain Java code, and to make it more readable." | 5 | n/a |
| Variables | Declaring (Creating) Variables / Syntax / Final Variables / Other Types | Defines: "Variables are containers for storing data values." | ~10 (a list of types and 3 steps) | yes |
| Data Types | Java Data Types / Primitive Data Types / You Cannot Change the Type | Links back: "As explained in the previous chapter, a variable in Java must be a specified data type:" | 1 | yes |
| Operators | Java Operators | Defines: "Operators are used to perform operations on variables and values." | 2 | yes |
| If...Else | Conditions and If Statements / The if Statement / Syntax / Example explained / Using Boolean Variables / If Without Braces / Potential Problem / The Safe Way | Defines, then a real-life frame: "Think of it like real life: If it rains, take an umbrella. Otherwise, do nothing." | 4 | mostly no; "Output:" once |
| Methods | Create a Method / Example Explained / Call a Method | Defines: "A method is a block of code which only runs when it is called." | 8 | `// Outputs "I just got executed!"` |
| Method Parameters | Parameters and Arguments / Multiple Parameters / A Method with If...Else | Defines: "Information can be passed to methods as a parameter." | 6 | `//` comments |
| Return | Return Values / Practical Example | Links back: "In the previous page, we used the void keyword in all examples..." | 2 | "// Outputs 8 (5 + 3)" |

Sources: https://www.w3schools.com/JAVA/java_getstarted.asp · https://www.w3schools.com/java/java_syntax.asp · https://www.w3schools.com/java/java_output.asp · https://www.w3schools.com/Java/java_output_numbers.asp · https://www.w3schools.com/java/java_comments.asp · https://www.w3schools.com/java/java_variables.asp · https://www.w3schools.com/java/java_data_types.asp · https://www.w3schools.com/java/java_operators.asp · https://www.w3schools.com/java/java_conditions.asp · https://www.w3schools.com/java/java_methods.asp · https://www.w3schools.com/Java/java_methods_param.asp · https://www.w3schools.com/Java/java_methods_return.asp

**Patterns**

- **The code box is led in by one sentence ending in a colon.** For example: "You can add as many `println()` methods as you want. Note that it will add a new line for each method:" and "A method can also be called multiple times:". Most boxes sit under a bare "Example" H3, with no prose of their own.
- **Output sits inside the code as a comment** (`// Outputs ...`), not in a separate panel.
- **The error is shown on purpose.** For example: "If you forget the double quotes, an error occurs:". The If...Else page has sections called "Potential Problem" and then "The Safe Way", which ends "Always using braces makes your code clearer, easier to read, and prevents subtle bugs."
- **Ideas held back are named, with where they will come.** For example:
  - "Don't worry if you don't understand the code above - we will discuss it in detail in later chapters." (Get Started)
  - "You will learn more about return values later in this chapter" (Methods)
  - "(you will learn more about these in a later chapter)" (Data Types)
- **Pages hand on to the next one.** For example: "In the next chapter, Method Parameters, you will learn how to pass data (parameters) into a method."
- **Pages say what they will leave out.** For example: "In this tutorial, we will only use `println()` as it makes the code output easier to read."
- **Syntax comes as a template, then a filled-in example.** "Here's the basic syntax:" is followed by `type variableName = value;` and then "Create a variable called name of type String and assign it the value "John"." After a box, "Example explained" walks through it: "In the example above we use two variables, x and y, to test whether x is greater than y".
- **Practice lives off the lesson page.** Every box has "Try it Yourself »", an editable copy. Lesson pages contain no exercise. There are two kinds of practice elsewhere:
  - **Exercises:** "a mix of "multiple choice" and "fill in the blanks" questions", "between 3 and 9 questions in each category", and "The answer can be found in the corresponding tutorial chapter." (https://www.w3schools.com/java/java_exercises.asp)
  - **Code challenges:** these are bare. For example, "Challenge: Print Name and Age" says only "Test your understanding of Java Output by completing a small coding challenge." It is checked by pressing "Check Code" (https://www.w3schools.com/java/java_challenges_output.asp). Another is "Create a Welcome Message to a User" (https://www.w3schools.com/Java/java_challenges_methods_param.asp).

**How methods are staged (one page each)**

1. **Methods:** how to declare one and how to call it. It names `static` and `void` but holds them back ("returns no value", return comes "later in this chapter"). The example method takes no parameters and is called three times to show reuse.
2. **Parameters:** parameter and argument, then several parameters ("the method call must have the same number of arguments as there are parameters"), then if/else inside a method. That is one new idea plus one combination with something already known.
3. **Return:** opens from the gap the last page left ("we used the void keyword in all examples..."). It shows return with one parameter, then two, then storing the result ("recommended, as it is easier to read and maintain"), then "a simple and fun "game example"".

**Rule seen:** one new concept per page and one new piece per heading. Each page's first example is the last page's example with one thing changed.

## 2. freeCodeCamp (JavaScript v9 / full stack)

**Lesson types** (https://www.freecodecamp.org/news/freecodecamp-turns-10-major-curriculum-updates):
- Workshops: "Interactive step-by-step coding courses".
- Lectures: "Short videos covering computer science concepts, with multiple choice questions to check your comprehension."
- Labs: "Projects where you start with a blank editor and a test suite". The article adds: "we'll drop you into the 'blank canvas' style coding labs much earlier."

**Workshop steps (Build a Greeting Bot)**

- **Step 1 in full** (https://forum.freecodecamp.org/t/build-a-greeting-bot-step-1/800673). Its shape is: project frame → this step's goal → link back to the lecture → example → one instruction → pitfall.
  - "In this workshop you will learn how to work with JavaScript fundamentals by building a greeting bot."
  - "In this first step, you will want to output a message to the console from the greeting bot."
  - "Remember that you learned about console.log() and strings in previous lessons."
  - "Here is a reminder of how to use console.log() with strings:" [example]
  - "Add a console.log() statement that outputs the string "Hi there!" to the console."
  - "Don't forget your quotes around..."
- **Step 7** (https://forum.freecodecamp.org/t/build-a-greeting-bot-step-7/790492): imperative, 1 to 3 sentences, with exact names.
  - "Create a variable called `botIntroduction`."
  - "Then use string concatenation with the `+` operator to join the string `"My name is "` followed by the `bot` variable followed by a period (`.`)."
- **Step 5** (https://forum.freecodecamp.org/t/build-a-greeting-bot-step-5/780206): a forum helper tells someone who copied the example line: "You were not asked to write this. It's just an example." So steps also teach small conventions (camelCase) through an example that is not the task. Learners do copy these by mistake.
- **Last step** (https://forum.freecodecamp.org/t/build-a-greeting-bot-step-15/794333): "For the final step, you will log the bot's message of..." and then "And with that, your greeting bot is complete!"

**Where theory sits:** in a lecture before the workshop. The workshop reminds rather than teaches. Lecture body: **not read**. One quiz line, seen via the forum: "Which of these is not a rule for naming variables?" (https://forum.freecodecamp.org/t/understanding-variables-and-data-types-how-do-you-declare-variables-and-what-are-naming-conventions-to-name-variables/799446.md)

**Lab: Build a JavaScript Trivia Bot** (https://github.com/freeCodeCamp/freeCodeCamp/blob/main/curriculum/challenges/english/blocks/lab-javascript-trivia-bot/66ed41f912d0bb1dc62da5dd.md)

- It opens: "Fulfill the user stories below and get all the tests to pass to complete the lab."
- It has 11 stories, each starting "You should...". For example: "You should create three variables: `botName`, `botLocation`, and `favoriteLanguage`..." and "You should use `let` to create a `codingFact` variable and assign it a string that is a fun fact about the bot's favorite programming language, using the `favoriteLanguage` variable."
- **The structure and the sentence templates are fixed. The values are the learner's:** the bot's name, location and language, and three facts.

**Rules for writing labs** (https://contribute.freecodecamp.org/how-to-work-on-labs/)

- Labs "reinforce previously learned concepts through independent problem solving".
- A story must be "Specific: It describes one clear, testable behavior".
- It gives the outcome "without walking through the solution".
- "Any reasonable reader should interpret it the same way."
- "Every tested requirement must appear in the user stories."
- On testable wording: "Make a navbar." is too vague; "You should have a `nav` element that contains at least three links." is testable.
- "Keep demos for introductory labs simpler to avoid overwhelming campers."

## 3. boot.dev, Learn Python for Beginners

15 chapters and 167 lessons. CH1 has 11 lessons and CH3 Functions has 17 (https://www.boot.dev/courses/learn-python-beginners).

- **Lesson 1, about 77 words** (https://www.boot.dev/lessons/78b4646f-85aa-42c7-ba46-faec2f0902a9): "In this course you'll build features for a text-based RPG called "Fantasy Quest."" Its assignment is only button presses: "Press the `▶ Run` button to run the code I wrote for you."
- **Lesson 6, "Syntax Errors", about 98 words** (https://www.boot.dev/lessons/366f2438-8f95-4f24-a55c-156a4544b83e). It defines the term in one line, shows a broken example, then gives the story and the task:
  - ""Syntax" is jargon for "valid code that the computer can understand.""
  - Broken example: `print("hello world')`, with "It has mismatched quotes around the string `hello world`."
  - "There's a bug in our game, and our players are *distraught*."
  - Task: "Find the syntax error in the code editor, and fix it."
- **Lesson 8** (https://www.boot.dev/lessons/142c8a73-5ede-49a6-9460-563890646023) builds a habit: "There is no penalty for running your code." and "So don't submit code without running it first!"
- **Every assignment has the same shape: story → exact instruction → limit.**
  - Story: "Fantasy Quest's greeting function works, but its return type hint is wrong."
  - Instruction: "Fix the return type hint on `get_greeting` by changing it to `str`."
  - Limit: "Don't change the function body."
  - (https://www.boot.dev/lessons/4f3275ab-8789-4b33-8f27-a5753821b59f)
- **CH3 lesson 11** (https://www.boot.dev/lessons/3c5fe40f-41e3-4d7e-a035-be67c8d83536) spells out inputs and outputs: "Complete the `become_warrior` function. It accepts 2 inputs:..." It then gives a concrete value: "Assuming `full_name` is "Frodo Baggins", the title would be:". It holds an idea back too: "More on that later when we talk about scope."
- **Observe before fixing:** "Run the code (don't *submit* the code). Notice the things that are amiss with the output." (https://www.boot.dev/lessons/e4fac74c-9d67-41ad-a85c-c579cb3ad76f)

## 4. Codecademy (cheatsheet only)

Every section opens with a definition or a rule (https://www.codecademy.com/learn/introduction-to-android-and-java/modules/learn-java-hello-world/cheatsheet). For example:
- "A class represents a single concept."
- "Comments are bits of text that are ignored by the compiler."

This is a reference layer, not the teaching itself.

## 5. Exercism Java "Lasagna"

Read from a mirror: https://gitea.it/gicorada/java-exercism-exercises/blame/branch/master/lasagna/README.md

- **The introduction comes first and explains.** For example: "A function within a class is referred to as a _method_."
- **Then the story:** "In this exercise you're going to write some code to help you cook a brilliant lasagna from your favorite cooking book."
- **Then 4 numbered tasks.** Each heading says what to make, and each gives an example call:
  - Heading: "1. Define the expected oven time in minutes"
  - Task: "Define the `expectedMinutesInOven()` method that does not take any parameters and returns how many minutes the lasagna should be in the oven."
  - Example call: `lasagna.remainingMinutesInOven(30);`
- **Parameters grow one step at a time:** 0, then 1, then 1, then 2. Task 4 reuses tasks 2 and 3.
- **Hints are kept apart:** "try and solve it without using those first :)"

**Rules for authors** (https://exercism.org/docs/building/tracks/concept-exercises)
- The introduction "should give the student just enough context to figure out the solution themselves".
- "Only use language features introduced by the exercise or its prerequisites".
- Exercises are "named after their story/theme, *not* after their concept(s)".
- Hints must not "spell out the solution."

## 6. CS50P Lecture 0 notes (https://cs50.harvard.edu/python/notes/0)

- **Names come after use.** For example: "`input` is a function that takes a prompt as an argument." The notes name parameters before `def` appears: "Parameters, therefore, are arguments that can be taken by a function."
- **Order:** calling built-ins → `def hello()` with no parameters → add a parameter `to` → a default value → `main()` → "Returning Values" as its own section. That section names return after showing it: "This "passing back" of a value we call a `return` value."
- **Sections open with why:** "Wouldn't it be nice to create our own functions?"
- **Errors are shown on purpose:** "Attempting to run this code, your interpreter will throw an error."
- **The learner is invited to try:** "Test out your code yourself."

---

## A. Teaching moves

| Move | Who uses it | Why it works | Exemplar |
|---|---|---|---|
| **Run it first:** working code before any explanation | boot.dev L1; W3S Get Started; PRIMM | Something works before the learner is asked anything. Code that is "not mine" avoids the fear of a blank editor | "Press the `▶ Run` button to run the code I wrote for you." (boot.dev) |
| **Permission to not understand yet** | W3S; boot.dev | Boilerplate can be ignored without worry | "Don't worry if you don't understand the code above..." (W3S) |
| **One idea per heading** | W3S | Each box differs from the last in one thing | "Parameters and Arguments / Multiple Parameters / A Method with If...Else" |
| **Link back, then extend** | W3S; fCC | The new idea is the difference from the old one | "In the previous page, we used the void keyword..." |
| **Name after use** | CS50P; boot.dev | The term attaches to something already done | "This "passing back" of a value we call a `return` value." |
| **Define first** (the opposite move) | W3S most pages; Codecademy; Exercism | Fast to scan, and good as reference | "A method is a block of code which only runs when it is called." |
| **Show the error** | W3S; boot.dev; CS50P | Builds a picture of what goes wrong, plus the habit that avoids it | "If you forget the double quotes, an error occurs:" |
| **Fixing a bug is the task** | boot.dev | Reading practice with a small, clear goal | "Find the syntax error in the code editor, and fix it." |
| **Predict, then run** | PRIMM; boot.dev ("Notice the things that are amiss") | The learner commits to a model before seeing the result | "Students discuss a program and predict what it might do." (https://static.teachcomputing.org/pedagogy/QR11-PRIMM.pdf) |
| **Try it:** an editable copy of every example | W3S | Tinkering costs nothing | "Try it Yourself »" |
| **Reminder plus example inside the step** | fCC | No need to look back. Risk: the example gets copied | "Here is a reminder of how to use console.log() with strings:" |
| **Story frame** | boot.dev; fCC; Exercism | Gives purpose. Small tasks add up to something | "...a text-based RPG called "Fantasy Quest."" |
| **Exact instruction plus a limit** | boot.dev; fCC; Exercism | Removes ambiguity so tests can check it | "Don't change the function body." |
| **Parsons / pick the pieces** | boot.dev on phones ("pick the missing pieces"); research | Helps learners with low confidence | "those who received scaffolding achieved significantly higher practice performance and in-practice problem-solving efficiency" (https://par.nsf.gov/biblio/10510497) |
| **Multiple-choice / fill-in-the-blank check** | W3S exercises; fCC lecture quizzes | Cheap check of recall | "a mix of "multiple choice" and "fill in the blanks" questions" |
| **Lab with user stories** | fCC | Applying skills alone. Structure is fixed, content is open | "Fulfill the user stories below and get all the tests to pass..." |

## B. Sentence-level patterns

**How a section opens:**
- With a definition: "X is/are..."
- With a link back: "You learned from the previous chapter..."
- With an extension: "You can also..." or "There is also a `print()` method, which is similar to `println()`."
- With a question about why: "Wouldn't it be nice to...?"
- With a story: "There's a bug in our game..."

**How output is introduced:**
- "Result:" and "The output should read:" (W3S Get Started)
- `// Outputs ...` as a comment in the code (W3S)
- "Output:" (W3S If...Else)
- "It *should* produce the following output:" and "Here's an example of how the function is intended to work:" (boot.dev)

**How an idea is held back:** name it, then say when it will come. For example: "You will learn more about X later in this chapter" and "More on that later when we talk about scope."

**How notes and warnings are marked:**
- "Note that..." inline (W3S, never a box)
- "Don't forget your quotes around..." (fCC)
- "Pro tip:" (boot.dev)

## C. New ideas inside a project

- **fCC labs:** never. A lab only reinforces what was taught. New syntax is taught in a lecture; a workshop step reminds, and may teach a small convention by example.
- **Exercism:** new concepts are taught in `introduction.md`, the panel read **just before** the tasks. Nothing outside the exercise and its prerequisites may be used. This is the clearest example of "a side panel right before the project".
- **boot.dev:** one lesson per idea. The project (Fantasy Quest) is the theme of every lesson, not a separate final build.
- **How functions are staged, everywhere:** a call with no parameters first, then parameters, then return.
  - W3S: three pages.
  - CS50P: parameters named before `def`, and return in a later section.
  - Exercism: 0, then 1, then 1, then 2 parameters.

## D. Making the final project the learner's own

- **Fix the structure and free the content.** fCC's trivia bot fixes names and sentence templates, and the learner picks the name, place, language and facts.
- **Each story is one testable behaviour,** worded "You should...", with no walkthrough of the solution.
- **Name the exercise after its theme, not after the concept.**
- **The open extreme:** a W3S challenge is just a title, such as "Create a Welcome Message to a User". That is the most open framing and the hardest to check.

## E. Evidence against "do first, then name"

**What contradicts it:**
- W3Schools usually defines first: Methods, Variables, Comments, Operators and Parameters all open with a definition, and Variables has about 10 sentences before its first box.
- Codecademy's cheatsheet is all definitions.
- Exercism explains in the introduction before any task.
- fCC puts a lecture with a quiz *before* the workshop, which only reminds: "Remember that you learned about console.log() and strings in previous lessons."

**What supports it:**
- CS50P names `input`, argument and return after they are used.
- boot.dev has you run first, then gives a one-line term.
- PRIMM has you predict and run before investigating.

**Reading:** the best courses split it. A short framing line or reminder comes *before* acting, so the learner knows what to try. The full explanation and the proper name come *after* the first success. No course asks a beginner to act with no framing at all; even boot.dev's first lesson says what the Run button does.
