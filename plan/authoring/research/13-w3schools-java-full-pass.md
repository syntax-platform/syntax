# W3Schools Java, page by page (second, full pass)

Read on 30 December 2026 through a page reader (the site can't be downloaded from here), so sentence lengths are estimates. Quotes are short and marked. Three helpers each took one part of the tutorial: A is Intro to Type Casting, B is Operators to Switch, C is Loops to Recursion plus the practice formats. Each part ends with its synthesis.


---

## W3Schools Java tutorial, part A: how the pages are written

Scope: Intro, Get Started, Syntax (+ Statements, + Syntax Code Challenge), Output (+ Print Numbers, + Output Code Challenge), Comments, Variables (+ Print Variables, Multiple Variables, Identifiers, Constants/final, Real-Life Examples, + Variables Code Challenge), Data Types (+ Numbers, Booleans, Characters, Real-Life Example, Non-primitive Types, var, + Data Types Code Challenge), Type Casting.

Method: each page was read through WebFetch (several passes per page, asking for structure, lead-ins, term introductions, prerequisites and exercises). Raw HTML could not be downloaded (host blocked for direct download), so word counts are approximate. All descriptions below are in our own words. Quotes are marked "Q:" and kept to 15 words or fewer. Nothing here should be copied into our course.

Page URLs (all under https://www.w3schools.com/java/): java_intro.asp, java_getstarted.asp, java_syntax.asp, java_statements.asp, java_challenges_syntax.asp, java_output.asp, java_output_numbers.asp, java_challenges_output.asp, java_comments.asp, java_variables.asp, java_variables_print.asp, java_variables_multiple.asp, java_variables_identifiers.asp, java_variables_final.asp, java_variables_reallife.asp, java_challenges_variables.asp, java_data_types.asp, java_data_types_numbers.asp, java_data_types_boolean.asp, java_data_types_characters.asp, java_data_types_reallife.asp, java_data_types_non-prim.asp, java_var.asp, java_challenges_data_types.asp, java_type_casting.asp.

Important general finding about exercises: none of these lesson pages contains an in-page question, quiz or exercise in the text that a fetch can read. Practice lives elsewhere: (a) a "Try it Yourself" button under almost every code box that opens the example in an online editor with no task attached; (b) a separate "Code Challenge" page after Syntax, Output, Variables and Data Types; (c) a separate Exercises section (5 to 7 questions per topic, "multiple choice and fill in the blanks"), whose questions are loaded by script and could not be read. So W3Schools separates explanation from testing almost completely.

---

## 1. Java Intro (java_intro.asp)

**1. Order of ideas**
- H1 title, then Previous / Next.
- "What is Java?": one-sentence definition with birth year and a popularity fact; second sentence names the owner; then a lead-in and a bulleted list of seven uses (fragments: mobile, desktop, web, servers, games, databases...).
- "Why Use Java?": eight one-line benefit bullets (platforms, popularity, jobs, easy to learn, free, secure, community, close to C++/C#), last one links to other tutorials.
- "Java Example": one lead-in sentence, a complete program (class, main, a String variable holding a first name, a print that joins a greeting to it), then the printed result, then Try it.
- "Get Started": two short paragraphs promising the course needs no prior experience and should be read in order; a button to the next chapter.
- "Video": link only.

**2. Sentence shape**
- Very short: 6 to 12 words is typical. Definitions use "X is a ..." / "It is ...".
- Lists are noun-phrase fragments, no verbs.
- Lead-in into the code: a claim about what Java is used for, then a colon. Q: "like saying hello to a user:"
- Output shown as a separate "Result" line under the code.
- About 6 sentences plus two lists before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes nothing; teaches only what Java is and why to learn it.
- Uses before teaching: class, main signature, String variable, `+` joining, println. None is explained here or promised later on this page. The reader is meant to just look.

**4. Questions / exercises**: none. Try it only.

**5. Example topic**: greeting a person by a stored first name.

**6. Why it reads smoothly**
- Every paragraph answers one heading-question ("What is", "Why use").
- Facts, not persuasion essays; each bullet is one claim.
- The code example is chosen to look friendly (a greeting), and the result appears immediately below it, so the reader sees cause and effect without reading code.
- Q: "You don't need any prior programming experience." Reassurance placed right before the first real chapter.

**7. Weaknesses**
- "Why use Java" is a list of marketing claims with no evidence or comparison.
- The example code is a wall of unexplained ritual for a true beginner; nothing tells them which line does the greeting.
- Ends on a video link rather than on a clear "what you will do next".

---

## 2. Get Started (java_getstarted.asp)

**1. Order of ideas**
- "Get Started With Java": one sentence: you can try Java in the browser; one sentence: the editor shows code and result side by side; Hello World code box; output box; Try it; one sentence: this editor is used throughout.
- "Java Install": switches to the reader's own computer; notes Java may already be installed; tells Windows users how to check (search or command prompt); command box with the version command; lead-in + sample version output; where to download if missing; a note box saying the tutorial uses a plain text editor, and that IDEs exist (three named).
- "Java Quickstart": rule that the class name must match the file name; create a file in a text editor; lead-in + Hello World code; a reassurance that you need not understand the code yet; save, open the command prompt, type the compile command (command box); explanation that compiling reports errors, then the run command (command box); lead-in + output box; Try it; bold congratulation line.
- "Video": link only.

**2. Sentence shape**
- One sentence per paragraph almost everywhere; 7 to 26 words.
- Instructions are imperative and sequential: do X, then Y.
- New terms are glossed in parentheses right after first use (a program name, an example editor).
- Lead-ins before command and output boxes are short and predictive. Q: "The output should read:" ; Q: "you will see something like this (depending on version):"
- Two sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes Windows, ability to use a command prompt and navigate to a folder.
- Teaches: browser editor, checking Java version, the save / compile / run cycle, class-name-equals-file-name rule.
- Used before taught: compile vs run is never explained as a concept; JDK vs JRE never mentioned; PATH never mentioned; the whole Hello World program is deferred ("we will discuss it in detail in later chapters").

**4. Questions / exercises**: none. Try it only (three links).

**5. Example topic**: Hello World; a version check.

**6. Why it reads smoothly**
- It is a recipe: numbered-in-spirit steps, each a single action, each followed by what you will see.
- Every command box is followed by expected output, so the reader can check they are on track.
- Explicit permission to not understand yet removes anxiety.
- A small reward at the end (congratulations on the first program).

**7. Weaknesses**
- Windows-only; macOS/Linux readers are left on their own; installation is just "go to oracle.com".
- No troubleshooting at all (what if `javac` is "not recognized"?) — the most common real failure for beginners.
- The two commands are never explained (what a .class file is, why two steps).
- Two different Hello Worlds paths (browser vs local) can confuse: which one should I do?

---

## 3. Syntax (java_syntax.asp)

**1. Order of ideas**
- "Java Syntax": one sentence linking back to the file made on the previous page; full Hello World code box; Try it.
- "Example explained": every line of code must be inside a class; class names should start with uppercase; our class is called Main. Note box: case sensitivity, with a two-name contrast. Paragraph: file name must match the class name, plus the consequence (error). Paragraph: how to save the file, link back to install chapter, lead-in to output; output box.
- "The main Method": main is required; it is where the program starts; code box showing only the signature line; anything inside it runs; you need not understand public/static/void yet; repeat that main is the starting point.
- "System.out.println()": one sentence on what println does; code box (main body only); note box on curly braces = block of code; a plain-English reading of the whole statement; lead-in to a three-bullet breakdown (System = built-in class, out = short for output, println = method, short for print line); closing reminder about semicolons.
- "Video": link only.

**2. Sentence shape**
- 4 to 27 words; most 8 to 14. Subject is usually the code element ("The main() method is ...", "Every line ...").
- Terms are introduced by role: Q: "main() is the starting point of every Java program." Abbreviation glosses: "short for ...".
- Lead-ins end in a colon and say what the code is about to show. Q: "It is where the program starts running:"
- Only one sentence before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes the reader ran Hello World on Get Started.
- Teaches: class wrapper, class-name convention, case sensitivity, file/class match, main as entry point, braces as blocks, println anatomy, semicolon rule.
- Used before taught: the code box comes first and is explained after (deliberate show-then-explain). Never explained at all: `String[] args`; public/static/void (deferred); "statement" (used as a rule, defined only on the next page).

**4. Questions / exercises**: none on page. Syntax Code Challenge page afterwards titled "Create a Simple Java Program": no task text, no expected output, no hints visible; only a Check Code button that compiles and runs.

**5. Example topic**: Hello World only.

**6. Why it reads smoothly**
- Show the whole thing first, then walk down it in the order the eye meets it (class, main, println).
- Each heading names exactly one code element, so the headings double as a map of the program.
- Explicit deferral sentences keep the reader moving instead of stuck.
- The "think of it as a single command" framing (println) reduces three unknown words to one idea before breaking it apart.

**7. Weaknesses**
- No line-by-line walk-through with line numbers; the reader has to match prose to code.
- The page says the file "must" match the class but doesn't show the error that results.
- `String[] args` is silently skipped; curious readers notice.
- The challenge page gives no goal, so it cannot teach.

---

## 3b. Statements (java_statements.asp)

**1. Order of ideas**
- "Statements": define a program as a list of instructions; name those instructions statements; lead-in; one println statement; rule: statements end with a semicolon; lead-in warning; same statement without semicolon; output box showing the compiler's error; tip box comparing statements to English sentences ending with a full stop.
- "Many Statements": most programs have many; lead-in: they run one by one in order; three-println code box.
- "Example explained": a numbered list restating the three lines, then a sentence each on running order; closing: more on statements later, reminder about semicolons.

**2. Sentence shape**
- 6 to 18 words. Classic define-by-naming: "these instructions are called statements".
- Lead-ins state consequence before the code ("if you forget ..., an error occurs" pattern).
- Three sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Teaches statement, semicolon, sequential execution.
- Uses "compiler" and "executed" without defining them.

**4. Exercises**: none on page.

**5. Example topic**: printing three short lines; a missing-semicolon error.

**6. Why it reads smoothly**
- Correct code, then the same code broken, then the real error text: a tight contrast pair.
- A single everyday analogy (sentence and full stop) placed in a tip box, not mixed into the definition.
- This is the only page in this block that shows a real error message as output.

**7. Weaknesses**
- The error output is shown without explaining how to read it (line number, caret).
- "Compiler" appears as if known.

---

## 4. Output / Print Text (java_output.asp)

**1. Order of ideas**
- "Print Text": link back ("you learned in the previous chapter") + what println does; code box; note that each println starts a new line; three-line code box.
- "Double Quotes": rule: text must be in double quotes; warning: forgetting them causes an error; correct code; broken code (no error text shown).
- "The Print() Method": print is a sibling of println; the only difference (no newline); code box with two prints; note that a space was added on purpose for readability; statement that the tutorial will use println from now on.
- "Video": link.

**2. Sentence shape**
- 8 to 21 words, one sentence per paragraph.
- Q: "Note that it will add a new line for each method:" (extend-the-previous-idea lead-in).
- New method introduced as a relative of a known one: "There is also a ... method, which is similar to ...". Difference stated as "the only difference is ...".
- One sentence before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes println from Syntax.
- Teaches: multiple printlns, double-quote rule, print vs println.
- Never says the word "string"; calls it "text". System.out not explained again.

**4. Exercises**: none on page. Output Code Challenge "Print Name and Age": no visible specification.

**5. Example topics**: a greeting, three short lines (one about learning Java, one about it being fun), a missing-quotes error, two prints joining on one line.

**6. Why it reads smoothly**
- Contrast is the organising device: println vs print, quotes vs no quotes. Each contrast gets its own H2.
- It tells the reader a convention will be used from now on, which removes a later question.

**7. Weaknesses**
- No output box anywhere: the reader must run code to see the newline difference, which is the whole point.
- The missing-quotes example shows no error, and doesn't say why quotes are needed (text vs code names).
- `print` with a capital P in the heading ("The Print() Method") is inconsistent with the code.

---

## 5. Output Numbers (java_output_numbers.asp)

**1. Order of ideas**
- "Print Numbers": println can print numbers too; contrast: numbers are not in quotes; code box with three numbers; sentence: you can do math inside println; code box addition; code box multiplication (no lead-in).

**2. Sentence shape**
- Three sentences total on the page, each about 10 words. Q: "However, unlike text, we don't put numbers inside double quotes:"
- Two sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes the quotes rule from the previous page.
- Uses `+` and `*` without naming them as operators (operators come many pages later).
- Does not show a number in quotes vs without, nor text + number.

**4. Exercises**: none.

**5. Example topics**: bare integers; one addition; one multiplication.

**6. Why it reads smoothly**
- Extremely small: one idea (numbers need no quotes) and one extension (calculations), each tied to the previous page by contrast.

**7. Weaknesses**
- No output shown; the reader is asked to trust that 3 + 3 prints 6.
- The obvious next question ("what if I put the number in quotes?" / "what about "3" + 3?") is not asked; it is answered several pages later on Print Variables.
- Too thin to stand as a lesson.

---

## 6. Comments (java_comments.asp)

**1. Order of ideas**
- Intro: comments explain code and make it readable; they can also stop code from running while testing.
- "Single-line Comments": syntax (two slashes); everything after them to the end of the line is ignored; lead-in + comment above a line; lead-in + comment at the end of a line.
- "Java Multi-line Comments": syntax (slash-star ... star-slash); everything between is ignored; lead-in + block comment describing the code.
- "Single or multi-line comments?": up to you; short ones use //, long ones use the block.
- "Video".

**2. Sentence shape**
- 7 to 18 words. Rule sentences have the form "[X] start with [syntax]".
- Lead-ins use a fixed frame, varying only the position. Q: "This example uses a single-line comment before a line of code:" (and the same frame for "at the end of a line" and "a multi-line comment").
- Five sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Teaches both comment syntaxes and a usage guideline.
- Mentions "prevent execution" in the intro but never demonstrates commenting code out.

**4. Exercises**: none on page.

**5. Example topics**: placeholder comment text; a block comment that describes the print and adds a joke.

**6. Why it reads smoothly**
- Perfectly parallel structure: the two comment kinds get identical treatment (syntax sentence, "ignored" sentence, lead-in, example).
- The lead-in frame names exactly what to look at in the code (where the comment is).
- Ends with a direct answer to the natural question in the heading ("which one should I use?").

**7. Weaknesses**
- Example comments are content-free ("this is a comment"), so the reader never sees what a GOOD comment says.
- The most practical use (disabling a line to test) is promised and not shown.
- No mention of the classic mistake (unclosed block comment).

---

## 7. Variables (java_variables.asp)

**1. Order of ideas**
- Intro: variables are containers for data values; in Java there are different types; bulleted list of five types (String, int, float, char, boolean), each with what it stores and an example value.
- "Declaring (Creating) Variables": three-step list (choose a type, give a name, optionally assign a value with =); lead-in; syntax template `type variableName = value;`; String example (sentence describing it, then code); int example; declare-now-assign-later example; overwrite example (warning sentence + "change the value" lead-in + code).
- "Final Variables": one long sentence explaining final + code box whose comment marks the reassignment as an error.
- "Other Types": demo of one variable per type; forward link to Data Types.
- "Video".

**2. Sentence shape**
- Short (3 to 18 words) except one 29-word sentence about final.
- Definition by metaphor-free analogy: Q: "Variables are containers for storing data values."
- Lead-ins are often commands in plain words that describe the code exactly. Q: "Change the value of myNum from 15 to 20:" Another type: "Create a variable called X of type Y and assign it the value Z:" i.e. the lead-in reads the code aloud in English.
- Syntax lead-in very short ("here's the basic syntax").
- About four sentences plus the type list before the first code box.

**3. Assumes / teaches / used-before-taught**
- Teaches declare, assign, overwrite, final, and names five types.
- The `=` sign is never named as assignment. `5.99f` suffix unexplained. "keyword" and "error" used without definition. final appears here AND gets its own sub-page later (duplication).

**4. Exercises**: none on page; Variables Code Challenge after the sub-pages ("Print Name and Age with Variables"), no visible spec.

**5. Example topics**: a first name; a number 15 changed to 20; one generic value per type (single letter, true, a greeting word).

**6. Why it reads smoothly**
- The three-step list gives the reader a mental template before the syntax template, and the syntax template before the examples: list -> pattern -> instance.
- Each example adds exactly one new move (store text; store a number; split declaration and assignment; overwrite; forbid overwrite).
- The lead-in sentence is a literal English translation of the code line, so reading prose and code reinforce each other.

**7. Weaknesses**
- The five-type list is front-loaded before the reader knows what a variable is for.
- "Containers" never explains naming or why you would store anything.
- Examples are generic (myNum) and give no reason to use a variable over a literal.
- No output boxes.

---

## 7a. Print Variables (java_variables_print.asp)

**1. Order of ideas**
- "Display Variables": println is often used to show variables; lead-in: use + to join text and a variable; greeting example; + can also join two variables; first+last name example; announcement that + has two meanings; two bullets (joins text = concatenation; adds numbers); sentence that for numbers + is a math operator; x + y example; lead-in to a step trace; three-bullet trace (x is 5, y is 6, prints 11).
- "Mixing Text and Numbers": warning that after a string, numbers are treated as text unless in parentheses; code with two prints and output in comments; bold "Explanation:" with a step-by-step reason and the parentheses fix.

**2. Sentence shape**
- 8 to 20 words. Term introduced inside a parenthesis after a plain description: "joins text (called concatenation)" pattern.
- Lead-ins: Q: "To combine both text and a variable, use the + character:" ; Q: "Without parentheses, Java will treat the numbers as text after the first string:"
- Two sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Teaches concatenation, + as addition, left-to-right evaluation with strings, parentheses fix.
- Uses `//` comments to show output (taught on Comments, OK).
- The trailing spaces inside the text ("Hello ") are used but never pointed out.

**4. Exercises**: none on page.

**5. Example topics**: greeting a stored name; building a full name; adding two small integers; "the sum is" sentence.

**6. Why it reads smoothly**
- This is the best-structured page in the block: claim -> example -> name the concept -> second meaning -> example -> trace -> pitfall -> example -> explanation.
- The step trace (each variable's value, then the result) is a real reasoning model, not just output.
- The pitfall section answers a question the reader would actually hit.

**7. Weaknesses**
- The space-in-the-string detail is invisible; a beginner who leaves it out gets "HelloJohn" and isn't told why.
- The two-meanings idea would be clearer with the bad output shown as an output box rather than a comment.

---

## 7b. Multiple Variables (java_variables_multiple.asp)

**1. Order of ideas**
- "Declare Many Variables": rule: same type, comma-separated list; Q: "Instead of writing:" -> three separate lines; Q: "You can write:" -> one line; note: one line is shorter, but one per line can be easier to read.
- "One Value to Multiple Variables": sentence + code chaining x = y = z = 50.

**2. Sentence shape**
- The Before/After lead-in pair ("Instead of writing:" / "You can write:") is the signature move: 3 words each, the code does the talking.
- Two sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Assumes int and println. Chained assignment shown with no explanation of how it evaluates (right to left).

**4. Exercises**: none.

**5. Example topics**: x, y, z with small numbers; sum printed.

**6. Why it reads smoothly**: minimal prose; the comparison is visual; a balanced style note instead of a rule.

**7. Weaknesses**: letters-only variable names contradict the next page's advice on descriptive names; the chained form is a curiosity with no use case given.

---

## 7c. Identifiers (java_variables_identifiers.asp)

**1. Order of ideas**
- "Identifiers": every variable needs a unique name; such names are called identifiers; short names vs descriptive names (examples); note box recommending descriptive names; code box comparing a descriptive name (labelled good) and a one-letter name (labelled OK but unclear); lead-in to the rules; six rule bullets (allowed characters, must start with a letter, should start lowercase and no spaces, may start with $ or _, case-sensitive, no reserved words).
- "Invalid Identifiers": lead-in + three invalid declarations, each with a comment saying what is wrong.

**2. Sentence shape**
- 6 to 16 words. Define-by-naming: Q: "These unique names are called identifiers."
- Rules are terse one-liners in parallel grammar ("Names can...", "Names must...", "Names should...").
- Four sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Teaches naming rules and the idea of good vs legal names.
- camelCase is shown but never named. "Reserved words" given two examples but no list. `boolean` used before Data Types.
- Contradiction: rule 2 says names must start with a letter, rule 4 says they may start with $ or _. Convention (lowercase start) is mixed into the list of compiler rules.

**4. Exercises**: none.

**5. Example topics**: minutes in an hour; generic short names; invalid names starting with a digit, containing a space, or equal to a type keyword.

**6. Why it reads smoothly**: good-vs-bad pair in one code box with a judgement comment on each line; a bulleted rule list that can be scanned.

**7. Weaknesses**: rules contradict; legal vs recommended not separated; invalid examples show no actual error.

---

## 7d. Constants / final (java_variables_final.asp)

**1. Order of ideas**
- "Constants (final keyword)": use final to stop a value changing; a final variable is a constant (read-only); code: declare, try to change, comment shows the error.
- "When to Use final?": use it for values that should never change; lead-in with two everyday examples; code with two uppercase constants; note: convention is uppercase, not required, helps readability.

**2. Sentence shape**
- 12 to 14 words. Term defined in bold right after the keyword: "becomes a constant, which means ..." pattern.
- Lead-in gives the real-life meaning before the code: "For example, the number of ... or your ..." pattern.
- Two sentences before the first code box.

**3. Assumes / teaches / used-before-taught**
- Repeats what the Variables page already showed.
- The error is written as a code comment, not real compiler output.

**4. Exercises**: none.

**5. Example topics**: minutes in an hour; a birth year.

**6. Why it reads smoothly**: the "When to use?" heading answers the question beginners actually have.

**7. Weaknesses**
- Never says WHY (protect against accidental change, signal intent to readers).
- A birth year is a poor constant example (it differs per person).
- Duplicated content with the Variables page.

---

## 7e. Variables Real-Life Examples (java_variables_reallife.asp)

**1. Order of ideas**
- "Real-Life Examples": tutorial usually uses short names tied to types; here we use fuller names; lead-in; student-record program (declarations block, then labelled print block, with comments marking the two halves).
- "Calculate the Area of a Rectangle": lead-in describing the goal; program with two inputs, a product, and three labelled prints.

**2. Sentence shape**: 21-to-26-word sentences, longer than elsewhere, because they set a scenario. Lead-in frame: "In this example, we have created a program that ..." Q: "we create a program to calculate the area of a rectangle"

**3. Assumes / teaches / used-before-taught**
- Applies: types (float with f, char), concatenation (taught on Print Variables), multiplication (shown, never named, on Output Numbers), declare-then-assign.
- float and char are only listed on Variables; full treatment comes later in Data Types.

**4. Exercises**: none.

**5. Example topics**: a college student's record (name, ID, age, fee, grade letter); rectangle area.

**6. Why it reads smoothly**: comment headers split the program into "store" and "print" halves; labels in the output make the purpose of each variable obvious.

**7. Weaknesses**: no output shown; programs only print, no decision or change; scenario is described, not motivated (why would I want this?).

---

## 8. Data Types (java_data_types.asp)

**1. Order of ideas**
- "Java Data Types": a variable must have a specified data type (links back to Variables); code box: one variable per type with a comment naming each type.
- Two-bullet split: primitive (byte, short, int, long, float, double, boolean, char) vs non-primitive (String, arrays, classes — later).
- "Primitive Data Types": definition (specifies size and type of values); lead-in; 8-row table (type | description; ranges for whole numbers, digit precision for decimals, true/false, single character or ASCII).
- "You Cannot Change the Type": once declared, a variable's type is fixed; code box with two valid lines and two commented-out invalid lines; note: the compiler's strictness prevents mistakes; to switch types you use casting (forward link).
- "Video".

**2. Sentence shape**
- 7 to 24 words; table cells are fragments ("Stores whole numbers from ... to ...").
- Lead-in references the previous chapter, then the code.
- One sentence before the first code box.

**3. Assumes / teaches / used-before-taught**
- Introduces byte, short, long, double for the first time only via the table; bits/bytes never explained; "ASCII" unexplained; `f` suffix unexplained.

**4. Exercises**: none.

**5. Example topics**: one generic value per type; a greeting string.

**6. Why it reads smoothly**: hub page — overview code first, classification second, reference table third, one rule last, with forward links for every deferred topic.

**7. Weaknesses**: the table is a memory dump (huge ranges) with no guidance on which to use; "size" mentioned without explaining bytes; the "cannot change the type" rule is the most useful idea but sits at the bottom.

---

## 8a. Numbers (java_data_types_numbers.asp)

**1. Order of ideas**
- "Numbers": two groups; integer types defined and listed, choice depends on value; floating types defined and listed; int and double are the most used, the rest described for completeness.
- "Integer Types": byte, short, int, long, each = range sentence + (where relevant) when to use + code box. int is called the preferred default; long needs an L.
- "Floating Point Types": use when you need decimals; float and double store fractions, end with f / d; float example; double example; "Use float or double?": precision defined, digit counts compared, double recommended.
- "Scientific Numbers": e means power of 10; code box.

**2. Sentence shape**
- Strict repeated frame for each type. Q: "The short data type can store whole numbers from -32768 to 32767:" The same frame is reused for byte, int, long.
- Recommendations given with a reason in the same sentence ("safer to use double for most calculations" idea).
- Ten sentences before the first code box: the longest preamble in this block.
- Grammar slips ("Integer types stores...").

**3. Assumes / teaches / used-before-taught**: "primitive", "memory" used without explanation; L, f, d suffixes stated as rules with no reason; precision defined but not demonstrated.

**4. Exercises**: none.

**5. Example topics**: arbitrary values of increasing size; two prices-like decimals; two scientific literals.

**6. Why it reads smoothly**: the parallel frame for each type makes the page skimmable and predictable; the "most used" sentence near the top tells the reader what to really remember.

**7. Weaknesses**: the most useful fact (just use int and double) is buried mid-paragraph; no demonstration of overflow or lost precision, so the ranges stay abstract; four near-identical code boxes.

---

## 8b. Booleans (java_data_types_boolean.asp)

**1. Order of ideas**: need for a two-valued type; three everyday pairs (yes/no, on/off, true/false); Java's boolean and its two values; code declaring two booleans and printing them (output as comments); booleans are mostly used for conditional testing; forward link to Booleans and If...Else.

**2. Sentence shape**: two sentences (17 to 19 words) plus a list before the code. Motivation first: "Very often in programming, you will need ..." pattern.

**3. Assumes / teaches**: teaches only the type and its literal values; comparisons are deferred.

**4. Exercises**: none.

**5. Example topics**: whether a language is fun; whether a food is tasty.

**6. Why it reads smoothly**: starts from a need, then the everyday pairs, then the Java name — concrete to abstract.

**7. Weaknesses**: a boolean you set by hand and print has no point; the page cannot show why booleans matter until comparisons exist.

---

## 8c. Characters (java_data_types_characters.asp)

**1. Order of ideas**
- "Characters": char stores one character, in single quotes; code: a grade letter; alternatively use ASCII numbers; code with three numbers that print as letters; tip box linking to an ASCII table.
- "Strings": String stores a sequence of characters (text), in double quotes; code: a greeting; aside: String is so common it is sometimes called a special ninth type; String is non-primitive, refers to an object, has methods; Q: "Don't worry if you don't understand the term 'object' just yet."

**2. Sentence shape**: 10 to 19 words; define-by-purpose ("is used to store ...").

**3. Assumes / used-before-taught**: ASCII never explained; the numbers-to-letters mapping not stated; methods and objects named and deferred.

**4. Exercises**: none.

**5. Example topics**: a school grade letter; three consecutive capital letters by code number; a greeting.

**6. Why it reads smoothly**: single vs double quotes taught by placing char and String next to each other on one page.

**7. Weaknesses**: no output boxes (the ASCII example's whole point is the surprising output); "why single quotes" is never answered.

---

## 8d. Data Types Real-Life Example (java_data_types_reallife.asp)

**1. Order**: one scenario sentence, one code box (create variables of several types, compute a total, print three labelled lines). Nothing else.

**2. Sentence shape**: one 21-word lead-in.

**3. Used before taught**: multiplying an int by a float (implicit widening — taught only on Type Casting, later); adding a char to a string; float rounding in money.

**4. Exercises**: none. Data Types Code Challenge follows ("Create a Student Report Card"), no visible spec.

**5. Example topic**: total cost of a quantity of items at a unit price with a currency symbol.

**6. Why it reads smoothly**: short; labelled output.

**7. Weaknesses**: uses float for money (bad practice) without comment; the currency char is printed after the number; no output; no explanation at all.

---

## 8e. Non-primitive Types (java_data_types_non-prim.asp)

**1. Order**: definition (reference types, because they refer to objects); lead-in; four contrast bullets (built-in vs programmer-made; can call methods vs cannot; uppercase vs lowercase names; can be null vs always a value); examples (String, arrays, classes) deferred.

**2. Sentence shape**: one-sentence definition with a reason clause ("called X because ..."); bullets each one contrast in parallel form.

**3. Used before taught**: object, method, null, class — all undefined. Pure forward reference.

**4. Exercises**: none. No code box at all.

**5. Example topics**: none.

**6. Why it reads smoothly**: the comparison list is a clean two-column idea written as bullets.

**7. Weaknesses**: abstract and unusable at this stage; nothing to run; every key word is unknown to a beginner.

---

## 8f. The var Keyword (java_var.asp)

**1. Order**
- "The var Keyword": introduced in Java 10 (2018); the compiler works out the type from the value; benefit: less repetition with long type names; before/after lead-in + code; the compiler infers int here.
- "Example with Different Types": lead-in + five var declarations, comment names each inferred type.
- "Important Notes": numbered list: (1) must assign at declaration — code with an error line and a valid line; (2) type fixed after first value — code with a valid and an invalid reassignment.
- "When to Use var": simple variables: write the type; complex types: var helps; code comparing an explicit list declaration with a var one; reassurance that complex types come later and that you may see var in others' code.

**2. Sentence shape**: 11 to 22 words, one 32-word outlier. Q: "For simple variables, it's usually clearer to write the type directly" — a judgement, not just a rule. Four sentences before the first code box.

**3. Used before taught**: ArrayList, generics, `new` — all used in the motivating example and deferred. "Type inference" never named.

**4. Exercises**: none.

**5. Example topics**: one generic value per type; a list of strings.

**6. Why it reads smoothly**: rule, example, limit, example, guidance — and it gives an honest "when not to".

**7. Weaknesses**: the only convincing motivation (long type names) uses code the reader can't read yet; placed in a beginner sequence where it mostly adds a second way to do the same thing.

---

## 9. Type Casting (java_type_casting.asp)

**1. Order**
- Intro: casting = converting one type to another, with a one-line instance; two kinds: bullets for widening (automatic, smaller -> larger, with the size-ordered chain) and narrowing (manual, larger -> smaller, the chain reversed).
- "Widening Casting": rule + reason (no information lost); lead-in; int to double code with outputs as comments.
- "Narrowing Casting": rule + syntax (type in parentheses); risk (decimals dropped); double to int code with outputs as comments.
- "Real-Life Example": a game score as a percentage; casting ensures a decimal result; code with a comment block (no output).
- "Video".

**2. Sentence shape**: 8 to 21 words; definitions in the first sentence: Q: "Type casting means converting one data type into another." Lead-in states the safety claim. Q: "For example, an int value can safely fit inside a double:" Six sentences before the first code box.

**3. Assumes / used-before-taught**
- Assumes all 8 primitives (the chain lists byte, short, char, long, float which were only tabled).
- Division and the integer-division problem are only in a code comment; the word "truncation" never used; rounding not discussed. `d` suffix unexplained.

**4. Exercises**: none on page.

**5. Example topics**: 9 -> 9.0; 9.78 -> 9; a player's score out of a maximum as a percentage.

**6. Why it reads smoothly**: classic two-part symmetry (widening / narrowing) with matched rule–reason–example triples; the real-life example closes with a reason to care.

**7. Weaknesses**
- The real reason for casting in beginner code — integer division giving the wrong answer — is hidden in a comment instead of being shown as a broken-then-fixed pair.
- No output for the real-life example.
- The type chain includes char between short and int without explanation.

---

## Synthesis (about 600 words)

**Openings.** Almost every page opens with one or two sentences that either (a) link back ("you learned in the previous chapter that...") or (b) define the page's one term in the form "X is / X is used to / X are called Y". Then code appears fast: the median is one or two sentences before the first code box (range 1 to 10; the long preambles are the weakest pages). The H1 is just the topic name; H2s are either the sub-concept name or a learner's question ("When to Use final?", "Single or multi-line comments?").

**Sentence construction.** Sentences are short (usually 7 to 15 words), present tense, active, second person or impersonal, one claim each, one sentence per paragraph. The grammatical subject is usually the code element itself ("The main() method is...", "Single-line comments start with..."), which keeps the reader's eye on the thing being learned. There are almost no metaphors; the few analogies (containers, sentences ending with a full stop, yes/no pairs) are one line long and kept apart from the definition, often in a tip box.

**Introducing terms.** Four repeatable patterns: define-by-naming ("these instructions are called statements"), define-by-purpose ("is used to store..."), parenthetical gloss after a plain description ("joins text (called concatenation)"), and abbreviation gloss ("short for print line"). Hard terms are explicitly deferred ("don't worry... yet", "you will learn more in a later chapter") rather than half-explained.

**Leading into examples.** The lead-in always ends with a colon and tells the reader what to look at. Common frames: a literal English reading of the code line ("Create a variable called... and assign it..."); a position frame ("This example uses X before / at the end of..."); a consequence frame ("If you forget X, an error occurs:"); a before/after pair ("Instead of writing:" / "You can write:"); a predictive output frame ("The output should be:").

**Ordering.** Within a page: one idea -> example -> extend by one move -> example -> contrast or pitfall -> example -> forward link. Across pages: a hub page names everything, then sub-pages take one item each, then a "real-life" page combines them, then a code challenge. Contrast is the main organising device (println vs print, quotes vs none, widening vs narrowing, good vs invalid names).

**Explained vs shown.** W3Schools shows much more than it explains. Code boxes outnumber explanation sentences on many pages, output is often left out (shown as comments or not at all), and "why" is rarely given. The pages read smoothly partly because they skip the hard parts: compile vs run, String[] args, why quotes, why final, why integer division fails. Practice is separated from teaching: Try-it buttons have no task, and challenges have no visible specification.

**Five lessons for our course**
1. Keep W3's sentence discipline: one claim per sentence, the code element as the subject, present tense, the term defined in the first sentence of its section, and a colon lead-in that says exactly what to look at. This is the main source of its smoothness and is cheap to copy as a style (not as text).
2. Get to code within two sentences, then grow the example one move at a time, each move with its own short lead-in. Never front-load a table or a list of eight things.
3. Always show the output (or the real error message) right under the code, and use broken-then-fixed pairs for every rule (quotes, semicolons, file name, integer division). W3 does this once (Statements) and it is its clearest moment.
4. Add the "why" that W3 omits, in one sentence, right after the rule — and never use anything before it is taught; if ritual code is unavoidable (class, main), say exactly which line matters and promise when the rest is explained.
5. Put a small, fully specified task directly after each idea, asking only what was just taught, with expected output — W3's separation of teaching and practice (empty Try-it, unspecified challenges) is its biggest weakness. Use fresh, purposeful examples (not greetings to a fixed first name, student records, rectangle areas, item costs, game scores, birth years, minutes per hour).

---

## W3Schools Java tutorial, middle section (Operators to Switch): how it is written

Research notes, part B. These notes study how the pages are written so we can write our own course. They paraphrase the pages and include only a few short quotes (15 words or fewer, marked "Quote"). Do not reuse any W3Schools text or examples. Section 5 of each page lists the example topics so we can avoid them.

Pages read (fetched 2026-12-30 through WebFetch, which summarises pages and does not return them whole):

| # | Page | URL |
|---|------|-----|
| 1 | Operators (overview) | https://www.w3schools.com/java/java_operators.asp |
| 2 | Arithmetic | https://www.w3schools.com/java/java_operators_arithmetic.asp |
| 3 | Assignment | https://www.w3schools.com/java/java_operators_assign.asp |
| 4 | Comparison | https://www.w3schools.com/java/java_operators_comparison.asp |
| 5 | Logical | https://www.w3schools.com/java/java_operators_logical.asp |
| 6 | Precedence | https://www.w3schools.com/java/java_operators_precedence.asp |
| 7 | Strings (overview + methods) | https://www.w3schools.com/java/java_strings.asp |
| 8 | Concatenation | https://www.w3schools.com/java/java_strings_concat.asp |
| 9 | Numbers and Strings | https://www.w3schools.com/java/java_strings_numbers.asp |
| 10 | Special Characters | https://www.w3schools.com/java/java_strings_specchars.asp |
| 11 | StringBuilder | https://www.w3schools.com/java/java_stringbuilder.asp |
| 12 | Math | https://www.w3schools.com/java/java_math.asp |
| 13 | Booleans | https://www.w3schools.com/java/java_booleans.asp |
| 14 | Booleans Real-Life Example | https://www.w3schools.com/java/java_booleans_reallife.asp |
| 15 | If (Conditions overview) | https://www.w3schools.com/java/java_conditions.asp |
| 16 | Else | https://www.w3schools.com/java/java_conditions_else.asp |
| 17 | Else If | https://www.w3schools.com/java/java_conditions_elseif.asp |
| 18 | Short Hand If...Else (ternary) | https://www.w3schools.com/java/java_conditions_shorthand.asp |
| 19 | Nested If | https://www.w3schools.com/java/java_conditions_nested.asp |
| 20 | Logical Operators in Conditions | https://www.w3schools.com/java/java_conditions_logical.asp |
| 21 | If...Else Real-Life Examples | https://www.w3schools.com/java/java_conditions_reallife.asp |
| 22 | Switch | https://www.w3schools.com/java/java_switch.asp |
| + | Code Challenge pages (Operators, Strings, Booleans, Conditions, Switch) | java_challenges_*.asp |

Order in the menu: Type Casting (earlier part), Operators, Arithmetic, Assignment, Comparison, Logical, Precedence, then the **Operators Code Challenge**. After that come Strings, Concatenation, Numbers and Strings, Special Characters, StringBuilder and the **Strings Code Challenge**. Then Math, then Booleans, Booleans Real-Life Example and the **Booleans Code Challenge**. Then if, else, else if, Short Hand, Nested If, Logical Operators, Real-Life Examples and the **Conditions Code Challenge**. Last come Switch and the **Switch Code Challenge**, followed by the While Loop.

### Features found on every page (described once here)

- **Page frame.** Each page has an H1 title and Previous/Next buttons at both the top and the bottom. There is also a newer "Try Adventure Mode" button. The H2 often repeats the H1 word for word, for example "Java Operators" above "Java Operators".
- **Code boxes are fragments.** From Operators onward, a code box holds only the statements that matter. There is no `public class Main` and no `main` method. The full program appears only when the reader clicks "Try it Yourself »", which opens an online editor. This keeps every box short (usually 2–8 lines).
- **Each code box has an H3 heading that just says "Example".** Some pages add an H4 "Example explained" paragraph after the box.
- **Output is shown in one of four ways, and pages are not consistent:**
  - (a) a trailing `// comment` beside the line, which is the most common;
  - (b) a separate "Result:" block under the code;
  - (c) a sentence in the prose afterwards;
  - (d) not shown at all, so the reader has to click Try it.
- **Exercises.** None of these article pages has an exercise or quiz in the body. Practice is pushed to (1) the Try it editor and (2) one "Code Challenge" page at the end of each section. The challenge pages load their task with JavaScript, so WebFetch got only the title and the generic wrapper: "Test your understanding of Java X by completing a small coding challenge" and "Click Check Code to see the result here." The challenge titles are:
  - Operators: calculate the total cost of an item
  - Strings: create a greeting message
  - Booleans: check the minimum age
  - Conditions: make a decision with if and else
  - Switch: fix a customer order

  I could not see the starter code or the expected output, so I can't judge whether everything the challenges ask for was taught first.
- **Voice.** Mostly impersonal present tense ("X is used to...", "The X method returns..."). "You" appears in openings, in analogies and in "You can also..." lead-ins. "We" appears in "In the example below, we use..." lead-ins and in "Example explained" walk-throughs.

---

## 1. Operators (overview)

**1. Order of ideas**
- H1/H2 "Java Operators".
- One-sentence definition: operators perform operations on variables and values.
- Lead-in ("In the example below, we use..."), then a one-line example adding two literals.
- An extension paragraph: + can also combine a variable and a value, or two variables. Then an example that chains three sums, each building on the one before, with the results in comments.
- A lead-in sentence, then a bulleted list of the five operator groups (arithmetic, assignment, comparison, logical, bitwise). Each item is a bare name with no description. The first four link to their sub-pages; Bitwise has no link and no page.

**2. Sentence shape**
- Only 4 prose sentences on the whole page: 11, 13, 35 and 8 words.
- The new term is defined in the first sentence, with a "used to" definition.
- The lead-in pattern is "In the example below, we use the X operator to Y:", which ends in a colon that points at the box.
- Output appears only as trailing comments, and each comment also shows the arithmetic, for example a result followed by "(150 + 250)".
- 2 sentences come before the first code box.

**3. Assumes / teaches / used before taught**
- Assumes: variables, `int`, `println` (all taught earlier).
- Teaches: the word "operator", and that + works on variables as well as literals.
- Used before taught: nothing significant. "Bitwise" is named but never taught anywhere in the tutorial.

**4. Questions / exercises:** none on the page.

**5. Example topics:** bare number addition; a chain of running sums built from earlier sums.

**6. Why it reads smoothly**
- Extremely short.
- The second example grows directly out of the first.
- Showing the sum inside the comment lets the reader check the result without running anything.
- The closing list works as a table of contents for the sub-pages.

**7. Weaknesses**
- It never says *why* you would want operators or what makes an operation different from a value.
- The list of five groups has no one-line descriptions, so "comparison" and "logical" are empty words at this point.
- Bitwise is listed but leads nowhere.
- The 35-word "Although..." sentence is the longest on the page and the hardest to parse.

---

## 2. Arithmetic Operators

**1. Order of ideas**
- H2 "Arithmetic Operators":
  - one-sentence definition (operators for common math);
  - a table of all 7 operators (columns: operator, name, description, example, Try it);
  - a lead-in, then one combined example that uses `+ - * / %` and `++ --` on two variables;
  - a **Note box** warning that dividing two whole numbers gives a whole number, with an example that contrasts whole-number and decimal division.
- H2 "Incrementing and Decrementing":
  - context: these are common with counters, loops and arrays (arrays "later");
  - one sentence on what ++ and -- do, then an increment example and a decrement example;
  - an "undo" paragraph, then an example that increments and then decrements back to the start.
- H4 "Real Life Example: Counting People": a short scenario sentence ("Imagine you are building...") and a counter example, with comments for each step.

**2. Sentence shape**
- Sentences are short (8–20 words).
- The definition is "X operators are used to...".
- The table is the main teaching device; prose is minimal.
- Lead-ins: "Here is an example using...:" and "The ++ operator increases a value by 1, while the -- operator decreases...:" (a definition that doubles as a lead-in, ending in a colon).
- Output is always a trailing comment.
- 2 sentences come before the first code box (the table sits between them).

**3. Assumes / teaches / used before taught**
- Assumes: `int`, `double` and the `d` suffix (from Data Types).
- Teaches: the seven operators, whole-number division, ++ and --.
- Used before taught: the counters/loops/arrays context is only a forward pointer.
- Gap: only the prefix form (`++x`) appears in examples; the difference between `x++` and `++x` is never mentioned.
- Gap: `%` is described only as "division remainder", with no example of what it is good for. It shows up later as the even/odd test on the If...Else Real-Life page, with no reminder there.

**4. Questions / exercises:** none on the page. The Try it links in each table row act as micro-demos.

**5. Example topics:** generic x/y numbers; whole-number vs decimal division; counting people entering and leaving a room.

**6. Why it reads smoothly**
- The table front-loads the whole topic.
- The single combined example lets the reader see every operator at once.
- The whole-number division Note is placed exactly where a learner would be surprised (right after `/` gives 3).
- The "undo" example is a nice small idea: it shows ++ and -- as opposites.
- It ends on a concrete scenario.

**7. Weaknesses**
- The table's Example column uses `x` and `y` that are never declared.
- No why for `%`.
- No prefix/postfix distinction, which is a classic beginner trap.
- "Real Life Example" is an H4 while the other sections are H2, so the heading levels are inconsistent.
- The counting-people example is the only motivated example; the rest are x/y.

---

## 3. Assignment Operators

**1. Order of ideas**
- H2 "Assignment Operators":
  - one-sentence definition;
  - a lead-in and a plain `=` example;
  - one sentence defining `+=`, then a `+=` example;
  - "A list of all assignment operators:" followed by an 11-row table (operator, example, "Same As", Try it);
  - a **Note box** saying compound operators are shorthand, with `x += 5` spelled out as its long form.
- H2 "Real-Life Example: Tracking Savings": one sentence, then an example that adds to a savings total and prints it.

**2. Sentence shape**
- Very short, uniform sentences.
- The term comes with its symbol in parentheses, as in "the addition assignment operator (+=)".
- The key teaching device is the "Same As" column, which pairs each short form with its long form.
- 2 sentences come before the first code box.
- Output is not shown for any example.

**3. Assumes / teaches / used before taught**
- Teaches: `=`, the compound operators, and that the compound operators are shorthand.
- **Used before taught:** the table includes `&=`, `|=`, `^=`, `>>=` and `<<=`. These are bitwise and shift operators, which are never taught in this tutorial, so the table shows a beginner five rows they cannot understand.

**4. Questions / exercises:** none.

**5. Example topics:** assigning a number; adding to a number; tracking a savings balance.

**6. Why it reads smoothly**
- It teaches with one simple case (`=`) and one compound case (`+=`) before the full table, so the table is read as "more of the same".
- The "Same As" column explains every row without any prose.

**7. Weaknesses**
- No output is shown, even for `x += 5`, so the reader must work it out or click Try it.
- The bitwise rows are unexplained noise.
- It never says why shorthand matters (readability, less repetition).
- The real-life section repeats its own lead sentence almost word for word.

---

## 4. Comparison Operators

**1. Order of ideas**
- An intro paragraph: a definition, a reason (comparisons help "find answers and make decisions"), the result is true or false, and a forward link to the Booleans and If..Else chapters.
- A lead-in, then an example using `>` on two variables, with the output and its reason in a comment.
- "A list of all comparison operators:" followed by a 6-row table (operator, name, example, Try it).
- H2 "Real-Life Examples": a voting-age check, then "Another common use..." and a password-length check. Each prints both the test and its opposite, with the meaning in comments.

**2. Sentence shape**
- Sentences of 10–20 words.
- This page gives a *why* sentence right after the definition, which is rare on this site.
- The lead-in pattern is "In the following example, we use the X operator to find out if...:".
- Output comments include the reason, for example: true, because 5 is higher than 3.
- 5 sentences come before the first code box, the most of any operator page.

**3. Assumes / teaches / used before taught**
- Teaches: the six comparisons, and that a comparison produces true or false.
- Booleans are only named here; the page links forward to them.
- Gap: it never warns about `=` versus `==`, even though `=` was the subject of the previous page.

**4. Questions / exercises:** none.

**5. Example topics:** two numbers; voting age; password minimum length.

**6. Why it reads smoothly**
- The reason in the comment ("true, because...") does the explaining inline.
- The real-life examples show each test with its opposite, which teaches that `>=` and `<` are complements without saying so.
- The forward link tells the reader where true/false will matter.

**7. Weaknesses**
- No `=` vs `==` warning.
- Strings cannot be compared with `==`, and this is not mentioned here (or properly on the Strings page).
- The examples print raw true/false, which feels pointless until If...Else arrives.

---

## 5. Logical Operators

**1. Order of ideas**
- A paragraph that links back ("As with comparison operators, you can also test for true or false...").
- A definition: logical operators combine conditions.
- A table of `&&`, `||` and `!` (operator, name, description, example, Try it).
- H2 "Real-Life Example: Login Check": one paragraph, then an example with two booleans (logged in, admin) that prints three combined tests. A separate "Result:" block follows.
- A closing paragraph: these operators become easier to understand inside `if`, which is coming later.

**2. Sentence shape**
- Only 4 prose sentences (16, 16, 22 and 24 words); the table carries the content.
- 3 sentences come before the first code box.
- Output appears in a separate "Result:" block. Unlike the earlier operator pages, it is not in comments.

**3. Assumes / teaches / used before taught**
- Assumes: comparison operators and the `boolean` type (from Data Types).
- Teaches: AND, OR, NOT.
- "Conditions" is used as a term but never defined.

**4. Questions / exercises:** none.

**5. Example topics:** numeric range tests on x (in the table); a user login and admin-rights check.

**6. Why it reads smoothly**
- The opening sentence ties the new idea to the page just read.
- The closing sentence admits the topic feels abstract and promises it will make more sense soon. That honesty reduces frustration.

**7. Weaknesses**
- **Accuracy slip:** the Result block does not match the code. One label differs ("Is regular user" vs "Regular user"), and the three printed lines are shown as one line. A learner comparing the two would be confused.
- The table's descriptions say "statements" where they mean conditions or expressions.
- There is no truth-table style walk-through.
- The admin example uses `!isAdmin` inside `&&`, which combines two new ideas in one line.

---

## 6. Operator Precedence

**1. Order of ideas**
- A definition: Java follows an order of operations, like math class.
- "For example, multiplication happens before addition:" followed by an example comparing a calculation with and without parentheses.
- H3 "Why Does This Happen?": an explanation of the first result, then a sentence on parentheses.
- A **Tip box**: use parentheses to be sure and to make code readable.
- H2 "Order of Operations": a priority list from highest to lowest, starting with parentheses and ending with `=`. It covers only the operators taught so far.
- H2 "Another Example": left-to-right evaluation for + and -, with an example showing how parentheses change it.
- A "Remember" note: parentheses come first.
- H2 "Video": a link to a video only.

**2. Sentence shape**
- 2 sentences come before the first code box.
- The page uses a question as a heading ("Why Does This Happen?"), which is the only question-heading in this group of pages.
- Output appears in comments, and the explanation follows in prose.

**3. Assumes / teaches / used before taught**
- Assumes: all the operators from the previous four pages.
- The priority list includes only operators already taught. This is good ordering: precedence comes after all of them.

**4. Questions / exercises:** none. The next page is the Operators Code Challenge.

**5. Example topics:** small arithmetic expressions with and without parentheses.

**6. Why it reads smoothly**
- It uses a predict-then-explain shape: show a surprising result, then a "why" heading, then the rule, then a safety tip.
- It links to school math, so the reader already half-knows the rule.
- The list is trimmed to what the reader knows.

**7. Weaknesses**
- The list gives no reason for the order (for example, why `&&` binds tighter than `||`).
- It never shows precedence mixing comparison and logical operators, which is where real bugs happen.
- The page ends on a bare video link.

---

## 7. Strings (overview and methods)

**1. Order of ideas**
- A definition: strings store text.
- What a String variable holds (characters in double quotes).
- An imperative lead-in ("Create a variable of type String and assign it a value:") and a declaration example.
- H2 "String Length": a String is an object with methods; length() is the first example.
- H2 "More String Methods": a two-item list (upper case, lower case), then an example.
- H2 "Finding a Character in a String": indexOf() with an example, then the one-line rule that positions count from zero, then charAt() with an example.
- H2 "Comparing Strings": "To compare two strings, you can use the equals() method:" then an example.
- H2 "Removing Whitespace": trim() with an example and a separate "Result:" block.
- H2 "Complete String Reference": a link out.
- A video link.

**2. Sentence shape**
- Sentences of 5–21 words.
- **One method per section, each introduced by one sentence that defines it and ends in a colon.** Two typical openings: "The X() method returns..." and "You can use the X() method to...".
- The term "object" is introduced in passing, in a 20-word sentence.
- 2 sentences and an imperative lead-in come before the first code box.
- Output appears as comments for most methods and as a Result block for trim. The length() result is not shown.

**3. Assumes / teaches / used before taught**
- Assumes: variables, +-joining in println (taught in Variables).
- Teaches: what a String is, and the methods length, toUpperCase, toLowerCase, indexOf, charAt, equals and trim.
- **Used before taught:**
  - dot-method-call syntax (`txt.length()`) is used with no explanation of what the dot or the parentheses mean;
  - "object" and "method" are named but not explained;
  - the indexOf example's output (7) depends on counting from zero, and that rule is stated only *after* the example;
  - Concatenation is a later sub-page, yet + is already used here.

**4. Questions / exercises:** none on the page.

**5. Example topics:** a greeting; the alphabet (for length); a "hello world" phrase for case changes; finding a word in a sentence; two greetings compared; a greeting padded with spaces.

**6. Why it reads smoothly**
- A strict, repeating rhythm: heading, one sentence, code, output.
- Every section has the same shape, so the reader learns the format once and then skims.
- The headings are tasks ("Finding a Character in a String", "Removing Whitespace") rather than method names, so the reader sees the purpose before the API.

**7. Weaknesses**
- **No reason for `equals()` over `==`.** This is a top-5 beginner bug, and the page never mentions `==` here.
- The length() output is missing.
- The zero-based rule comes after the example that needs it.
- "Object" and "method" are dropped in with no explanation.
- The methods are a disconnected tour with no small program that uses two of them together.

---

## 8. String Concatenation

**1. Order of ideas**
- A definition: + joins strings (2 sentences), then an example joining a first and last name.
- A note on why the `" "` piece is there (to put a space between the names).
- H2 "Concatenation in Sentences": build a sentence from text plus a String variable and an int variable, with an inline "Result:".
- H2 "The concat() Method": concat() with an example, then chaining concat() calls with an example.
- A note: concat() works, but most developers prefer +.

**2. Sentence shape**
- Short sentences.
- "Note that..." explains the one non-obvious detail (the space).
- Lead-ins: "You can use string concatenation to...:", "You can also use...:", "You can also join more than two strings by...:".
- **"You can also..." is the main pattern for extending an idea.**
- 2 sentences come before the first code box.

**3. Assumes / teaches / used before taught**
- Teaches: +, concat(), chaining.
- **Used before taught:** "chaining" (calling a method on a method's result) is shown with no explanation of why it works.
- The page mixes an int into a string without explaining the type rule. That rule is the subject of the *next* page.

**4. Questions / exercises:** none.

**5. Example topics:** a first and last name; a name-and-age sentence; a three-word sentence built from pieces.

**6. Why it reads smoothly**
- It anticipates a question ("why the empty quote with a space?") and answers it right under the example.
- It ends with a practical recommendation (prefer +), so the reader knows which tool to use.

**7. Weaknesses**
- The trailing-space trick in the concat() example (the space sits inside the first string) is easy to miss.
- No output is shown for most examples.
- It says "most developers prefer" with no reason beyond "shorter".

---

## 9. Numbers and Strings

**1. Order of ideas**
- A **Warning box** opens the page: + means both addition and joining.
- A two-sentence rule summary: numbers are added; strings are joined.
- Three parallel examples, each led in by "If you add X and Y, the result will be...":
  - number + number;
  - string + string;
  - string + number.

**2. Sentence shape**
- The most rhythmical page in the set. The three lead-ins share one sentence frame and change only the operand types.
- 4 sentences come before the first code box.
- Output is a trailing comment stating the value.

**3. Assumes / teaches / used before taught**
- Assumes: concatenation (previous page).
- Teaches: the type rule for +.
- "Concatenation" is still never formally defined.

**4. Questions / exercises:** none.

**5. Example topics:** the digits 10 and 20 as numbers vs as text.

**6. Why it reads smoothly**
- Parallel construction: same frame, one variable changed, so the contrast jumps out.
- It is short.
- The warning-first opening tells the reader why the page exists.

**7. Weaknesses**
- It never shows the classic left-to-right trap (a number plus a number plus a string, versus a string plus a number plus a number).
- It never says *how* Java decides, or what to do if you want the sum inside a sentence (use parentheses).
- With values "10" and "20", "1020" can look like a typo rather than a lesson.

---

## 10. Special Characters

**1. Order of ideas**
- It opens with a problem: a string that contains quotation marks confuses Java. An invalid code example follows.
- The solution: the backslash escape character (the term is bolded), then a one-sentence definition.
- A table of three escapes (single quote, double quote, backslash).
- Three mini-examples, one per escape, each led in by "The sequence \x inserts a ... in a string:".
- A second table of five more escapes (newline, tab, backspace, carriage return, form feed).
- A note: most of these are rare; the common ones are newline, double quote and backslash.

**2. Sentence shape**
- **It opens with the problem, not the definition.** This is the only page in my set that does.
- Lead-ins share one repeating frame.
- 1 sentence comes before the first code box.
- No output is shown for any example, including the broken one.

**3. Assumes / teaches / used before taught**
- Teaches: what escaping is, and the common escapes.
- The second table's terms (carriage return, form feed, backspace) are never explained.

**4. Questions / exercises:** none.

**5. Example topics:** a sentence with a quoted nickname for a group of people; a short contraction with an apostrophe; a sentence naming the backslash.

**6. Why it reads smoothly**
- Problem, then solution, then table, then one example per row.
- The broken example gives the reader a reason to care before any syntax arrives.

**7. Weaknesses**
- **It never shows what happens when the broken string is compiled.** There is no error message and no output. This is the exact gap the project owner complained about ("how would I even know that... error").
- It teaches `\'` inside a double-quoted string as if it were needed. In Java it is legal there but unnecessary; it is only needed in a `char` literal. That is misleading.
- No output is shown for `\n` or `\t`, which are the most visual escapes.
- Rare escapes are listed without explanation.

---

## 11. StringBuilder

**1. Order of ideas**
- **The best-motivated opening in the set.**
  - A link back: you learned to join strings with + in the Concatenation chapter.
  - The problem: a String cannot be changed, so each change makes a new string.
  - The solution: StringBuilder is a string you can change, compared to editing a document.
- An example (create, append, print).
- H4 "Example explained": three bullets, one per line of code.
- A Note on `new`, deferred to Classes and Objects.
- H2 "Add Text with append()": it can be repeated and can take numbers; empty parentheses make an empty builder. An example follows, and a Tip shows several appends on one line.
- H2 "Insert, Replace and Delete": positions count from 0, a list of three method signatures, an example with a comment after each step showing the text so far, and a Note that the end position is not included.
- H2 "Reverse Text": an example, and a claim that this is the quickest way to reverse.
- H2 "Convert to a String": why you need toString() (to use String methods), and an example.
- H2 "String vs. StringBuilder": guidance on when to use each.
- A reference link.

**2. Sentence shape**
- Sentences of 6–15 words, several per paragraph.
- 7 sentences come before the first code box, the most on any page here, because the page spends them on *motivation*.
- Terms are introduced with a contrast: "A String cannot be changed... A StringBuilder is a string that can be changed."
- The step-by-step comments in the insert/replace/delete example show the state after each line, which is a strong device.

**3. Assumes / teaches / used before taught**
- Assumes: String methods, Concatenation.
- **Used before taught:** `new` (it says so and defers it); loops (mentioned in the "when to use" section).
- This page is evidently newer than the others and written to a higher standard.

**4. Questions / exercises:** none.

**5. Example topics:** a hello-world build-up; a sentence about a person and a number of fruit; editing a short sentence about pets; reversing a word; upper-casing a built string.

**6. Why it reads smoothly**
- Link back, then problem, then solution, then analogy, then example, then a line-by-line explanation, then a decision guide. It answers "why does this exist?" before "how do I use it?".
- The state-after-each-step comments let the reader follow the edits without running anything.

**7. Weaknesses**
- "Quickest" and "faster" are claimed with no explanation.
- It still has to wave away `new` and objects.
- Inclusive/exclusive positions are a hard idea and get one note.

---

## 12. Math

**1. Order of ideas**
- One sentence: the Math class has methods for math tasks.
- Then one H2 per method, each headed by the method's signature: max, min, sqrt, abs and pow. Each has a one-sentence lead-in and a one-line example.
- After pow come two notes: one spells out the multiplication, the other says the result is always a double (256.0, not 256).
- H2 "Rounding Methods": a three-item list (round, ceil, floor), then one example with the outputs in comments.
- H2 "Random Numbers": a lead-in on the 0.0 to 1.0 range and a bare example; a paragraph on getting a whole number from 0 to 100, with an example using a cast; a note on why the cast is needed (random returns a double).
- A reference link.

**2. Sentence shape**
- Nearly every section is exactly one sentence plus one line of code.
- The sentence frame is "The Math.X(args) method returns/can be used to find...:".
- 2 sentences come before the first code box.

**3. Assumes / teaches / used before taught**
- Assumes: casting (taught on Type Casting, the page before Operators, and linked).
- **Used before taught:**
  - "class" and "method" are used with no explanation, beyond what the reader may have picked up on the Strings page;
  - the ClassName.method() call form is never contrasted with the variable.method() form from Strings;
  - "inclusive/exclusive" is used but not defined;
  - "double" appears in notes without a reminder of what it means.

**4. Questions / exercises:** none.

**5. Example topics:** small numbers (max/min of two numbers, a square root, a negative decimal, a power of two, rounding a few decimals, a random whole number up to 100).

**6. Why it reads smoothly**
- Signature-as-heading makes the page a scannable reference.
- The uniform one-sentence-plus-one-line shape makes it fast.

**7. Weaknesses**
- **Most code boxes are bare calls such as `Math.max(5, 10);`.** They compile but print nothing, and most show no result, so the box teaches nothing until the reader clicks Try it.
- There is a grammar slip in the first sentence ("methods that allows").
- "abs" is glossed as "(positive)", which is not right for zero.
- `Math.round` returns a whole-number type while `ceil` and `floor` return doubles (5 vs 5.0). The page shows this difference in comments but never explains it.
- The "+1" in the 0 to 100 random formula is not explained.
- There is no reason to use any method and no small problem that needs one.

---

## 13. Booleans

**1. Order of ideas**
- A need: you often need a two-value type. A list of pairs follows (YES/NO, ON/OFF, TRUE/FALSE).
- A definition: Java's boolean type.
- A trivia paragraph: the name comes from George Boole.
- H2 "Boolean Values": declaring with the keyword, then an example of two booleans printed.
- H2 "Boolean Expressions": in practice booleans come from expressions; a definition; a reason (logic and decisions); then four quick examples:
  - comparing two variables;
  - comparing two literals ("Or even easier:");
  - `==` with a variable;
  - `==` with two literals giving false.
- H2 "Store the Result in a Boolean Variable": an example, then a Note that storing the result is optional but can help readability.

**2. Sentence shape**
- Sentences of 10–27 words.
- The page opens from a *need* ("Very often in programming, you will need...") rather than a definition. That is a good opening pattern.
- 4 sentences come before the first code box.
- The fragment lead-in "Or even easier:" acts as a conversational bridge.
- Output appears in comments ("Outputs true").

**3. Assumes / teaches / used before taught**
- Assumes: comparison operators (taught earlier, and linked).
- Teaches: the boolean type, boolean expressions, storing a result.
- "Expression" is used but not defined.
- Ordering problem: Data Types and Comparison Operators already produced true/false, so much of this page is review placed *after* the material that needed it.

**4. Questions / exercises:** none on the page.

**5. Example topics:** whether a language is fun and whether a food tastes good (silly booleans); generic number comparisons.

**6. Why it reads smoothly**
- Need-first opening.
- The everyday pairs make "two values" concrete.
- Short sections that each add one step: literal values, then expressions, then storing.

**7. Weaknesses**
- The trivia paragraph adds nothing for a learner.
- The example names are jokey rather than useful.
- It repeats content already met on the Comparison page.
- It doesn't say why storing a boolean is useful beyond "readability".

---

## 14. Booleans Real-Life Example

**1. Order of ideas**
- A setup: check whether a person is old enough to vote.
- A walk-through sentence naming the operator and both values.
- An example printing the comparison.
- "An even better approach would be..." followed by wrapping it in `if...else`, a task-style sentence, and an example.
- A closing claim (booleans underlie all comparisons and conditions) and a forward link to the next chapter.

**2. Sentence shape**
- 2 sentences come before the first code box.
- The "Let's use booleans in a real-life example..." opening is conversational.
- No output is shown for either example.

**3. Assumes / teaches / used before taught**
- **Used before taught:** `if...else` appears in full code *before* the If...Else chapter. The page itself says you will learn it in the next chapter.

**4. Questions / exercises:** none. The next page is the Booleans Code Challenge ("check the minimum age"). That challenge probably needs if/else or a comparison, and if/else has not been taught yet.

**5. Example topics:** voting age (the same topic as the Comparison page and later the Nested If and Real-Life If pages).

**6. Why it reads smoothly**
- It shows a raw true/false result, then shows how it becomes useful inside a decision, which gives booleans a purpose.

**7. Weaknesses**
- It uses syntax before it is taught.
- The voting example is reused four times across this part of the tutorial.
- No output is shown.

---

## 15. If (Conditions overview + the if statement)

**1. Order of ideas**
- H2 "Java Conditions and If Statements":
  - purpose (control the flow of the program);
  - an everyday analogy (rain and umbrella);
  - a rule (every if needs a true/false condition);
  - a link to booleans, with a first example using a boolean variable;
  - "Most often, conditions are created using comparison operators" with a list of six comparisons;
  - a list of the four conditional statements (if, else, else if, switch), each with a one-line definition and link.
- H2 "The if Statement":
  - a definition;
  - an H3 "Syntax" template;
  - the rule that the condition must be boolean, plus a warning that uppercase `If` or `IF` is an error;
  - an example comparing two literals;
  - "You can also compare variables:" with an example and an H3 "Example explained";
  - an equality example, followed by an explanation.
- H2 "Using Boolean Variables":
  - testing a boolean directly;
  - a Note that this is the same as comparing with true;
  - the same example with false, where the skipped line is commented and a line after the block still runs.
- H2 "If Without Braces":
  - a one-line if without braces;
  - H3 "Potential Problem", where a second line runs anyway and the output is shown in comments;
  - H3 "The Safe Way" with braces;
  - a Tip to always use braces.
- A closing preview of else, else if and switch.

**2. Sentence shape**
- About 28 prose sentences, 6–29 words each.
- The densest page in the set, with a "you"/"we"/impersonal mix.
- The definition appears twice: once as purpose, once formally.
- The analogy comes before any code.
- Lead-ins: "In the example below, we test two values...", "You can also compare variables:", "Here is the same example with the value false".
- 4 sentences come before the first code box.
- Output: mostly not shown; it is described in prose ("Example explained"); the braces example lists its output in a comment.

**3. Assumes / teaches / used before taught**
- Assumes: booleans and comparisons (both linked back).
- Teaches: if syntax, boolean conditions, case sensitivity, braces.
- The uppercase-If warning tells the reader an error happens but never shows the error.

**4. Questions / exercises:** none.

**5. Example topics:** rain and an umbrella; comparing two numbers; whether a light is on; one-line ifs.

**6. Why it reads smoothly**
- The page moves from analogy to rule to syntax template to literal example to variable example to explanation.
- Each step changes one thing.
- The "Potential Problem / The Safe Way" pair is a strong teaching device: it shows the bug, then the fix, under named headings.
- The false example, which shows that the program continues after a skipped block, answers a question beginners really have.

**7. Weaknesses**
- Too much for one page: four H2 topics, two lists and nine code boxes.
- The comparison list repeats the Comparison page.
- The analogy appears here and again on Else and Else If.
- The wrong-case warning names an error without showing it.
- No exercise follows the most important concept of the section.

---

## 16. Else

**1. Order of ideas**
- A one-sentence definition (runs when the if condition is false, with a link back).
- A syntax template.
- The analogy again (rain, otherwise no umbrella, with "Otherwise (else)" bolded).
- An example using a boolean.
- A walk-through paragraph ("Since X is false, the condition... is not met").
- H2 "Another Example": a time-of-day greeting, with the output as a comment.
- An "Example explained" that also says what would happen with a smaller value.
- H3 "Notes": else has no condition; a warning about a stray semicolon after `if (...)`.

**2. Sentence shape**
- 1 sentence comes before the first code box (the syntax template counts as the first box).
- "Since..., ..." explains causes.
- **A counterfactual sentence ("if the time were less than 18, it would print...") is a good device that invites mental testing.**

**3. Assumes / teaches / used before taught**
- Teaches: else.
- The semicolon warning mentions behaviour that is never shown in code.

**4. Questions / exercises:** none.

**5. Example topics:** rain and an umbrella; greeting by time of day.

**6. Why it reads smoothly**
- Each example is followed immediately by a causal walk-through ("Since... so...").
- The counterfactual helps the reader predict.
- The Notes list catches two real mistakes.

**7. Weaknesses**
- The semicolon trap is described but not demonstrated. It is a perfect candidate for "here is the broken code, here is what it prints".
- The analogy repeats.

---

## 17. Else If

**1. Order of ideas**
- A one-sentence definition (a new condition, tested if the first is false).
- A syntax template for the three branches.
- The analogy extended to three outcomes (rain, sun, otherwise).
- An example using a number code for weather, with a comment mapping numbers to meanings, and the output as a comment.
- A walk-through paragraph.
- H2 "Another Example": a three-way time greeting, with "Example explained".
- "If the value of time was 22, none of the conditions would be true..." leads into a third example showing the else case.

**2. Sentence shape**
- 1 sentence comes before the first code box.
- The walk-throughs trace each condition in order ("The first condition... is false. The next condition... is true...").
- The counterfactual sentence becomes a real example, so the reader sees the other branch run.

**3. Assumes / teaches / used before taught**
- Teaches: else if, and evaluation in order.
- It doesn't state clearly that only the *first* true branch runs, though the walk-through implies it.

**4. Questions / exercises:** none.

**5. Example topics:** weather as a numeric code; greeting by time of day (reused from Else).

**6. Why it reads smoothly**
- Tracing the conditions in order.
- Turning "what if the value changed?" into an actual second run.

**7. Weaknesses**
- Using numbers as codes for weather is artificial; a String or enum would be natural, but neither has been taught.
- The time example is reused.
- There is no example where order matters (overlapping conditions), which is the key else-if subtlety.

---

## 18. Short Hand If...Else (ternary)

**1. Order of ideas**
- A definition (shorthand if/else, called the ternary operator, three operands).
- A purpose sentence (replace several lines with one; used for simple cases).
- A syntax template.
- "Instead of writing:" followed by an if/else example.
- "You can simply write:" followed by a ternary that assigns to a variable.
- "You can also use the ternary operator directly inside println...", followed by an example.
- H2 "Nested Ternary (Optional)": possible but hurts readability; an example.
- A Tip: ternary for short choices, if/else for anything bigger.

**2. Sentence shape**
- 2 sentences come before the first code box.
- **The "Instead of writing: / You can simply write:" pair is a before-and-after device.** The reader sees the long form they know, then the short form.
- No output is shown.

**3. Assumes / teaches / used before taught**
- "Operand" is used but never defined.
- `String result` is used as the target type without comment.

**4. Questions / exercises:** none.

**5. Example topics:** the time-of-day greeting again.

**6. Why it reads smoothly**
- Before-and-after with the *same* example, so only the syntax changes.
- Marking the nested section "(Optional)" tells the reader what they may skip.

**7. Weaknesses**
- No output is shown.
- The time example is reused for the third page in a row.
- It doesn't say that both branches must produce a compatible type.

---

## 19. Nested If

**1. Order of ideas**
- A definition (an if inside an if).
- A purpose (check something only if something else is true).
- A syntax template.
- An example of two number checks, with a "Result:" block.
- H2 "Real-Life Example": an example that checks voting age and then citizenship, with else branches and a Result block.
- H2 "Notes": nest as deep as you like but avoid going too deep; nesting is often combined with else and else if.

**2. Sentence shape**
- 3 sentences come before the first code box.
- "In this example, we first check..., If it is, we check..." walks through the example before it is shown. This is a pre-walk-through, unlike the post-walk-throughs on Else and Else If.

**3. Assumes / teaches / used before taught:** it uses else inside a nested if (taught earlier). Fine.

**4. Questions / exercises:** none.

**5. Example topics:** two number thresholds; voting age plus citizenship (voting reused).

**6. Why it reads smoothly**
- The pre-walk-through, then the code, then the result.
- Output is shown as a Result block.

**7. Weaknesses**
- It doesn't contrast nesting with `&&` (the same check written flat), although the next page teaches exactly that.
- Voting is reused.

---

## 20. Logical Operators in Conditions

**1. Order of ideas**
- A paragraph: combine or reverse conditions; they work with if/else/else if; link back to Operators.
- A three-item list (AND, OR, NOT).
- One H2 per operator: a one-sentence "Use X when..." rule, a task sentence ("Test if a is greater than b, and if..."), and an example.
- H2 "Real-Life Example": an access-control rule in prose, then an example where comments list the result for each security level.

**2. Sentence shape**
- **The "Use X when..." frame is a usage rule, not a definition.** It tells the reader *when to reach for* the operator. This is good.
- Each example is preceded by a sentence that states the test in English, which the code then mirrors.
- No output is shown, except in the comments of the real-life example.

**3. Assumes / teaches / used before taught**
- It repeats the Logical Operators page in an if context.
- It uses parentheses to group `||` inside `&&` without referring back to Precedence.

**4. Questions / exercises:** none.

**5. Example topics:** three abstract numbers; login, admin and security-level access (reused from the Logical Operators page).

**6. Why it reads smoothly**
- An English sentence, then the code that says the same thing. The reader can translate in both directions.
- The comments in the real-life example tabulate the outcomes for several inputs.

**7. Weaknesses**
- Mostly a repeat of the operators page.
- Abstract a/b/c values.
- No output for the three main examples.

---

## 21. If...Else Real-Life Examples

**1. Order of ideas:** seven examples, each with a one-line lead-in and nothing else:
- door code;
- positive/negative/zero;
- voting age;
- voting plus citizenship (nested);
- even/odd with `%`;
- temperature bands;
- access control.

**2. Sentence shape**
- Lead-ins are either "This example shows how you can use if..else to..." or a terse imperative ("Find out if a number is even or odd:", "Check temperature:").
- 1 sentence comes before the first code box.
- No output is shown for any example.

**3. Assumes / teaches / used before taught:** it relies on `%` from Arithmetic without a reminder of what it does. It teaches nothing new.

**4. Questions / exercises:** none. Next is the Conditions Code Challenge ("make a decision with if and else").

**5. Example topics:** door code, sign of a number, voting (twice), even/odd, temperature, access control.

**6. Why it reads smoothly:** it is a gallery. Short, uniform blocks the reader can skim and run.

**7. Weaknesses**
- No explanation, no output and no progression; it is a list of snippets.
- Two of the seven are repeats from earlier pages.
- It would work better as exercises ("write a program that decides if a number is even") than as answers.

---

## 22. Switch

**1. Order of ideas**
- Purpose: instead of many if/else statements.
- A restaurant-menu analogy (choose 1, 2 or 3; otherwise nothing).
- A definition.
- A syntax template with case, break and default.
- "This is how it works:" followed by a five-step bulleted list (evaluate once, compare, run the match, break stops it, default if no match).
- An example mapping day numbers to names, with the output as a comment.
- H2 "The break Keyword": prose only (stops further testing, saves time).
- H2 "The default Keyword": a definition, an example where nothing matches so default runs, and a note that a final default needs no break.

**2. Sentence shape**
- Short sentences (4–15 words).
- The analogy is written as four tiny parallel sentences ("If you choose 1, you get...").
- **The "This is how it works:" numbered mechanism list is the clearest explanation of control flow in the set.**
- 6 sentences come before the first code box.

**3. Assumes / teaches / used before taught**
- Teaches: switch, case, break, default.
- Gap: it **never shows what happens without break** (fall-through). It only says break "stops" the switch, so the reader cannot understand why break matters.
- Gap: no switch on Strings, and no modern arrow syntax (`case ->`) or switch expressions, which are standard in current Java.

**4. Questions / exercises:** none. The Switch Code Challenge ("fix a customer order") follows.

**5. Example topics:** restaurant menu numbers (analogy only); day-of-week number to name; a weekend message.

**6. Why it reads smoothly**
- The analogy maps one-to-one onto the syntax (menu number to case, "nothing" to default).
- The five-step "how it works" list gives a mental model before the example.
- One concept per H2.

**7. Weaknesses**
- No fall-through demonstration, which is *the* switch bug.
- The rationale for break is about "saving execution time", which is the wrong reason; the real reason is correctness.
- It says "calculate" for what is really a lookup.
- Old-style switch only.

---

## Synthesis: repeatable patterns and lessons

## Openings
Almost every page opens with **one definitional sentence in the form "X is/are used to Y"** (Operators, Arithmetic, Assignment, Comparison, Strings, Math). Most pages give no motivation, no question and no story; the reader is in the code within two sentences. The pages that read best open differently:
- **from a need:** Booleans ("you will often need a type with two values");
- **from a problem:** Special Characters (a string that breaks);
- **from a link back plus a problem:** StringBuilder (you learned +, but strings can't change);
- **from an everyday analogy:** If, Else and Switch.

These are the minority, and they are noticeably clearer. The newer StringBuilder page is the model: link back, then problem, then solution, then analogy, then example.

## Sentence construction
- Sentences are short (typically 8–16 words), in the present tense, and mostly impersonal.
- One idea per sentence; subordinate clauses are rare.
- "You" appears in openings and analogies; "we" appears in walk-throughs ("we use", "we check").
- Very little hedging and no jokes, apart from the George Boole trivia and the playful variable names.
- Parallel sentence frames are used heavily. Numbers and Strings changes one word across three lead-ins, and Switch's analogy uses four identical clauses. Parallelism is the single biggest reason these pages feel easy.

## Introducing terms
- A term appears **in bold or code font in the sentence that defines it, with its symbol in parentheses**, as in "the addition assignment operator (+=)".
- A table (operator, name, description, example) often does the defining.
- A weakness that recurs: **umbrella words are used but never defined**. "Method", "object", "class", "expression", "operand", "condition" and "concatenation" all appear this way.

## Leading into examples
- The lead-in is almost always one sentence **ending in a colon that points at the code**.
- The frames are "In the example below, we use X to Y:", "You can also Z:" and "The X() method returns Y:".
- "You can also..." is the standard way to extend an idea by one step.
- The best device is **before and after with the same example** (ternary: "Instead of writing: / You can simply write:"). Second best is **"Potential Problem / The Safe Way"** headings.

## Ordering within a page
The usual sequence:
1. definition
2. simplest example (often with literals)
3. the same idea with variables
4. a table or list of the full set
5. a note or warning at the exact point of surprise (whole-number division, pow returns a double, the end index is excluded)
6. a "Real-Life Example" section
7. a link to the next page or reference

Each example changes **one thing** from the previous one.

## Explained versus shown
- These pages *show* far more than they *explain*: roughly 1–2 sentences per code box.
- Explanation, when it comes, is a causal walk-through after the code ("Since time is 20, the condition is false, so..."). The best walk-throughs add a **counterfactual** ("if it were 10, it would print...").
- Output is handled inconsistently. It may be a comment, a Result block, prose, or missing. It is missing entirely on Math, Ternary, Special Characters and If Real-Life.
- **Errors are never shown.** Uppercase `If`, an unescaped quote, a stray semicolon and a missing break are all described in words, but the reader never sees what Java actually does. This is exactly the owner's complaint: being asked "how would it error" without ever being shown an error.

## Five lessons for our course

1. **Use one fixed micro-shape per idea, and keep it.** The shape is: a one-sentence purpose, a one-sentence lead-in ending in a colon, a short code box, the output, then a one-line "why". W3Schools reads smoothly because the shape never varies. We should keep that, but *always* include the output, in one consistent format.

2. **Open each lesson from a need or a problem, not a definition.** The best W3Schools pages (StringBuilder, Special Characters, Booleans, If) start with "you need..." or "this breaks...". Link back to the previous lesson in the first line, then give the problem, then the new tool.

3. **Show the failure, not just the rule.** For every warning, show the broken code and the exact compiler error or wrong output, then the fix. Cases include case sensitivity, `=` vs `==`, `==` on Strings, whole-number division, a missing break, a stray semicolon and an unescaped quote. Use paired headings in the "what goes wrong / the safe way" style. Never ask a learner to predict an error we have not shown them first.

4. **Never use what we have not taught, and define the umbrella words.** Each lesson should list its prerequisites and use nothing outside them. W3Schools shows if/else before its chapter, bitwise rows in a table, dot-calls with no explanation, and the zero-based rule after the example that needs it. Give "method", "expression" and "condition" a one-line plain definition the first time they appear.

5. **Change one thing per example, use fresh and varied topics, and end with practice that matches the teaching.** W3Schools' step-by-step variation (literal, then variable, then a counterfactual value) works well. Its topics are thin and repeated: voting age four times, time-of-day greetings three times, x/y everywhere. It also has no in-page practice. Our lessons should use distinct, purposeful scenarios and close with short exercises that use only that lesson's material. Mark optional depth as "(Optional)", as the ternary page does.

---

## W3Schools Java tutorial, part C: loops, arrays, methods, and practice formats

Research notes for writing our own beginner Java course. Nothing below copies W3Schools text or examples. Short quotes (15 words or fewer, at most three per page) are marked with quotation marks and labelled "Quote". Everything else is paraphrase.

## How this was gathered, and its limits

- Every page was read through WebFetch, which returns a summary of the page made by a small model, not the raw page. Most pages were fetched twice with different prompts: once for structure and once for writing style. Sentence counts and average lengths are that model's estimates, so treat them as approximate (within a sentence or two, and a few words).
- Direct download of the raw HTML was blocked in this environment, so content that the site loads with JavaScript after the page opens could not be seen. That affects three things:
  - **Exercise questions** (`exercise.asp?x=xrcise_...`). Every stored copy showed only the "Congratulations, you completed..." screen and the button labels, never a live question.
  - **Code Challenge tasks** (`java_challenges_*.asp`). Only the title, a one-line generic prompt, and the Check Code and result panel were visible. Starter code, expected output and hints, if they exist, are loaded by script.
  - **Quiz**. Only Question 1 was visible.
- To see how in-page exercises used to be posed, I read an older copy of the tutorial on coursera.w3schools.com. It still has the "Test Yourself With Exercises" box. It is labelled as the older format wherever it is used below.
- The live tutorial sequence (from the Previous and Next links) is: ... Switch challenge → **While Loop → Do/While → While Real-Life → While challenge → For Loop → Nested Loops → For-Each → For Real-Life → For challenge → Break/Continue → Arrays → Arrays Loop → Arrays Real-Life → Multidimensional → Arrays challenge → Methods → Methods challenge → Method Parameters → Return → Parameters challenge → Overloading → Scope → Recursion** → OOP.

Common features of every lesson page, so they are not repeated in each entry:
- H1 title, then Previous, "Try Adventure Mode" and Next links, then the article, then Previous and Next again.
- Each runnable example sits under an H3 heading "Example" and is followed by a green "Try it Yourself »" button that opens the code in an online editor.
- On the live pages there is **no question, exercise or quiz inside any lesson**. Practice lives on separate pages: an inline "Code Challenge" page in the Next chain, the Exercises hub, and the Quiz.

---

## 1. While Loop (`java_while_loop.asp`)

**1. Order of ideas**
- H2 "Loops":
  - Defines a loop by what it does: it repeats a block while a condition holds (1 sentence).
  - Gives the reason loops are useful: they save time, reduce errors and make code readable (1 sentence).
- H2 "Java While Loop": defines `while` (1 sentence).
- H3 "Syntax": a template box with a placeholder comment.
- A lead-in sentence: "in the example below..." states what the loop will do.
- Example (counting up from 0 while under 5) and a Try it button.
- **Warning note**: if you forget to increase the counter, the loop never ends.
- A friendly aside on why the counter is named `i`: it is a short, conventional name, short for index or iterator. This paragraph also coins the word "counter".
- H2 "Countdown Example":
  - Extends the idea: loops can also count down (2 sentences).
  - Example, Try it.
- H2 "While Loop With False Condition":
  - Contrasts with the earlier examples: so far the condition started true; now it starts false (2 sentences).
  - Example in which the body never runs.
  - A note that a while loop may never run, which **previews the next page** (do/while).

**2. Sentence shape**
- 15 to 18 words on average. The notes are shorter.
- Three sentences come before the first code box.
- Terms are defined by function in the same sentence that names them. "Condition" is used without a definition; it is assumed from the If chapter.
- Every lead-in ends in a colon and says what the code will do.
- No output is shown, in a box or in a comment. Output is described in prose, or carried by the printed string itself (the false-condition example prints a message saying it will never be printed).
- Snippets only: no class and no `main`.
- Reader voice is "you". "We" appears once, in the aside about `i`.
- Quote: "otherwise the loop will never end!"

**3. Assumes and teaches**
- Assumes: `int` variables, comparison operators, `println`, booleans and conditions.
- Teaches: the `while` loop, the counter idea, infinite loops, and the fact that a loop can run zero times.
- **Used before taught**: `i++` is never named; it is only covered by the phrase "increase the variable". `countdown--` is used in the countdown with no explanation at all.

**4. Questions**: none on the page. The While Code Challenge comes two pages later, after Do/While and Real-Life.

**5. Example topics**: count 0 to 4; countdown from 3 to a final message; start value already past the limit.

**6. Why it reads smoothly**
- Definition, then template, then the smallest example, then the most common mistake right where it would happen.
- The conversational aside about `i` answers a question the reader really has.
- The closing note sets up the next page, so the next page feels needed.

**7. Weaknesses**
- The decrement operator is never explained.
- No output is shown, so a reader without the editor cannot check their understanding.
- "Never ends" is not explained: what does the learner actually see? A frozen program, endless printing?
- Snippets without `main` give no hint of where the code goes.

## 2. Do/While Loop (`java_while_loop_do.asp`)

**1. Order of ideas**
- H2 "The Do/While Loop": a 3-sentence definition. It is a variant of `while`; the body runs once before the condition is checked; then it repeats while the condition is true.
- H3 "Syntax": template box.
- **Warning note**: the semicolon after the closing `while (...)` is required.
- H2 "Do/While Example":
  - Lead-in of 2 sentences, which already mentions "runs at least once".
  - Example counting 0 to 4, Try it.
  - A repeated warning to increase the counter.
- H2 "Condition is False from the Start":
  - Links back to the while page: there, a false condition means zero runs.
  - Contrast sentence: do/while always runs once.
  - Lead-in: the variable starts at 10.
  - Example, Try it.
- A bold **"Summary:"** paragraph restating the difference.
- A closing paragraph on when this is useful: showing something once, or asking for input before checking it.

**2. Sentence shape**
- Short sentences, 10 to 15 words.
- Three sentences before the first code box.
- Each H2 does exactly one job. The contrast with `while` is made in two separate one-sentence paragraphs, then summarised again.
- No output is shown.
- Quote: "The do/while loop is a variant of the while loop."

**3. Assumes and teaches**
- Assumes the while page, and reuses its counter and false-condition examples almost exactly.
- Teaches the do/while syntax, the required semicolon, and the at-least-once rule.
- It mentions "user input" as a use case, but input (Scanner) comes much later in the course. Fine as a mention, but there is no example.

**4. Questions**: none.

**5. Example topics**: count 0 to 4; start value 10 runs once.

**6. Why it reads smoothly**
- The page is built as a mirror of the while page: same examples, one changed behaviour. The difference stands out because everything else stays the same.
- The explicit "Summary:" paragraph tells the reader what to take away.
- The syntax trap (the semicolon) is flagged right under the syntax.

**7. Weaknesses**
- It is repetitive: the at-least-once idea is stated four or five times.
- There is no realistic reason to use do/while that a beginner can run at this point.
- No output is shown.

## 3. While Loop Real-Life Examples (`java_while_loop_reallife.asp`)

**1. Order of ideas**
- One H2, "Real-Life Examples":
  - Lead-in, then a countdown example (almost the same as the while page's countdown), Try it.
  - Lead-in naming the combination "while loop plus if/else", then a one-line task statement in the form "Print X if Y", then an example over dice values 1 to 6, Try it.
  - A 2-sentence explanation of which values print which message.

**2. Sentence shape**
- Both lead-ins open with the same formula, "To demonstrate a practical example of the while loop..."
- One-sentence intros. The output is explained in prose after the code.

**3. Assumes and teaches**
- Assumes if/else from the Conditions chapter, which comes earlier.
- Teaches nothing new. It combines a loop with a condition inside it, which is a real step.
- **Used before taught**: the `--` operator again.

**4. Questions**: none. The Next link goes straight to the While Code Challenge.

**5. Example topics**: rocket-style countdown; dice game that celebrates a six.

**6. Why it reads smoothly**: it is very short, it uses one formula sentence, and the task line reads like a requirement ("print this when that").

**7. Weaknesses**
- "Real-life" is a stretch, and the first example duplicates the earlier countdown.
- Only two examples.
- The task line is phrased like an exercise, but the answer sits directly below it, so the learner never gets to try it.

## 4. While Loop Code Challenge (`java_challenges_while_loop.asp`)

See section 26 (practice formats). Title: "Challenge: Count from 1 to 5". The one-line prompt is generic ("Test your understanding of ... by completing a small coding challenge"). A Check Code button compiles and runs the learner's code and shows Result and Error tabs. The specific instructions are not in the static page.

## 5. For Loop (`java_for_loop.asp`)

**1. Order of ideas**
- H2 "Java For Loop": one sentence. Use `for` when you know how many times to loop, instead of `while` (a link back to the while page).
- H3 "Syntax": a template with Statement 1, 2 and 3, then one sentence for each statement. Each statement name is bold, with its role in the same sentence ("runs once before", "condition", "runs every time after").
- H2 "Print Numbers":
  - Lead-in, example printing 0 to 4, Try it.
  - H3 "Example explained": three bullets mapping each statement to the example's actual code.
- H2 "Print Even Numbers": lead-in, example, Try it.
- H2 "Sum of Numbers": lead-in, example, Try it.
- H2 "Countdown": lead-in, example, Try it.
- H2 "For Loop With False Condition": links back to the while page ("just like a while loop..."), example, then 2 sentences on why nothing prints.

**2. Sentence shape**
- About 13 words on average. The longest is about 18.
- **Only one sentence before the first code box.**
- Each H2 is one task-shaped heading followed by a one-sentence lead-in ("This example prints/calculates ...:") and the code. The pattern repeats four times.
- No output is shown at all, in comments or boxes. Snippets only.
- No comments in the examples.
- The word "iteration" never appears.
- Quote: "Statement 3 increases a value each time the code block has run"

**3. Assumes and teaches**
- Assumes the while page, `+=` and `++`.
- Teaches the three-part header, stepping by two, accumulating a sum, counting down, and zero-run loops.
- `i++` is explained only indirectly, through Statement 3. The accumulator pattern (a sum starts at 0) is shown, but the pattern is not named.

**4. Questions**: none. The For challenge comes three pages later.

**5. Example topics**: count 0 to 4; even numbers to 10; sum 1 to 5; countdown 5 to 1; a loop that never starts.

**6. Why it reads smoothly**
- The "Example explained" bullets tie the abstract Statement 1, 2 and 3 to concrete code immediately.
- Headings name the task ("Print Even Numbers", "Sum of Numbers"), so the page can be scanned as a list of recipes.
- One short idea per heading. Each example changes only one thing from the one before.

**7. Weaknesses**
- No output is shown for any example, including the sum, where the learner most needs to check the result.
- The order of execution (check, body, update, check...) is never traced step by step.
- Off-by-one (`<` versus `<=`) is not discussed, even though the even-numbers example quietly includes the end value.
- Variable scope of `i` is postponed to the Scope page.

## 6. Nested Loops (`java_for_loop_nested.asp`)

**1. Order of ideas**
- H2 "Nested Loops":
  - Defines a nested loop as a loop inside a loop (2 sentences).
  - States the rule that the inner loop runs fully once for each outer pass (1 sentence, ending in a colon).
  - Example: an outer loop of 2 and an inner loop of 3. Comments in the code state how many times each runs. Try it.
- H2 "Multiplication Table Example":
  - Lead-in, code, then a **separate plain-text output box** showing the 3×3 grid. Try it.
  - A closing sentence: nested loops suit tables and grids, with a **forward link** to multidimensional arrays.

**2. Sentence shape**
- Short sentences. Three before the first code box.
- "Inner loop" and "outer loop" are introduced in quotation marks as the terms are coined.
- This is one of the few pages with a real output box.

**3. Assumes and teaches**
- Assumes the for loop and `print` versus `println` (the table needs `print` for each cell and `println` at the end of each row). Whether that difference was taught clearly earlier is not checked here.
- Teaches nesting and run counts.

**4. Questions**: none.

**5. Example topics**: run counts of outer and inner loops; a small times table.

**6. Why it reads smoothly**
- Comments inside the code that say how many times each loop runs work like a built-in trace.
- The visible output grid makes the nested behaviour obvious.
- The forward link explains why this matters.

**7. Weaknesses**
- Only two examples, and no trace of the order of `(i, j)` pairs.
- No mention of nesting a while inside a for, or of breaking out of an inner loop only.
- The total-iterations idea (outer × inner) is implied but never stated.

## 7. For-Each Loop (`java_foreach_loop.asp`)

**1. Order of ideas**
- Intro sentence: there is a for-each loop used only to go through the elements of an array (or other collection).
- Syntax box.
- Contrast with a regular `for`: no counter and no length needed, so it is simpler.
- Lead-in, example over an array of car names, Try it.
- Lead-in, the same with numbers, Try it.
- **Note box: don't worry if arrays are unclear yet**, with a forward link to the Arrays chapter.

**2. Sentence shape**: one sentence before the syntax box. Very short page.

**3. Assumes and teaches**
- **Uses arrays three pages before the Arrays chapter.** The page admits this openly in the reassurance note.
- Teaches the for-each syntax.

**4. Questions**: none.

**5. Example topics**: list of car brands; list of integers.

**6. Why it reads smoothly**: it is tiny, and the honesty of the "don't worry" note lowers anxiety.

**7. Weaknesses**
- **This is a sequencing error that the page apologises for instead of fixing.**
- The same content appears again, better placed, on Arrays Loop (section 12).
- A learner here has never seen `{...}` array literals or `String[]`.

## 8. For Loop Real-Life Examples (`java_for_loop_reallife.asp`)

**1. Order of ideas**
- One H2 with five examples. Each has a one-sentence lead-in, code and Try it:
  - count by tens;
  - even numbers (repeats the For page);
  - a times table for one number;
  - seat numbering;
  - factorial.
- After the last example, a 2-sentence definition of factorial with a worked product.

**2. Sentence shape**
- One-sentence lead-ins, several starting "In this example, we create a program that...". This page uses "we".
- Output is shown in a comment only for factorial.

**3. Assumes and teaches**
- Assumes `+=`, `*=`, string concatenation, `++`.
- Teaches nothing new. It shows patterns: stepping, accumulating a product, labelled output.
- **Factorial is used before it is defined**: the definition comes after the code.

**4. Questions**: none. Next is the For Code Challenge.

**5. Example topics**: counting by tens, evens, a times table, seat numbers, factorial.

**6. Why it reads smoothly**: the formula is predictable (one sentence, then code), and the topics are recognisable from everyday life.

**7. Weaknesses**
- It duplicates earlier examples (evens).
- The definition comes after the factorial code.
- Little output is shown.
- "Real-life" examples are still toy counting.

## 9. For Loop Code Challenge (`java_challenges_for_loop.asp`)

Title "Challenge: Count to 5", with the same generic prompt and Check Code panel (see section 26). It is placed after Nested, For-Each and Real-Life, not right after the For Loop page.

## 10. Break and Continue (`java_break.asp`)

**1. Order of ideas**
- H2 "Break":
  - **Links back**: you have already seen `break` in `switch` (2 sentences).
  - Extends it: `break` also exits a loop (1 sentence).
  - Lead-in ("This example stops the loop when i is equal to 4:"), example, Try it.
- H2 "Continue":
  - Defines `continue` as skipping one iteration (1 sentence).
  - Lead-in, example, Try it.
  - **"Good to Remember" box**: two bullets contrasting the two keywords.
- H2 "Combining Break and Continue": a one-sentence intro, lead-in, example, Try it.
- H2 "Break and Continue in While Loop": a one-sentence extension, then two examples (break, continue), each with Try it. The continue example increments the counter before `continue`, so it avoids an infinite loop, but the page does not point this out.
- H2 "Real-Life Example":
  - Setup sentence: "Imagine processing a list of numbers."
  - Example over an `int[]` that skips negatives and stops at zero.
  - **Note: don't worry if this is unclear**; arrays are in the next chapter.

**2. Sentence shape**
- About 4 sentences before the first code box.
- The lead-ins are exact specifications of behaviour ("skips printing 2 and stops at 4:"). This is the clearest lead-in style in this section of the tutorial.
- No output boxes.
- Quote: "You have already seen the break statement."

**3. Assumes and teaches**
- Assumes switch, for and while.
- Teaches break, continue and their contrast.
- **Uses arrays and for-each before the Arrays chapter** in the real-life example, with an apology note again.

**4. Questions**: none.

**5. Example topics**: stop at a value; skip a value; both; the same in while; filtering a list of numbers with negatives and a zero sentinel.

**6. Why it reads smoothly**
- It opens from something known (switch).
- Precise lead-ins.
- The two-bullet contrast box.
- It escalates step by step: each alone, then together, then in the other loop type, then a realistic use.

**7. Weaknesses**
- The danger of `continue` in a while loop (skipping the increment) is the key trap, and it is shown but not named.
- No output is shown, so "skips 4" must be taken on trust.
- The array example comes too early again.
- `break` in nested loops (it only exits the inner loop) is not covered.

## 11. Arrays (`java_arrays.asp`)

**1. Order of ideas**
- H2 "Java Arrays":
  - Defines an array as many values in one variable (1 sentence).
  - Declaration: the type with square brackets (1 sentence), then a declaration box.
  - 2 sentences on filling it with a curly-brace list, then a box.
  - One sentence, then an int array box.
- H2 "Access the Elements of an Array":
  - Access by index (1 sentence), lead-in, example (output in a comment), Try it.
  - **Note: indexes start at 0.**
  - **Analogy**: "Think of an array as numbered boxes", then a two-column Index | Element table.
- H2 "Change an Array Element": one sentence, a syntax line, an example (output in a comment), Try it.
- H2 "Array Length": one sentence, example, Try it.
- H2 "The `new` Keyword":
  - Create by size, fill later (2 sentences), example, Try it.
  - Contrast: if you know the values, use the shortcut (2 sentences). A side-by-side "with new" versus "shortcut" box.
  - **Warning**: you cannot give a size and a value list together.
  - A two-bullet list of the two legal forms.
  - **Tip**: when to use each.

**2. Sentence shape**
- 12 to 13 words on average. Two sentences before the first code box.
- Mostly "you", with one "we".
- Terms (index, element) are not bolded or formally defined. They arrive inside sentences and through the analogy and table.
- Lead-ins end in a colon.
- Output appears as a trailing `// Outputs ...` comment. This is the first page in this section to show output consistently.
- Snippets only.
- Quote: "Think of an array as numbered boxes, where each box stores an element:"

**3. Assumes and teaches**
- Assumes String and int, and assignment.
- Teaches declaration, literals, indexing, change, `.length` and `new`.
- It does not say that `.length` has no parentheses, unlike String's `length()`, which was taught earlier and is an easy source of confusion.
- **Not taught**: what happens with a bad index (ArrayIndexOutOfBoundsException), and that the size can never change. It is only implied by "fixed number".

**4. Questions**
- None on the live page.
- The older version had a "Test Yourself" box with one fill-in task: write the missing declaration before a given value list.

**5. Example topics**: car brands; a few integers.

**6. Why it reads smoothly**
- The analogy plus the index table is the best visual aid in this section.
- One operation per heading (access, change, length, create).
- The rule "indexes start at 0" sits right after the first access example, where it surprises the reader.

**7. Weaknesses**
- The out-of-bounds error, which is the most common beginner crash, is missing.
- The "with new" and "shortcut" box declares the same variable twice, so it would not compile if run as one program.
- The `new` section (added later) is heavier than the rest, with a warning, a list and a tip in a row.
- Loops over arrays are deferred, although the learner has already been shown them twice.

## 12. Arrays Loop (`java_arrays_loop.asp`)

**1. Order of ideas**
- H2 "Loop Through an Array":
  - Use `for` with `length` (1 sentence).
  - Lead-in, example with strings, Try it.
  - "Here is a similar example with numbers" (2 sentences), example, Try it.
- H2 "Calculate the Sum of Elements": a bridge sentence ("now that you know arrays and loops..."), example with a comment, Try it.
- H2 "Loop Through an Array with For-Each":
  - Re-introduces for-each, syntax box.
  - **How to read the syntax aloud**: the colon means "in".
  - Lead-in, example, Try it.
  - A line-by-line reading of that example in plain English.
  - Contrast with a regular `for` (2 sentences).
  - When you need the index, use a regular for (2 sentences). Example printing a position plus a name, Try it.
  - **Note**: for-each is for reading. Use an indexed loop to change elements or when the position matters.

**2. Sentence shape**
- Two sentences before the first code box.
- The bridging sentences ("Now that you know...", "Here is a similar example...") make each step feel earned.
- The read-aloud translation of syntax is a notable device.
- Quote: "The colon (:) is read as \"in\"."

**3. Assumes and teaches**
- Assumes for, for-each (already shown on the For-Each page), `+=`, and `(i + 1)` inside string concatenation.
- Teaches iterating with length, summing an array, and choosing between for and for-each.

**4. Questions**: none.

**5. Example topics**: car brands; numbers; sum; named seats with positions.

**6. Why it reads smoothly**
- Each example differs from the last by one thing.
- Reading syntax aloud.
- The "when to choose which" guidance comes with the example that needs the index.

**7. Weaknesses**
- It repeats the For-Each page almost entirely, which shows that the earlier page was out of place.
- `(i + 1)` inside concatenation is a subtle precedence point and is not explained.
- The sum output is not shown.

## 13. Arrays Real-Life Examples (`java_arrays_reallife.asp`)

**1. Order of ideas**
- One H2 with five examples. Each has a one-sentence lead-in, code and Try it:
  - average of ages;
  - lowest age;
  - skip negatives and stop at zero (repeats the Break page);
  - highest and lowest together;
  - seat list with positions (repeats Arrays Loop).
- From the third example on, the lead-ins switch to **task form** ("Create a program that ...").

**2. Sentence shape**: one sentence per example, the formula "To demonstrate a practical example...". Code comments carry the explanation.

**3. Assumes and teaches**
- Assumes if, for-each, break and continue.
- **Used without explanation**:
  - the C-style declaration `int ages[]`, which differs from every earlier page;
  - a `float` sum so that the division gives decimals. The integer-division trap is avoided silently instead of being taught.
- Teaches the patterns average, minimum and maximum (start from the first element).

**4. Questions**: none, although the task-form lead-ins look like exercises with the answer printed directly below.

**5. Example topics**: ages (average and lowest), number filtering, highest and lowest, seats.

**6. Why it reads smoothly**: it is a predictable list of recipes for the standard array algorithms.

**7. Weaknesses**
- Inconsistent declaration syntax.
- The silent float trick hides a real lesson.
- Duplicated examples.
- Task statements with no chance to attempt them.

## 14. Multidimensional Arrays (`java_arrays_multi.asp`)

**1. Order of ideas**
- H2 "Multidimensional Arrays":
  - Definition: an array of arrays.
  - Use: rows and columns.
  - How to write one: each row in its own braces, ending in a colon.
  - A declaration box, a sentence plus a bullet list naming each row's contents, then "Think of it like this:" and a **grid image** of rows and columns.
- H2 "Access Elements":
  - Two indexes, row first.
  - **"Remember" box**: start at 0, so row 1 is the second row.
  - Two access examples (output in comments), each with Try it.
- H2 "Change Element Values": one example.
- H2 "Rows and Columns (Lengths)":
  - `.length` for rows, `[i].length` for columns.
  - Example on an array whose rows differ in length.
  - **Note**: rows can differ in length, and that is valid.
- H2 "Loop Through a Multidimensional Array": a nested `for` example printing positions and values, then a nested for-each example.

**2. Sentence shape**
- Three sentences before the first code box.
- One-sentence paragraphs, with visual reinforcement (bullets naming the rows, a diagram).
- Output appears in comments.
- Quote: "A multidimensional array is an array that contains other arrays."

**3. Assumes and teaches**
- Assumes arrays and nested loops (which were linked forward to this page).
- Teaches 2D literals, `[r][c]` access, changing values, row and column lengths, jagged rows (shown but not named), and nested iteration.
- The for-each over rows uses `int[] row` as the loop variable, which is new and not commented on.

**4. Questions**: none. Next is the Arrays Code Challenge ("Create a Simple Array").

**5. Example topics**: a small 2-row grid of integers.

**6. Why it reads smoothly**
- It uses the same small grid throughout, so the reader learns the data once and then only learns operations.
- The diagram plus the bullets name the coordinates before the access syntax.
- The "Remember" box sits where the off-by-one confusion happens.

**7. Weaknesses**
- The image has no alt text and no textual equivalent.
- The meaning of `int[] row` in the for-each is not explained.
- No realistic use (seating chart, game board).
- The challenge that follows only asks for a "simple array", so the 2D content is never practised there.

## 15. Arrays Code Challenge (`java_challenges_arrays.asp`)

Title "Challenge: Create a Simple Array", with the generic prompt and Check Code panel. It comes after the 2D page, but its title points back to the first array page.

## 16. Methods (`java_methods.asp`)

**1. Order of ideas**
- Four tiny intro paragraphs:
  - a method is code that runs only when called;
  - you can pass in data called parameters;
  - methods are also called functions and perform actions;
  - why use them: reuse (the question "Why use methods?" is answered right away).
- H2 "Create a Method":
  - Must be inside a class; name plus parentheses; mentions built-ins like `println`.
  - Example of an empty method inside `class Main`.
  - H4 **"Example Explained"**: three bullets.
    - The name.
    - `static` means it belongs to the class, with a **forward reference** to objects later.
    - `void` means no return value, with a **forward reference** to return values later.
- H2 "Call a Method":
  - Name plus `()` plus `;` (1 sentence).
  - Full program, output as `// Outputs` comments, Try it.
  - Extension: you can call it several times.
  - Example with three calls, Try it.
- A closing paragraph **linking forward** to Method Parameters.

**2. Sentence shape**
- About 13 words on average. Mostly one-sentence paragraphs.
- About seven sentences before the first code box. This is front-loaded with motivation.
- "You", never "we".
- Unlike the loop pages, the examples include the full `public class Main` and `main`, because placement is the lesson here.
- Quote: "A method is a block of code which only runs when it is called."

**3. Assumes and teaches**
- Assumes the class and `main` boilerplate (shown since chapter 1 but never explained).
- Teaches declaring and calling.
- `public` and `String[] args` remain unexplained.
- It does not say whether a method can be declared above or below `main`.

**4. Questions**
- None on the live page. The Methods Code Challenge ("Create a Welcome Message") comes immediately next and needs only what this page taught.
- The older version had a fill-in task: insert the call inside an otherwise empty `main`.

**5. Example topics**: a method that prints a fixed "I ran" style message.

**6. Why it reads smoothly**
- "Why use methods?" is asked and answered before any syntax.
- "Example Explained" bullets defer `static` and `void` honestly ("you'll learn this later") instead of overloading the page.
- Calling one method three times makes reuse visible.

**7. Weaknesses**
- The reuse example prints the same fixed line three times, which does not really show why reuse helps.
- No example of a method that actually avoids duplicated logic.
- "Functions" is mentioned and dropped.
- `static` is explained through "belongs to the Main class", which means nothing yet.

## 17. Methods Code Challenge (`java_challenges_methods.asp`)

Title "Challenge: Create a Welcome Message", with the generic prompt and Check Code panel. It is placed immediately after the Methods page, so it tests only declaring and calling.

## 18. Method Parameters (`java_methods_param.asp`)

**1. Order of ideas**
- H2 "Parameters and Arguments":
  - Info can be passed as parameters, which act as variables inside the method (2 sentences).
  - Placement inside the parentheses, comma-separated (2 sentences).
  - A **2-sentence lead-in that describes the coming code precisely**: a method taking a String; when called, it prints it with a fixed surname.
  - Example called with three different names, output in comments, Try it.
  - **Defines "argument" afterwards, using the example**: the parameter is the name in the declaration; the values passed in are the arguments.
- H2 "Multiple Parameters":
  - A one-line intro ending in a colon. Example with a name and an age, three calls, output in comments, Try it.
  - **Note** (long sentence): the call must match the number and order of the parameters.
- H2 "A Method with If...Else": a one-line intro ("it is common to..."), an access-by-age example with comments in each branch, output in a comment, Try it.

**2. Sentence shape**
- 2-sentence paragraphs. Six sentences before the first code box.
- **The term "argument" is introduced after the example**, by pointing at parts of the example just seen. This is the clearest term introduction in this section.
- Quote: "When a parameter is passed to the method, it is called an argument."

**3. Assumes and teaches**
- Assumes the Methods page, String concatenation and if/else.
- Teaches parameters, arguments, multiple parameters and matching order.
- Not taught: what happens on a mismatch (a compile error); pass-by-value.

**4. Questions**
- None on the page. The Parameters challenge ("Create a Welcome Message to a User") comes after the **next** page (Return).
- The older version had a fill-in task with two blanks: add the parameter to the signature, and use it in the print line.

**5. Example topics**: first names with a shared family name; names with ages; an age gate (allowed or denied).

**6. Why it reads smoothly**
- The lead-in tells you exactly what the code will do, so reading the code is confirmation, not discovery.
- The same three people recur across examples.
- The definition of "argument" is anchored to code already understood.

**7. Weaknesses**
- The mismatch warning is a sentence, not a demonstration.
- The age-gate example prints from inside the method instead of returning, which is a habit later pages undo.
- No example where the same parameter name exists in `main` (scope confusion).

## 19. Return Values (`java_methods_return.asp`)

**1. Order of ideas**
- H2 "Return Values":
  - **Links back**: last page used `void`, which means no value (1 sentence).
  - To return a value, use a type such as `int` instead of `void`, plus `return` (1 sentence).
  - Example: one parameter, returns 5 plus it, output in a comment that shows the arithmetic. Try it.
  - Lead-in, example with two parameters returning their sum, Try it.
  - **A readability tip**: store the result in a variable. Example, Try it.
- H2 "Practical Example": a "simple and fun" lead-in, a method that doubles a number called inside a `for` loop over 1 to 5. No output shown. Try it.

**2. Sentence shape**
- Every paragraph is one sentence. Two sentences before the first code box.
- The output comment includes the working ("8 (5 + 3)"), which is a nice touch.
- Quote: "In the previous page, we used the void keyword"

**3. Assumes and teaches**
- Assumes parameters, `int`, and the for loop.
- Teaches the return type, the `return` keyword, and using or storing a returned value.
- **Not taught**:
  - that `return` ends the method;
  - that the type must match;
  - that a caller can ignore a return value;
  - the difference between printing and returning (the central beginner confusion).

**4. Questions**: none. The Parameters challenge comes next, so it is practised after return values even though it is titled for parameters.

**5. Example topics**: add five to a number; add two numbers; store a sum; double numbers in a loop.

**6. Why it reads smoothly**: it opens by explicitly contrasting with the previous page's keyword, and each example adds exactly one thing (one parameter, then two, then a stored result, then a loop).

**7. Weaknesses**
- It is the thinnest page relative to how hard the idea is.
- No print-versus-return contrast.
- No mention of control flow.
- The practical example hides its output.

## 20. Method Parameters Code Challenge (`java_challenges_methods_param.asp`)

Title "Challenge: Create a Welcome Message to a User", with the generic prompt and Check Code panel. It sits after Return.

## 21. Method Overloading (`java_methods_overloading.asp`)

**1. Order of ideas**
- Definition (bold term): the same name with different parameters (1 sentence, the only one before code).
- A signature-only box listing three same-named methods with different parameter types.
- Lead-in ("Consider the following example..."): two differently named add methods, one for int and one for double, Try it.
- **Contrast**: rather than two names for one job, overload one (1 sentence).
- Lead-in, example: one name, two versions, Try it.
- **Note**: allowed as long as the count or types of parameters differ.

**2. Sentence shape**
- Five body sentences in total. One sentence before the first code box.
- A **problem-then-solution structure**: show the clumsy way first, then the better way. This is the only page in the section built that way.
- No output shown.
- Quote: "Instead of defining two methods that should do the same thing, it is better to overload one."

**3. Assumes and teaches**
- Assumes return values and `double`.
- **`float` appears in the signature box and is never used or explained again.**
- Not taught:
  - how Java picks the version (by the arguments' types);
  - that the return type alone does not count;
  - why `println` itself accepts anything (a perfect motivating example, unused).

**4. Questions**: none. No challenge page for this topic.

**5. Example topics**: adding ints versus adding doubles.

**6. Why it reads smoothly**: the "before and after" pair makes the benefit obvious in seconds.

**7. Weaknesses**
- Too short.
- No output.
- The selection rule is missing.
- `float` appears unexplained.
- The signature box looks runnable but is not.

## 22. Scope (`java_scope.asp`)

**1. Order of ideas**
- H2 "Java Scope": variables are only reachable in the region where they are created, and this is called scope (2 sentences).
- H2 "Method Scope": available from the declaration down to the end of the method. Example with comments marking the "cannot use here" and "can use here" lines, Try it.
- H2 "Block Scope":
  - A block is the code between braces (1 sentence).
  - Block variables exist only inside, after declaration.
  - Example with a bare `{ }` block and boundary comments, Try it.
  - Extension: blocks belong to if, while and for, and loop variables exist only in the loop.
- H2 "Loop Scope":
  - A for-loop variable lives only in the loop. Example, Try it.
  - Three bullets: the loop has its own block; `i` lives there; it is destroyed when the loop ends.
- H3 "Why this matters": the consequence (you cannot use `i` after the loop) and the benefit (you can reuse the name). Example with two loops each declaring `i`, Try it.

**2. Sentence shape**
- Three sentences before the first code box.
- **The example code itself carries the lesson in comments** ("here x is not usable", "here it is"). Every illegal line is a comment, never live code.
- Quote: "A block of code refers to all of the code between curly braces."

**3. Assumes and teaches**
- Assumes methods, loops and blocks.
- Teaches method scope, block scope and loop scope.
- Not taught:
  - what error you get if you break the rule ("cannot find symbol");
  - shadowing;
  - that a method cannot see `main`'s variables. This is the scope fact most relevant to the methods chapter it sits in, and it is missing.

**4. Questions**: none.

**5. Example topics**: a single number variable in different regions; two loops reusing `i`.

**6. Why it reads smoothly**
- It moves from the widest region to the narrowest.
- The comments-as-annotations technique shows where a variable is visible without any prose.
- The "Why this matters" section converts a rule into a practical benefit.

**7. Weaknesses**
- It never shows the compiler error, so the learner cannot recognise it when it happens.
- It is placed in the methods chapter but never discusses method parameters or local variables across methods.

## 23. Recursion (`java_recursion.asp`)

**1. Order of ideas**
- H2 "Java Recursion":
  - Definition: a function calling itself; it breaks a hard problem into simpler ones (2 sentences).
  - **An honest difficulty note**: this may be hard, so experiment (2 sentences).
- H2 "Recursion Example":
  - Contrasts: adding two numbers is easy, adding a range is harder (2 sentences).
  - A one-line caption stating the task, then the example (sum 1 to 10 with if/else), Try it.
  - H3 "Example Explained": 3 sentences, then a **plain-text expansion trace** showing the calls unfolding (about six lines), then 1 sentence on why it stops.
- H2 "Halting Condition":
  - Analogy back to infinite loops (4 sentences): defines infinite recursion and the halting condition.
  - "It helps to see different examples" (3 sentences), then an example summing a range between two values.
  - **Warning**: easy to write one that never stops or uses too much memory; but done right it is efficient and elegant.
- H2 "Countdown with Recursion": lead-in, example, then 1 sentence explaining the self-call with n minus 1.
- H2 "Calculate Factorial with Recursion": lead-in, example, then a 3-sentence definition of factorial with the zero case.

**2. Sentence shape**
- About 14 words on average. **Six sentences before the first code** (the most of any page in this section).
- Explicit links to earlier ideas (loops, infinite loops).
- Quote: "Recursion may be a bit difficult to understand."

**3. Assumes and teaches**
- Assumes return values and if/else.
- Teaches recursion, the base case (called "halting condition") and infinite recursion.
- Not named:
  - the call stack;
  - `StackOverflowError`, the error the learner will actually see;
  - the conventional term "base case".
- **Factorial is defined after the code again**, as on the For Real-Life page.

**4. Questions**: none. No challenge for recursion.

**5. Example topics**: sum of 1 to N; sum of a range; countdown; factorial.

**6. Why it reads smoothly**
- The expansion trace is the single best explanatory device in this section: it shows the computation instead of describing it.
- The difficulty note normalises struggle.
- It links back to infinite loops, which the reader already understands.

**7. Weaknesses**
- Only the first example is traced.
- Topics overlap with the for-loop page (countdown, factorial, sums), but the page never compares loop and recursion versions side by side.
- The real error message is never shown.

---

## 24. Java Exercises hub (`java_exercises.asp`)

- One page lists **86 topic sets**, each linking to `exercise.asp?x=xrcise_<topic>1`, with a "0/86 done" counter (progress is saved when signed in, and points are awarded).
- The page describes the format as "a mix of 'multiple choice' and 'fill in the blanks' questions", with 3 to 9 per set.
- It states that the answer to every question is in the matching tutorial chapter. That is the only promise it makes that questions were taught first.
- In my range the sets are:

| Group | Sets (number of questions) |
|---|---|
| Loops | While (5), Do While (4), For (6), Nested (4), For-Each (5), Break and Continue (7) |
| Arrays | Arrays (8), Arrays and Loops (4), Multidimensional (8) |
| Methods | Methods (6), Parameters (6), Return Values (7), Overloading (4), Scope (4), Recursion (4) |

- **Mechanics** (from the button labels on the exercise pages):
  - Submit Answer;
  - on a wrong answer, "Wrong Answer!" and Try Again;
  - Show Answer and Hide Answer;
  - on a correct answer, Next Question;
  - at the end of a set, "Congratulations! You completed..." with a retake prompt (Yes or No), Next Exercise and share buttons.
- **No hint button and no link back to the tutorial chapter** on the exercise page itself.
- The live question text is loaded by script and could not be read. Every stored copy showed only the completion screen.

## 25. Exercise sets (how a question is posed)

- **Older format** (readable on the coursera.w3schools.com copy): every lesson ended with "Test Yourself With Exercises": a one-line imperative instruction above a short code snippet with a blank, and a "Start the Exercise" button. Examples of the shape, paraphrased:
  - **Methods**: "insert the missing part to call the method from main". The snippet has the method defined and `main` containing only a lone `;` where the call goes.
  - **Parameters**: "add a String parameter named fname and output a full name". Two blanks: the empty parameter list, and the slot before `+ " Doe"` in the print line.
  - **Arrays**: "create a String array called cars". The blank is everything before `= {...}`.
  - The first exercise of the whole Java set: insert the missing part so the code outputs Hello World, with a blank before `("Hello World");`.
- **Properties of this question style**:
  - It asks for one or two tokens, not a program.
  - The snippet is nearly identical to a lesson example, so it tests recall of syntax rather than understanding. The name, the values and even the printed string are taken from the lesson.
  - Because the code around the blank is given, the learner never decides structure.
  - It does guarantee "taught first", because the question is the lesson example with a hole in it.
- **Current format**: the hub says it is a mix of multiple choice and fill-in-the-blank, 3 to 9 per topic. The instruction box was removed from the lesson pages, so practice is now a detour away from the lesson. The exercise page offers no way back to the relevant paragraph.

## 26. Code Challenges (`java_challenges.asp` and the per-topic pages)

- The overview calls challenges interactive exercises where you write Java to reach a goal. The list on the overview page itself loads by script.
- **Per-topic pages** in my range:
  - While ("Count from 1 to 5");
  - For ("Count to 5");
  - Arrays ("Create a Simple Array");
  - Methods ("Create a Welcome Message");
  - Method Parameters ("Create a Welcome Message to a User").
- There are no challenges for do/while, nested loops, break/continue, multidimensional arrays, return values, overloading, scope or recursion.
- **How a challenge is posed** (static text): an H1 "... Code Challenge", an H2/H3 "Challenge: <short goal>", one generic sentence ("Test your understanding of <topic> by completing a small coding challenge."), an editor, a **Check Code** button, and a Result and Error panel showing "Compiling & running". The code is actually compiled and run. Any specific instructions, starter code or expected output are loaded by script and were not visible to me.
- **When it appears**: inline in the Next chain, at the end of a topic group:
  - While challenge after Do/While and Real-Life;
  - For challenge after Nested, For-Each and Real-Life;
  - Arrays after Multidimensional;
  - Methods right after Methods;
  - Parameters after Return.
- So challenges come **after the teaching**, every time. But their titles are the simplest task of the group ("count to 5", "simple array"). Later pages in the group (nested loops, 2D arrays, return values) are not what the challenge checks.

## 27. Java Quiz (`java_quiz.asp` → `quiztest.asp?qtest=JAVA`)

- 25 questions, no time limit, 1 point each. Described as unofficial.
- One question per screen: "Question 1 of 25", four plain-text options, a single Next button, and a link to the tutorial.
- Question 1 asks which line is the correct syntax to print a message, with three distractors taken from other languages (Python, C#, PHP).
- So distractors test **recognition of Java against other languages**, not understanding.
- It covers the whole tutorial in one go, with no chapter mapping. Feedback seems to come only at the end (the end screen was not visible).

---

## Synthesis

**Repeatable patterns.**
- Every page in this section is built from the same few parts:
  - an H2 heading that names one operation or task;
  - a one-sentence paragraph that defines or states it;
  - a lead-in sentence ending in a colon that says what the coming code will do;
  - a small code box;
  - a Try it button;
  - and, where a trap exists, a short note right after the example that springs it ("indexes start at 0", "don't forget to increase", "the semicolon is required").
- Sentences average 12 to 16 words. Most paragraphs are one sentence. Only one to three sentences come before the first code box, except where motivation is needed: Methods (about 7 sentences) and Recursion (about 6).
- New terms are introduced by function ("a loop that...", "this is called scope"), rarely bolded. The best introductions name a term *after* an example, by pointing at it ("argument", "counter", "inner/outer loop").
- Pages link backward explicitly ("you have already seen break", "in the previous page we used void") and set up the next page at the end (the false-condition note leads to do/while; nested loops lead to 2D arrays). That is why the sequence reads as a story.
- Each example changes exactly one thing from the previous one.
- The same tiny data set is reused across a page (one grid, three people, one car list), so attention goes to the new operation.

**Smoothness comes from restraint.** The pages are short because they leave things out: errors, edge cases, why, and how the computer actually executes the code. That is also their main weakness.

**Gaps the learner will notice.**
- No page in this range shows a compiler error or runtime exception. Missing are:
  - out-of-bounds indexes;
  - "cannot find symbol" for scope;
  - StackOverflowError;
  - an infinite loop's actual behaviour.
- Output is inconsistent: often missing (loops, overloading), sometimes a comment, rarely a box.
- Operators (`--`, `*=`) and ideas (factorial, integer division, `int ages[]`) appear unexplained.
- Arrays are used on two pages before the Arrays chapter and covered by "don't worry" notes instead of a reordering.
- "Real-Life" pages mostly repeat earlier examples, and print task-style statements with the answer directly underneath.

**How questions are asked, and the "taught first" guarantee.**
- The live lesson pages contain **no questions at all**. Practice is separated into three places:
  - (a) Code Challenges, placed in the Next chain after each topic group;
  - (b) 3 to 9 exercises per topic on a separate hub;
  - (c) a 25-question cross-topic multiple-choice quiz.
- The old in-page format guaranteed "taught first" mechanically: the question was a lesson example with one token blanked out. The cost was that it tested copying, not thinking.
- The current guarantee is only a promise ("the answer is in the chapter") plus placement after the lessons. Nothing maps each question to a specific paragraph. Challenge titles cover only the simplest page of a group, and several topics (return values, scope, recursion, overloading, 2D arrays) have no challenge at all. The quiz tests recognition of Java syntax against other languages.

**Five lessons for our course.**
1. **Keep the micro-structure, and make it strict**: one idea per heading → one-sentence statement → a colon lead-in that says exactly what the code will do → a minimal example that changes one thing → **always show the output** → a trap note in the place where the trap happens. Name terms right after the example, by pointing at it.
2. **Never use before teaching, and fix order instead of apologising.** Keep a prerequisite list for every page and check each example against it (operators, array syntax, definitions). If a "don't worry" note is needed, the order is wrong.
3. **Show the failures.** For every rule, show the real error message or behaviour: out of bounds, cannot find symbol, stack overflow, an infinite loop, integer division. Show print versus return side by side. This is the biggest thing W3Schools leaves out.
4. **Put a question in the lesson, right after the idea it tests, and tie each one to a paragraph.** Use questions that make the learner predict output or choose between two versions, not blank-filling of the example just shown. End each topic with a small write-a-program task whose instructions, starter code and expected output are visible, checked by running it, and covering the *whole* group, not just its first page.
5. **Trace execution, don't just describe it.** The recursion expansion trace and the nested-loop "runs 3 times" comments are the clearest moments in these pages. Do this for every loop, every method call and every return. Use fresh, varied example topics (not countdowns, cars, ages, seats, factorials, dice, or times tables), with real-life pages that pose genuinely new problems.
