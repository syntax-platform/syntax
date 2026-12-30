# Java Ticket Price Program (chapter 1, repertoire sample)

*Chapter 1 only, written by a strong AI author with one example lesson added to Syntax's first brief.*

Written by a strong AI author (Claude Opus) through the MCP alone, with one example lesson added to the first brief (WRITING-PLAN.md, section 6). Chapter 1 only.

## Chapter 1: Make Java Print



### Print a Line

#### Page 1: read-code

This program prints one line: `Welcome to the ticket kiosk`.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Welcome to the ticket kiosk");
    }
}
```

Notes, one at a time:
- `System.out.println("Welcome to the ticket kiosk");`: This line prints the text between the quotes. Switch on the change below to print something else.
- `1`: Every Java program needs these lines around it. What the words mean comes later. Your statements go inside main, between its { and }.

#### Page 2: text

**Printing**

## Printing
`System.out.println` prints one line of text on the screen.

```java
System.out.println("Hello");
```

Output: `Hello`

## Quotes
The text to print goes inside double quotes. The quotes are not printed.

## The Semicolon
One instruction in Java is a **statement**. Each statement ends with `;`.

```java
System.out.println("Tickets on sale now");
```

Output: `Tickets on sale now`

#### Page 3: choose-one

```java
System.out.println("3 + 4");
```

**What does this statement print?**

- ✗ "3 + 4" (hint: The quotes mark where the text starts and ends. They are not printed.)
- ✓ 3 + 4
- ✗ 7 (hint: The 3 + 4 is inside quotes, so it is text. Java prints text as it is written.)

Why: Everything between the quotes is text, and println prints text exactly as it is written.

#### Page 4: fill-gaps

**Make the program print Tickets: 2**

```java
System.out.___("Tickets: 2")___
```

Tiles: `println`, `;`. Right: `println`, `;`

- If they give `printline`: Java has no printline. The name is println: print, then ln for line.
- If they give `print line`: Java names cannot have a space in them. The name is println.
- If they give `:`: A colon does not end a statement in Java. Look at the end of the statement on the last page.
- If they give `.`: A full stop does not end a statement in Java. Look at the end of the statement on the last page.

Why: println prints one line, and the statement ends with ;.

#### Page 5: text

**What Java Is**

## What Java Is
Java is a programming language. A **program** is a list of instructions a computer follows, one after another. Java is a way to write those instructions.

## What People Use It For
- Android phone apps
- Banking and shop systems
- The servers behind websites
- Machines like ticket kiosks

## Why Learn It
- It is one of the most used languages at work.
- Its rules are strict, so many mistakes show up before the program runs.
- The same program runs on Windows, Mac and Linux.

### Print Several Lines

#### Page 1: read-code

This program prints three lines about an order of 4 tickets at 3 each.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Ticket order");
        System.out.println("Tickets: 4");
        System.out.println(4 * 3);
    }
}
```

Notes, one at a time:
- `System.out.println("Ticket order");`: Java runs statements from top to bottom. This one is first, so Ticket order is the first line of output.
- `System.out.println("Tickets: 4");`: This one runs second and prints the second line: Tickets: 4.
- `System.out.println(4 * 3);`: No quotes here. In Java, * means multiply, so Java works out 4 * 3 and prints 12.
- `1`: The same lines as before go around the statements. What they mean comes later.

#### Page 2: text

**Order and Numbers**

## Top to Bottom
Java runs statements in order, from top to bottom. Each `println` prints a new line.

```java
System.out.println("Ticket order");
System.out.println("Tickets: 4");
```

Output:

```
Ticket order
Tickets: 4
```

## Numbers Without Quotes
A number without quotes is a value. Java works out the arithmetic, then prints the result.

```java
System.out.println(4 * 3);
```

Output: `12`

## Arithmetic Signs
- `+` adds
- `-` subtracts
- `*` multiplies

With quotes, the same signs are only text: `println("4 * 3")` prints `4 * 3`.

#### Page 3: choose-one

```java
System.out.println("Price per ticket: 3");
System.out.println("Tickets: 2");
System.out.println(2 * 3);
```

**Which statement prints the second line of output?**

- ✗ System.out.println(2 * 3); (hint: This statement is at the bottom, so it runs last and prints the third line.)
- ✗ System.out.println("Price per ticket: 3"); (hint: This statement is at the top, so it runs first and prints the first line.)
- ✓ System.out.println("Tickets: 2");

