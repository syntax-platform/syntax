# Review 1: Java course, chapters 1 and 2

Tags: **[S1]** wording (stiff, vague, empty, odd to a native reader, untaught word, makes you reread). **[S2]** asks about or relies on something not yet taught or shown. **[S3]** factual or technical inaccuracy. **[S4]** too long or dense, or out of order.

The draft is much cleaner than the rejected one. Most pages read smoothly, and the error lesson is genuinely good. But the faults the owner named are still there in smaller form:
- code is still described as acting by itself ("This is the line that prints", "Brackets work out a sum first", "The last line works out")
- some sentences still gesture at an idea without saying it ("the name of something in your program", "one of Java's own words")
- several words are used before they are taught: *statement*, *method*, *assign*, *character*, *Syntax*
- there are two or three real technical slips

**[S1]** One vocabulary decision affects the whole course. It calls `( )` **brackets** throughout, which is British usage. A US reader, and W3Schools, calls them *parentheses*, and to a US reader "brackets" means `[ ]`. Page 2 of the first lesson puts `String[] args` (square brackets) one line above `println(...)`, so "the text inside its brackets" is truly ambiguous there. The course also says **curly brace**, which is the American term, so it mixes the two dialects. Pick one and define it once on first use, for example: "the round brackets `( )`, also called parentheses". This counts as one item under S1, but it touches about 20 sentences.

The same goes for **small letter / capital**. Native readers, and every Java resource, say *lowercase / uppercase*. "A Small Letter for a Capital" reads like a translation.

---

## Chapter 1 intro

> "Run a real Java program, learn what each of its lines does, and make it print text and numbers."

**[S3]** This overpromises. Page 2 says that `public`, `static`, `void` and `String[] args` are "explained in later chapters", so the learner does not learn what each line does.
Rewrite: "Run a real Java program, see how it is put together, and make it print text and numbers."

> "You also meet the three errors every beginner sees first, and what each one means."

**[S1]** "You also meet" is present tense where future is meant, and "every beginner sees first" is an overclaim.
Rewrite: "You'll also see the three mistakes beginners make most often, and learn to read the message Java gives for each."

---

## Meet Java

### Page 1: What Java Is

This is the introduction the owner "almost dropped". It is better than before, but it is still three thin, flat paragraphs that never say why the learner should care or what they will be able to do by the end of the chapter. W3Schools' intro is no masterpiece, but it is concrete: "more than 3 billion devices", a list of uses, and "Why use Java?".

> "You write instructions in it, and the computer carries them out one at a time, in the order you wrote them."

This is fine, and it is the best sentence on the page.

> "## Where Java Runs" / "It runs Android apps, Minecraft: Java Edition, and the systems behind banks, online shops and airlines."

**[S3]** Android apps are *written* in Java (and Kotlin), but they don't run on Java's own runtime. A pedant will catch "runs Android apps".
Rewrite the heading as "Where Java Is Used", and the sentence as: "Programmers use it to build Android apps, Minecraft: Java Edition, and the systems behind banks, online shops and airlines."

> "Each lesson shows a short piece of Java, what it does when it runs, and why."

**[S1]** This is a stiff three-item list, and "and why" dangles: why what?
Rewrite: "Each lesson shows you a few lines of Java and what happens when they run, then explains why."

> "Then you try it yourself on the same page, with nothing to install."

**[S3]** This is not true of the course as built. Lessons span several pages, and the try-it happens on a separate workspace page.
Rewrite: "Then you write and run the code yourself, right here in the browser, with nothing to install."

**[S4]** The page lacks a goal for the chapter. Add one sentence, for example: "By the end of this chapter you'll have written a program that prints a launch report." That gives the space theme a purpose. As it stands, the rockets just appear.

### Page 2: A Whole Java Program

> "The notes go through it line by line."

This is fine.

> Note 1: "A Java program lives inside a **class**."

**[S1]** "Lives" is a soft metaphor that tells the learner nothing they can act on.
Rewrite: "All Java code goes inside a **class**. This class is named `Main`." Optionally add: "Its name starts with a capital letter."

> Note 2: "This line starts the **main method**, where the program begins."

