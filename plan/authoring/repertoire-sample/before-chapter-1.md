# Ticket Prices in Java

*Write or finish, on their own, the Java rule that prints the total price for a new ticket order, applying the 2-off discount for five or more tickets.*

Made by a strong AI author (Claude Opus) through the MCP alone, in the first pilot rerun on PR #741, before the fixes. This file shows every page as the learner meets it. To play it, see the README beside it.

## Chapter 1: Meet Java and Print a Result

Java is a language people use to tell a computer exactly what to do, from phone apps to ticket machines. In this chapter you see a tiny program run, learn where it starts, and read the lines that print text and numbers on the screen. By the end you will run your own first program.

### What a Java Program Is

#### Page 1: text

**What Java Is**

A **program** is a list of instructions a computer follows, one after another. **Java** is one language for writing those instructions precisely.

People use Java for phone apps, banking systems, websites and machines like ticket kiosks. A kiosk program takes how many tickets you want, works out the price and shows it.

That is the program you will build here: one ticket costs 3, and orders of five or more get 2 off. First piece: making a program show a result. What it shows is its **output**.

#### Page 2: read-code

This program prints two lines for a ticket order. Step through it to see which line makes each result.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets: 2");
        System.out.println("Total: 6");
    }
}
```

Notes, one at a time:
- `public class Main {`: Every Java program sits inside a frame like this. For now, you don't need to understand `public` and `class`. You'll see this frame in every program.
- `public static void main(String[] args) {`: The program starts running here, at `main`. You don't need to understand `static`, `void` or `String[] args` yet. Just find the word `main`: that is where to start reading.
- `System.out.println("Tickets: 2");`: This line prints `Tickets: 2` on the screen. `println` prints what is inside the brackets, then moves to a new line. The text in double quotes is printed exactly as written, without the quotes.
- `System.out.println("Total: 6");`: The computer runs lines in order, top to bottom, so this line prints second: `Total: 6` appears under `Tickets: 2`.
- `    }
}`: The closing braces end `main` and then the frame. When the computer reaches them, the program is finished.

#### Page 3: choose-one

**In the program you just read, what is the first line of output?**

- ✗ Total: 6 (hint: Total: 6 comes from the second println line. Lines run top to bottom.)
- ✗ "Tickets: 2" (hint: The double quotes mark where the text starts and ends. They are not printed.)
- ✗ System.out.println("Tickets: 2"); (hint: That is the instruction. Only the text inside the quotes is shown on the screen.)
- ✓ Tickets: 2

Why: The first println line runs first and prints the text between its quotes, without the quotes.

#### Page 4: choose-one

**Where does this program start running?**

- ✗ At the very first line of the file, the frame line (hint: The first line is only the frame around the program. Look for the word that marks the start.)
- ✓ At the line with main
- ✗ At the last closing brace (hint: The closing braces end the program.)

Why: A Java program always starts at main. The first line is only the frame around it.

#### Page 5: choose-one

**Someone changes the second println line to System.out.println("Total: 9");. What does the program print now?**

- ✗ Tickets: 2 Total: 9 on the same line (hint: println moves to a new line after it prints, so each println gives its own line.)
- ✓ Tickets: 2 on one line, then Total: 9 under it
- ✗ Total: 9 on one line, then Tickets: 2 under it (hint: The lines did not move. The first println still runs first.)

Why: Only the text in the second line changed. The lines still run top to bottom, and each println prints its own line.

### Print a Ticket Receipt

#### Page 1: read-code

A ticket kiosk prints a short receipt. Each println line below makes one line of it.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Ticket order");
        System.out.println("Tickets: 4");
        System.out.println("Total: 12");
    }
}
```

Notes, one at a time:
- `System.out.println("Ticket order");`: Starting at main, this runs first, so `Ticket order` is the top line of the receipt.
- `;`: The semicolon `;` ends each instruction, the way a full stop ends a sentence. One instruction is called a **statement**. Without `;` Java refuses to run the program.
- `System.out.println("Tickets: 4");`: Second statement, second line of output: `Tickets: 4`.
- `System.out.println("Total: 12");`: Third statement, third line: `Total: 12`. Three println statements give three lines, top to bottom.

#### Page 2: fill-gaps

**Finish this statement so it prints Tickets: 4 on its own line.**

```java
System.out.___("Tickets: 4")___
```

Tiles: `println`, `;`. Right: `println`, `;`

- If they give `printline`: Java has no `printline`. Look back at the receipt: the name is print with two more letters.
- If they give `Tickets`: Tickets is part of the text to print. It already stands inside the quotes. The gap needs the instruction that prints.
- If they give `:`: A colon does not end a statement in Java. Look at the end of each line in the receipt.
- If they give `.`: A full stop does not end a statement in Java. Each receipt line ends with a semicolon.