Why: Statements run from top to bottom. The second statement prints the second line.

#### Page 4: choose-one

```java
System.out.println(5 * 3);
```

**What does this statement print?**

- ✓ 15
- ✗ 8 (hint: 8 is 5 + 3. In Java, * multiplies.)
- ✗ 5 * 3 (hint: There are no quotes around 5 * 3, so it is not text. Java works out the multiplication first.)

Why: Without quotes, 5 * 3 is arithmetic. Java works out 15 and prints it.

#### Page 5: fill-gaps

**An order has 6 tickets at 3 each. Make the last line print the price, 18.**

```java
System.out.println("Tickets: 6");
System.out.println(___);
```

Tiles: `6 * 3`. Right: `6 * 3`

- If they give `"6 * 3"`: With quotes, this prints the text 6 * 3, not 18.
- If they give `6 + 3`: + adds, so this prints 9. The price is 6 tickets times 3.

Why: 6 * 3 has no quotes, so Java multiplies and prints 18.

### Print an Order Yourself

#### Page 1: workspace

An order has 5 tickets at 3 each. Write statements in `Main.java` so the program prints these three lines, in this order:

- `Ticket order`
- `Tickets: 5`
- the price, worked out by Java with `5 * 3`

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        // Write your statements here
    }
}
```

Explanation beside the editor: ## Running a Program
You write statements in `Main.java`, inside `main`, between its `{` and `}`. Press **Run**. Java runs the statements from top to bottom and shows what they print in the output panel.

```java
System.out.println("Kiosk open");
System.out.println(2 * 3);
```

Output:

```
Kiosk open
6
```

## When Java Finds a Mistake
If a statement breaks a rule, Java does not run the program. It shows an **error** with the line number. A missing `;` is the most common one.

```java
System.out.println("Kiosk open")
```

This line has no `;` at the end, so Java reports an error on it. Add the `;` and run again.

Tests:
- `None` gives `None`. Hint: Check the order of your statements and the last line. With quotes, 5 * 3 prints as text instead of 15.

### Read Any Printed Output

#### Page 1: choose-many

**Which statements print 12?**

- ✓ System.out.println(6 + 6);
- ✗ System.out.println(4 + 3); (hint: + adds, so this prints 7.)
- ✗ System.out.println("4 * 3"); (hint: With quotes, 4 * 3 is text, so it prints 4 * 3.)
- ✓ System.out.println(4 * 3);
- ✓ System.out.println("12");

Why: 4 * 3 and 6 + 6 are arithmetic, and both work out to 12. "12" is text, and the text is 12.

#### Page 2: keypad

```java
System.out.println("Tickets: 7");
System.out.println(7 * 3);
```

**What does the second line of output show?**

Answer: `21`

- If they give `10`: 10 is 7 + 3. The second statement uses *, which multiplies.
- If they give `7`: 7 is in the first line, Tickets: 7. The second line is the result of 7 * 3.

Why: The second statement has no quotes, so Java works out 7 * 3 = 21 and prints it.

#### Page 3: choose-one

**Java shows an error for one of these statements. Which one?**

- ✗ System.out.println("4 * 3"); (hint: This prints the text 4 * 3. That is allowed, and it ends with ;.)
- ✗ System.out.println("Tickets: 4"); (hint: This statement ends with ;, so it follows the rule.)
- ✓ System.out.println(4 * 3)

Why: Every statement ends with ;. This one has none, so Java does not run the program.

#### Page 4: put-in-order

**Put the statements in order so the program prints Ticket order, then Tickets: 2, then 6.**

In the right order:
1. `System.out.println("Ticket order");`
2. `System.out.println("Tickets: 2");`
3. `System.out.println(2 * 3);`

Why: Statements run from top to bottom, so the statement for the first line goes at the top.

#### Page 5: fill-gaps

**An order has 8 tickets at 3 each. Finish the program so it prints Tickets: 8, then the price 24.**

```java
System.out.___("Tickets: 8")___
System.out.println(___);
```

Tiles: `println`, `;`, `8 * 3`. Right: `println`, `;`, `8 * 3`

- If they give `printline`: Java has no printline. The name is println.
- If they give `:`: A colon does not end a statement. Java needs a semicolon here.
- If they give `"8 * 3"`: With quotes, this prints the text 8 * 3, not 24.
- If they give `8 + 3`: + adds, so this prints 11. The price is 8 tickets times 3.

Why: println prints each line, ; ends the statement, and 8 * 3 without quotes prints 24.