**[S2]** "Method" is bolded as a term but never explained, so the learner gets a word with no meaning.
Either define it ("a **method** is a named block of code; `main` is the one Java runs first") or drop the jargon: "This line starts `main`, the part of the program Java runs first."

> "The words `public`, `static`, `void` and `String[] args` are explained in later chapters. For now, your code goes inside `main`."

**[S1]** This is the "what they mean comes later" pattern the owner rejected. `String[] args` is also not a word.
Tell the learner what to *do* with these words, not just that they will be explained: "You'll type this line the same way in every program. `public`, `static`, `void` and `String[] args` each have a job, which later chapters explain. For now, all your code goes between this line's `{` and its `}`."

> Note 3: "This is the line that prints. `System.out.println()` prints the text inside its brackets, and the text is written inside double quotes. So this program prints `Ready for launch`."

**[S1]** "This is the line that prints" is almost word for word the sentence the owner objected to ("This line does the printing"): the code acts by itself, and it chops the sentence. The note is also three sentences where one or two would do.
Rewrite: "`System.out.println()` prints whatever you put between its round brackets. Text goes inside double quotes, so this program prints `Ready for launch`."

**[S2]** The semicolon at the end of this line is never mentioned on this page. Page 3's test hint then tells the learner to "keep the semicolon". Add half a sentence: "The semicolon `;` at the end marks where the instruction stops."

### Page 3: Run Your First Program

> "Press **Run** to run the program."

**[S1]** "Run to run" is clumsy.
Rewrite: "Press **Run**. What the program prints appears under the code, in the **Output** panel."

> "The program prints the text between the double quotes. Change that text, press **Run** again, and the output changes with it."

This is fine.

> [shown when right] "`println` prints exactly the text between the double quotes, so new text there gives new output."

**[S1]** "So new text there gives new output" is stiff and reads like a formula.
Rewrite: "`println` prints exactly what's between the double quotes, so when you change that text, the output changes too."

### Page 4: Which line prints the text?

**[S4]** This question has almost no value. The note on page 2 said which line prints, and the learner has just edited that line. It tests nothing they could get wrong.
Replace it with something that makes them think. For example, show the program with `println` moved outside `main` and ask whether it runs. Or (better) ask "Which part of this line would you change to print something else?", with the choices `System`, `println` and the text in quotes.

> [shown when right] "`System.out.println()` is the instruction that prints. The other two lines set up the class and the main method around it."

**[S1]** Code is again the subject that acts, and "set up ... around it" is vague.
Rewrite: "You print with `System.out.println()`. The other two lines open the class and `main`, which every program needs around its code."

---

## Print Lines of Text

### Page 1: Print Lines of Text

> "`System.out.println()` prints the text you put between its brackets."

**[S1]** This repeats page 2 of the last lesson almost word for word, and the brackets/parentheses issue applies here too.

> "Each `println` prints its text and then moves to a new line. Two statements print two lines, in the order they are written:"

**[S2]** "Statement" is used here, and again on pages 2 and 3, but it is not defined until *Read an Error*, page 1 ("Each instruction in Java is called a **statement**").
Move that definition here, where it is first needed: "Each instruction that ends in a semicolon is called a **statement**. Two `println` statements print two lines, in the order you wrote them."

**[S4]** The definition of *statement* and the rule that a statement ends with a semicolon belong in this lesson, not two lessons later.

### Page 2: Put in order

> [shown when right] "Java runs the statements in main from top to bottom, and each `println` prints one line, so the lines come out in the order of the statements."

**[S1]** This is long, and "come out in the order of the statements" is stiff.
Rewrite: "Java runs the statements in `main` from top to bottom, and each `println` prints one line, so the output follows the order of your code."

### Page 3: Print a Checklist

> "End each statement with a semicolon `;`, as the first one does."

This is fine, but it is the first time the rule is stated (see S4 above). It also never says *why*. A short reason helps: "The semicolon tells Java where one statement ends."

The teach box repeats page 1's code exactly. Use different lines, so that the learner sees the pattern twice rather than the same lines twice.

### Page 4

This page is fine.

---

## Read an Error

### Page 1: When Java Finds a Mistake

> "Before Java runs a program, it checks the whole program. If it finds a mistake, it doesn't run the program at all, so nothing is printed, not even the lines above the mistake. Instead, Java gives an **error**: a message that names the problem."