Why: `println` prints the text and moves to a new line, and `;` ends the statement.

#### Page 3: put-in-order

```text
Ticket order
Tickets: 2
Total: 6
```

**Put the statements in order so the program prints the receipt shown above.**

In the right order:
1. `System.out.println("Ticket order");`
2. `System.out.println("Tickets: 2");`
3. `System.out.println("Total: 6");`

Why: Statements run top to bottom, and each println gives one line, so the first statement makes the top line.

#### Page 4: choose-one

```java
System.out.println("Total: 9");
System.out.println("Tickets: 3");
```

**These two statements stand inside main. What does the program print?**

- ✗ Tickets: 3 on the first line, Total: 9 on the second (hint: Java does not sort the lines. Which statement is written first?)
- ✗ Total: 9 Tickets: 3 on one line (hint: Each println moves to a new line after printing.)
- ✓ Total: 9 on the first line, Tickets: 3 on the second

Why: The computer runs the statements in the order they are written, so Total: 9 prints first, then Tickets: 3 on the next line.

### Write Your First Receipt

#### Page 1: workspace

In `Main.java`, write three `println` statements inside `main` so the program prints exactly:

- `Ticket order`
- `Tickets: 3`
- `Total: 9`

Each on its own line, in that order.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        // Write your three println statements here
    }
}
```

Explanation beside the editor: This screen is an **editor**: you type a program on the left, press **Run**, and its output appears below. The file `Main.java` is the one that runs.

The frame is already written for you. Your statements go inside `main`, between its braces, where the comment says so. A comment starts with `//`. Java skips it, so it is only a note for people.

```
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello");
    }
}
```

This prints `Hello`. The tests compare your output with the receipt letter for letter, so `total: 9` with a small t is not the same as `Total: 9`.

Tests:
- `None` gives `None`. Hint: Check each line letter for letter: a capital T, a colon then one space, and the three lines in this order. Every statement ends with ;.

### Check: Reading Printed Output

#### Page 1: choose-one

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Ticket order");
        System.out.println("Tickets: 5")
        System.out.println("Total: 15");
    }
}
```

**Java refuses to run this program. Which line is the problem?**

- ✓ The line that prints Tickets: 5
- ✗ The line that prints Total: 15 (hint: That line ends with ; so it is a complete statement. Look at the end of each line.)
- ✗ The line that prints Ticket order (hint: That line ends with ; so it is a complete statement.)

Why: The Tickets: 5 statement has no ; at its end, so Java cannot tell where it stops.

#### Page 2: keypad

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Ticket order");
        System.out.println("Tickets: 1");
        System.out.println("Total: 3");
        System.out.println("Thank you");
    }
}
```

**How many lines of output does this program print?**

Answer: `4`

- If they give `3`: Count the println statements inside main again, down to Thank you.
- If they give `6`: The class line and the main line do not print anything. Only println statements make output.

Why: Four println statements give four lines of output. The frame lines print nothing.

#### Page 3: choose-one

```text
Total: 12
```

**Which statement prints exactly the line shown above?**

- ✗ System.out.println("Total:12"); (hint: Look at what stands between the colon and the 12.)
- ✓ System.out.println("Total: 12");
- ✗ System.out.println(Total: 12); (hint: Text to print must stand between double quotes.)
- ✗ System.out.println("total: 12"); (hint: Output must match letter for letter. Look at the first letter.)

Why: The text between the quotes is printed exactly, with its capital T and the space after the colon.

#### Page 4: fill-gaps

**Finish the program so it prints Tickets: 6 and then Total: 18, on two lines.**

```java
public static void ___(String[] args) {
    System.out.println("Tickets: 6");
    System.out.___("___");
}
```

Tiles: `main`, `println`, `Total: 18`. Right: `main`, `println`, `Total: 18`

- If they give `start`: Java programs start at a line with one particular name. It is the one you have seen in every program.
- If they give `Main`: Main with a capital M is the name of the class frame. The place a program starts is written in small letters.
- If they give `printline`: Java has no printline. The name is print followed by two letters.
- If they give `Total 18`: The line to print has a colon after Total.

Why: The program starts at main, and the second println prints Total: 18 under Tickets: 6.

#### Page 5: choose-one

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets: 2");
        System.out.println("Tickets: 2");
    }
}
```

**What does this program print?**

- ✗ Tickets: 4 (hint: println prints the text between the quotes as it is. It does not add anything up.)
- ✗ Tickets: 2 once (hint: There are two println statements, and each one runs.)
- ✓ Tickets: 2 on two lines, one under the other

Why: Each println runs once and prints its own line, even when the text is the same.