**[S1]** The second sentence chains four clauses together. Split it: "If it finds a mistake, it doesn't run any of it. Nothing is printed, not even the lines above the mistake. Instead, Java shows an **error**: a message that says what is wrong and on which line."

> "Here, Syntax marks the line in yellow and says what to fix, and Java's own message is under **What Java Said**."

**[S1]/[S2]** "Syntax" appears here for the first time, unannounced. A beginner will read it as the programming word *syntax* (the grammar of a language), which this very lesson is about. The sentence becomes "Here, [grammar] marks the line in yellow", which makes no sense.
If Syntax is the product's name, introduce it on Meet Java page 1, or write "this site" here: "On this site, the line with the mistake is marked in yellow with a note on how to fix it. Java's own message appears under **What Java Said**."

> "Each instruction in Java is called a **statement**, and every statement ends with a semicolon `;`."

**[S3]** "Every statement ends with a semicolon" is not true. `public class Main {` and the `main` line have none, and the learner can see that in every program so far. Narrow the claim: "Each instruction inside `main`, like a `println`, is called a **statement**, and it ends with a semicolon `;`. The lines that open the class and `main` end with `{` instead."

> "`';' expected` means Java reached the end of the statement and expected a semicolon there."

This is fine.

### Page 2: Two More Errors

> "Text must be inside double quotes. Without them, Java reads the word as the name of something in your program:"

**[S1]** This is the "sentence of nothing" problem again, softened but not fixed. "The name of something in your program" points at a concept (named things) the learner has never seen. The only names they know are `System`, `out`, `println` and `Main`, so tie the explanation to those.
Rewrite: "Text must be inside double quotes. Without them, Java doesn't see `Ready` as text. It sees a name, like `System` or `println`, and looks for something in the program with that name:"

> "A **symbol** is a name in a program. `cannot find symbol` means Java looked for that name and found nothing called that."

**[S1]** "Found nothing called that" is clumsy; "that name ... called that" says the same thing twice.
Rewrite: "In Java's messages, a **symbol** is a name. `cannot find symbol` means Java looked for something named `Ready` and couldn't find it."

> "## A Small Letter for a Capital"

**[S1]** This heading is odd to a native reader.
Rewrite: "## Lowercase Instead of Uppercase", or "## Capital Letters Matter".

> "Java is **case-sensitive**: to Java, a capital letter and a small letter are different letters."

**[S1]** Rewrite: "Java is **case-sensitive**: it treats `S` and `s` as different letters, so `System` and `system` are different names."

> "Java knows `System`, but nothing called `system` with a small s."

**[S1]** This is an elliptical half-sentence, and it leaves the strange word in the message, *package*, unexplained. A learner will wonder what a package is.
Rewrite: "Java knows `System` with a capital S, but it has never heard of `system`. Don't worry about the word *package* in the message: it's Java's guess at what `system` was meant to be."

### Page 3: Try Each Mistake

> "This program runs without errors. Each note shows one of the three mistakes. Try it to see the error Java gives."

**[S1]** "Try it": try what? The note, the mistake, or the program? It also doesn't say how to try (a button? editing?).
Rewrite: "This program runs without errors. Each note below lets you make one of the three mistakes. Try each one and read the error Java gives."

### Page 4

> [reply if picked, choice 2] "Java checks the whole program before it runs any of it, so one mistake stops it before the first line is printed."

**[S3]** This is true only for mistakes Java finds while checking. The course itself warns that division "can surprise you", and later errors that happen while the program runs (dividing by zero, for example) do print the lines before them. "One mistake" teaches a rule the learner will have to unlearn.
Rewrite: "Java checks the whole program before it runs any of it, so a missing semicolon stops it before the first line is printed."

> Prompt: "What happens when you run this program?"

**[S1]** These are two loose statements, not a program. Write "this code".

### Page 5: Fix the Program

> "- `error: cannot find symbol`: text is missing its double quotes."

**[S3]** This gives the learner the wrong meaning for the error. `cannot find symbol` means "no such name", and missing quotes is only one cause. The most common beginner cause is a typo such as `System.out.printn(...)`, which gives exactly this message. In the next chapter, the course has to teach that the same message means an unmade variable.
Rewrite: "`error: cannot find symbol`: Java found a name it doesn't know, here a word that should be text in double quotes."

The rest of this page is good. The prompt, hints and three-error task are the strongest material in the chapter.

---

## Print Numbers and Sums

### Page 1: Numbers and Sums

> "## Java Works Out the Sum" / "Without quotes, Java calculates first and prints the result. `+` adds, `-` subtracts and `*` multiplies:"

**[S1]** A *sum* is an addition. Calling `50 - 8` and `6 * 7` "sums", here and in the lesson title, the page title and "a sum is only text", is wrong to a native reader. Use *calculation* throughout.
"Without quotes, Java calculates first" also dangles: without quotes around what?
Rewrite: "When a calculation has no quotes around it, Java works it out and prints the answer. `+` adds, `-` subtracts and `*` multiplies:"

> "Inside double quotes, a sum is only text, and Java prints it exactly as written:"

**[S1]** Rewrite: "Put the same calculation inside double quotes and it becomes text, so Java prints it exactly as written:"

### Page 3: Which print 20?

> [shown when right] "`\"20\"` is text, and the text is the characters 2 and 0, so it prints 20 as well."

**[S1]** "The text is the characters 2 and 0" is stilted, and *characters* is not taught until chapter 2.
Rewrite: "`\"20\"` is text, not a number, but the text is 20, so it prints 20 too."

### Page 4: Count the Seats

This page is fine. One note outside the four sections: the check only compares the output, so `System.out.println(24);` passes although the prompt forbids it. Either check the code or soften the prompt.

---

## print and Comments

**[S1]** The lesson title "print and Comments" and the page title "print Stays on the Line" start with a lowercase word, which looks like a typo in a title.
Rewrite: "`print()` and Comments" with code formatting, or "Print Without a New Line".

**[S4]** `print` and comments have nothing to do with each other, so this lesson is two mini-lessons stapled together. It is acceptable, but consider moving comments to the end of *Print Lines of Text*, or giving them their own lesson.

### Page 1

> "`print` printed `Fuel: ` and stayed on the line, so `80` came straight after it. `println` then ended that line, so `Done` starts a new one."

**[S1]** The tense slips from past to present ("came" / "starts").
Rewrite: "...so `Done` started a new one." Better still, keep everything in the present.

### Pages 2 to 4

These pages are fine. Page 4's teach box repeats page 3's last section almost word for word, and the term **commenting it out** should be introduced on page 3, where the idea is taught, rather than on the workspace page.

---

## Chapter Check: Launch Report

### Page 3: Which of these statements run without an error?

> Choice (right): `// System.out.println(Launch)`

**[S2]/[S3]** A comment is not a statement, and it does not run, so it cannot be a statement that "runs without an error". The question is built on a trick. The page on comments only said "Java skips comments". It never said that mistakes inside a comment are ignored, which is the point being tested.
Reword the prompt to "Which of these lines cause no error?" and add one sentence to the comments page: "Java ignores everything in a comment, even code with mistakes in it."

### Page 4: Write a Launch Report

> "Work out the seats left with the calculation `6 - 4`, not the answer."

**[S1]** Where do 6 and 4 come from? The learner has to guess that 6 is the number of seats and 4 is the crew.
Rewrite: "The shuttle has 6 seats and a crew of 4. Work out the seats left with the calculation `6 - 4`, not the answer."

---

## Chapter 2 intro

> "You meet the five kinds of value a beginner needs:"

**[S1]** Rewrite: "You'll meet the five kinds of value you'll use most:"

---

## Make a Variable

### Page 1: A Name for a Value

> "The `=` puts the value on its right, `80`, into the variable on its left."

**[S1]** This is mildly stiff, and it misses the one thing every beginner needs to hear: in Java, `=` does not mean "equals". Without that, `fuel = fuel - 15` in the next lesson looks like nonsense to anyone who knows school maths.
Rewrite: "The `=` stores the value on its right, `80`, in the variable on its left. In Java, `=` doesn't mean *equals* as it does in maths. It means *store this value*."

### Page 2: A Name or a Word

> "This program prints a variable that was never made:"

**[S1]** It is one line, not a program. Rewrite: "This line tries to print a variable that was never made:"

### Page 4: Store the Crew

**[S4]** The test hint and the second hint both give the whole answer, so the hint ladder is flat. Make the test hint a nudge ("Did you make the variable before printing it? Did you leave out the quotes?") and keep the full answer for the last hint.

---

## Change a Variable

### Page 1: Give It a New Value

> "## Assign Again"

**[S2]** *Assign* is never taught. Either define it ("Storing a value in a variable is called **assigning** it") or retitle the section "Give It a New Value".

> "Java works out the right side of `=` first, so a variable can use its own value:"

**[S1]** "A variable can use its own value" is vague, since variables don't use anything.
Rewrite: "Java works out the right side of `=` before it stores anything, so the right side can use the variable's current value:"

### Page 2: Follow the Value

> Last note: "This prints `80`. The same line prints a different value, because `fuel` changed in between."

**[S3]/[S1]** It is not the same line. It is an identical second line.
Rewrite: "This prints `80`. It's the same statement as the first `println`, but `fuel` changed in between, so it prints a different value."

> Note 2's try: `int fuel = fuel - 30;` -> `error: variable fuel is already defined in method main(String[])`

This is fine, because page 1 said "without `int`, because the variable already exists". Consider adding to the note: "Writing `int` again tries to make a second `fuel`."

### Page 4: Burn Some Fuel

> "## Change It in Place"

**[S1]** "In place" is programmer jargon. Rewrite: "## Change It by an Amount".

---

## Join Text and Values

### Page 1: Join With +

The page is good. One option: give the operation its name once ("Joining text like this is called **concatenation**") so that learners can search for it and recognise it in W3Schools and Stack Overflow.

### Page 3: Print Status Lines

> "To add first and then join, put the sum in brackets: `\"Left: \" + (10 - 4)` gives `Left: 6`."

**[S1]** This says "add" and "sum", but the example subtracts.
Rewrite: "To work out a calculation before joining, put it in brackets: `\"Left: \" + (10 - 4)` gives `Left: 6`."

> Prompt: "For the last line, work out `6 - crew` in brackets."

**[S1]** As in chapter 1, the 6 is unexplained. Add: "The shuttle has 6 seats."

---

## Kinds of Values

### Page 1: Five Kinds of Value

**[S4]** This page carries five new type keywords, two quoting rules, the capital S of `String`, end-of-line comments and a join example, all on one screen. It is the densest page in the course. Split it: one page for numbers (`int`, `double`) and one page for text and others (`String`, `char`, `boolean`).

> "A `char` holds exactly one character, and it uses single quotes."

**[S2]** *Character* in this sense is never defined. Rewrite: "A `char` holds exactly one character (one letter, digit or symbol), written in single quotes."

> "Each of them prints the same way:"

**[S1]** This is vague, and the example that follows prints only two of the five.
Rewrite: "You print any of them by name, and `+` joins any of them to text:"

### Page 2: When the Kind Is Wrong

> "## Quotes Belong to the Type"

**[S1]** This heading is odd and abstract. Rewrite: "## Single Quotes or Double Quotes".

The rest of the page is good.

### Page 4: Write a Ship Record

> "Choose the type by the value:" / "Then print each one after its label with `+`."

**[S1]** This is terse to the point of stiffness.
Rewrite: "Pick each variable's type to match its value:" ... "Then print each one with `+`, after its label."

---

## Names and Constants

### Page 1: Choosing a Name

> "## What a Name May Hold"

**[S1]** A name doesn't *hold* anything; in this course the variable holds the value, which makes the heading confusing. Rewrite: "## Rules for Names".

> "...and can't be one of Java's own words, such as `int` or `class`."

**[S1]** This is the very phrase the owner called "a sentence of nothing" ("one of its own words"). The examples help, but name the idea properly: "...and can't be a **keyword**, a word Java has already claimed, such as `int`, `class` or `public`."

> "Java stops with an error at a name that breaks the rules."

**[S1]** This is vague: which error, and where? Either show one example (`int 2ndStage = 1;` and its message) or drop the sentence.

> "By custom, a Java variable name starts with a small letter."

**[S1]** "By custom" sounds dated and stiff, and "small letter" has the same problem as before.
Rewrite: "Java programmers start variable names with a lowercase letter." The same applies to "By custom, a constant's name is in capitals" on page 3.

> "A name that says what the value means makes the program easier to read than `x` or `n`."

**[S1]** This is a long noun-phrase subject.
Rewrite: "`fuelLeft` tells the reader what the value is. `x` or `n` doesn't."

### Page 2

> [shown when right] "Names may use letters, digits and `_`, as long as they don't start with a digit, hold a space or use one of Java's own words."

**[S1]** "Hold a space" and "use one of Java's own words" are both off: a name *is* a keyword, it doesn't *use* one.
Rewrite: "Names can use letters, digits and `_`, but they can't start with a digit, contain a space or be a keyword like `int`."

### Page 3: Values That Never Change

> "Java refuses the second line, so the value stays 6."

**[S3]** This contradicts what the course taught in *Read an Error*: the program never runs, so no value "stays" anything. It implies that Java ran the code and skipped one line.
Rewrite: "Java stops at the second line with this error, and the program doesn't run. A `final` value can't be changed."

**[S4]** `SEATS` is written in capitals in the first example, but the capitals convention is only explained in the next section. Either move the convention up, or add "(constants are named in capitals; more on that below)".

---

## Chapter Check: Mission Status

### Page 2

> [reply if picked] "An int holds only whole numbers. Java stops with lossy conversion from double to int."

**[S1]** "Stops with lossy conversion" is a garbled fragment of the error message.
Rewrite: "An `int` holds only whole numbers, so Java stops with a *possible lossy conversion* error."

### Page 4: Write a Mission Status

> "- `\"Label: \" + value` joins a value to text. Brackets work out a sum first."

**[S1]** "Brackets work out a sum": the brackets act on their own, which is exactly the "code does it" stiffness the owner rejected. "Sum" is wrong again here.
Rewrite: "Put a calculation in brackets to have Java work it out first."

> "Write a program that makes these, and then prints the report below:"

**[S1]** "Makes these" is vague. Rewrite: "Write a program that creates these variables and then prints the report below:"

> "The last line works out `MAX_FUEL - fuel`."

**[S1]** The line acts on its own again. Rewrite: "For the last line, work out `MAX_FUEL - fuel` in brackets."

---

## Section counts

- **S1: 47 items**
- **S2: 7 items**
- **S3: 9 items**
- **S4: 7 items**

Some items carry two tags; each tag is counted in its own section. Two items were double-tagged:
- "Syntax" on Read an Error page 1 (S1 and S2)
- the comment question in the Chapter 1 check (S2 and S3)

---

## Verdict

**Would it beat W3Schools for a true beginner? Almost, but not yet.** Page for page it already beats W3Schools in several places:
- the error lesson
- print and println shown side by side
- the left-to-right `+` trap
- the hands-on workspaces with graded hints
- the "Follow the Value" trace

W3Schools has nothing like the error lesson. On the other hand, W3Schools is never *wrong* in the places where this course slips:
- the "every statement ends with a semicolon" claim
- "cannot find symbol = missing quotes"
- "the value stays 6"
- "the same line"

It also never leaves a sentence that makes a native reader pause, as "a sum" for multiplication, "small letter" or "Syntax marks the line" do.

**The three biggest remaining weaknesses:**

1. **Agentive, slightly stiff phrasing survives in key spots.** Examples: "This is the line that prints", "Brackets work out a sum", "The last line works out", "a variable can use its own value", plus British/odd word choices ("brackets", "small letter", "by custom", "sum" for any calculation). These are exactly the faults the owner named, so they need a final pass with one rule: *a person or Java is the subject, never the code or the punctuation*.
2. **Terms are used before they are taught.** These are *statement* (used for two lessons before it's defined), *method*, *assign*, *character*, and the product name *Syntax*, which collides with the word *syntax*. The prompts must require that every bolded or technical word is defined on or before the page that first uses it.
3. **A few rules are stated too broadly and will have to be unlearned.** The semicolon rule, the cheat-sheet meaning of `cannot find symbol`, "one mistake stops it before the first line", and the constant "stays 6" all fall here. The introduction is also still thin: it states facts but gives no goal and no reason to care, which was the owner's first complaint.
