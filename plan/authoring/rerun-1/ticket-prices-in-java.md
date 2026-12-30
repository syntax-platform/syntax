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

## Chapter 2: Calculate the Order Price

A ticket program has to remember how many tickets were ordered and work out what they cost. Here you meet variables, which store numbers, and Java arithmetic, which multiplies them. You will follow the price calculation line by line and change it to see new results.

### Let Java Do the Arithmetic

#### Page 1: text

**From Text to Prices**

In chapter 1 you printed receipts where you typed every number yourself, like `Total: 12`. A real kiosk cannot do that: it has to work out the total for whatever order comes in.

This chapter teaches the program to calculate. First Java does arithmetic for you, then it remembers the number of tickets, then it prints a receipt with the price it worked out at 3 per ticket.

#### Page 2: read-code

Three println statements, three different results. Step through to see which brackets Java calculates.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println(12);
        System.out.println(4 * 3);
        System.out.println("4 * 3");
    }
}
```

Notes, one at a time:
- `System.out.println(12);`: A number with no quotes is printed as the number: `12`. You do not need quotes to print a number.
- `System.out.println(4 * 3);`: `*` is how Java writes multiply. Java works out `4 * 3` first, then prints the result: `12`. This is 4 tickets at 3 each. A piece Java works out like this is called an **expression**.
- `System.out.println("4 * 3");`: Inside quotes, `4 * 3` is just text, so Java prints `4 * 3` exactly as written and does not multiply.
- `public static void main(String[] args) {`: As before, the program starts at `main` and runs the three statements top to bottom, so the output is 12, then 12, then 4 * 3.

#### Page 3: choose-one

```java
System.out.println(6 * 3);
```

**What does this statement print?**

- ✗ 63 (hint: * does not put the digits side by side. It multiplies.)
- ✓ 18
- ✗ 6 * 3 (hint: There are no quotes here, so Java works the expression out before printing.)

Why: With no quotes, Java multiplies 6 by 3 and prints the result, 18.

#### Page 4: choose-one

```java
System.out.println("6 * 3");
```

**What does this statement print?**

- ✗ 18 (hint: Look at the double quotes. What does Java do with text in quotes?)
- ✗ "6 * 3" (hint: The quotes mark the text. They are not printed.)
- ✓ 6 * 3

Why: Inside quotes, 6 * 3 is text, so it is printed as written and not multiplied.

#### Page 5: keypad

```java
System.out.println(7 * 3);
```

**A kiosk needs the price of 7 tickets at 3 each. What does this statement print?**

Answer: `21`

- If they give `10`: 10 is 7 + 3. The * sign means multiply.
- If they give `73`: Java does not join the digits. It works out 7 times 3.

Why: 7 * 3 has no quotes, so Java multiplies and prints 21.

### Store the Ticket Count

#### Page 1: read-code

A kiosk has to remember how many tickets were ordered and the total it worked out. Java keeps each one in a variable.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int total = tickets * 3;
        System.out.println(total);
        System.out.println("total");
    }
}
```

Notes, one at a time:
- `int tickets = 4;`: This makes a **variable**, a named place that stores a value. `int` says it holds a whole number, `tickets` is its name, and `=` stores 4 in it. Nothing is printed by this line.
- `int total = tickets * 3;`: Statements run top to bottom, so `tickets` already holds 4 here. Java works out `tickets * 3` as 4 times 3, then `=` stores 12 in a new variable, `total`. Each ticket costs 3.
- `System.out.println(total);`: With no quotes, `total` means the value stored in it, so this prints `12`.
- `System.out.println("total");`: In quotes, `total` is just text, so this prints the word `total`, not the price.
- `int tickets = 4;`: Change only this number and the whole receipt follows. With `int tickets = 6;` the total is 18. That is why programs keep values in variables.

#### Page 2: choose-one

```java
int tickets = 5;
int total = tickets * 3;
System.out.println(total);
```

**What does this program print?**

- ✓ 15
- ✗ Nothing, because no text is in quotes (hint: println can print a number stored in a variable. It does not need quotes.)
- ✗ total (hint: There are no quotes around total, so Java uses the value stored in it.)
- ✗ 5 (hint: 5 is stored in tickets. The statement prints total.)

Why: tickets stores 5, so total stores 5 times 3, which is 15, and println(total) prints 15.

#### Page 3: choose-one

```java
int tickets = 2;
int total = tickets * 3;
```

**How many lines of output does this program print?**

- ✗ Two: 2 and 6 (hint: Look for a println statement. Is there one?)
- ✓ None
- ✗ One: 6 (hint: Storing a value in total does not show it. Which statement makes output?)

Why: These statements only store values. Without println, nothing appears on the screen.

#### Page 4: keypad

```java
int tickets = 9;
int total = tickets * 3;
```

**What number does total store after these two statements?**

Answer: `27`

- If they give `12`: 12 is 9 + 3. The * sign multiplies.
- If they give `9`: 9 is what tickets stores. total stores tickets * 3.

Why: tickets stores 9, so tickets * 3 is 27, and = stores 27 in total.

### Print the Price With a Label

#### Page 1: read-code

This is the ticket program so far. It works out the total and prints a receipt with labels, like the ones you typed in chapter 1.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int total = tickets * 3;
        System.out.println("Tickets: " + tickets);
        System.out.println("Total: " + total);
    }
}
```

Notes, one at a time:
- `int total = tickets * 3;`: As in the last lesson: tickets stores 4, so total stores 4 times 3, which is 12.
- `"Tickets: " + tickets`: When `+` stands between text in quotes and a variable, Java **joins** them: the text `Tickets: ` and then the value 4. This prints `Tickets: 4`.
- `"Total: "`: Look at the space before the closing quote. It is part of the text, and it is what puts a space between the colon and the number.
- `System.out.println("Total: " + total);`: This joins `Total: ` with the value in total and prints `Total: 12`. The receipt matches the one from chapter 1, but now Java did the sum.

#### Page 2: fill-gaps

**Finish the last statement so it prints Total: 18 when tickets is 6.**

```java
int tickets = 6;
int total = tickets * 3;
System.out.println("Total: " ___ ___);
```

Tiles: `+`, `total`. Right: `+`, `total`

- If they give `*`: * multiplies numbers. To join text and a value, Java uses a different sign.
- If they give `,`: A comma does not join text in println. Look at how the receipt above joins Total: and the number.
- If they give `"total"`: In quotes, total is the word total. You want the value stored in the variable.
- If they give `tickets`: tickets stores 6, so this would print Total: 6. The price is stored in another variable.

Why: + joins the label with the value stored in total, which is 6 times 3, so it prints Total: 18.

#### Page 3: choose-one

```java
int tickets = 3;
int total = tickets * 3;
System.out.println("Tickets: " + tickets);
System.out.println("Total: " + total);
```

**What does this program print?**

- ✗ Tickets: tickets on the first line, Total: total on the second (hint: tickets and total stand outside the quotes, so Java uses their values.)
- ✓ Tickets: 3 on the first line, Total: 9 on the second
- ✗ Tickets: 9 on the first line, Total: 9 on the second (hint: The first line joins the label with tickets. What does tickets store?)

Why: tickets stores 3 and total stores 3 times 3, which is 9. Each println joins its label with one of them.

#### Page 4: choose-one

```java
System.out.println("Total:" + total);
```

**A learner wants the receipt line to read Total: 15, but the program prints Total:15. Which change fixes it?**

- ✓ Put a space before the closing quote: "Total: "
- ✗ Change total to "total" (hint: That would print the word total, not 15.)
- ✗ Put a space after the +: "Total:" +  total (hint: Spaces outside the quotes are not printed. Only text inside the quotes is.)

Why: Only text inside the quotes is printed, so the space has to go inside, after the colon.

### Write the Price Calculation

#### Page 1: workspace

In `Main.java`, write the ticket program for an order of 7 tickets, inside `main`:

- Store 7 in a whole-number variable called `tickets`.
- Calculate `total` at 3 per ticket, using `tickets`.
- Print `Tickets: 7` on the first line and `Total: 21` on the second, joining each label with its variable.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        // Store the number of tickets

        // Calculate the total at 3 per ticket

        // Print the two receipt lines
    }
}
```

Explanation beside the editor: A ticket kiosk program does three things, in this order:

- **Store** what was ordered in a variable.
- **Calculate** the total from it.
- **Print** the receipt lines, joining each label with a value.

Here is the same plan for a different shop, where a sticker costs 2:

```
int stickers = 5;
int cost = stickers * 2;
System.out.println("Stickers: " + stickers);
System.out.println("Cost: " + cost);
```

This prints `Stickers: 5` and then `Cost: 10`. Your kiosk sells tickets at 3 each.

Tests:
- `None` gives `None`. Hint: Check the space after each colon: it goes inside the quotes. If the total is wrong, check that it is tickets * 3.

### Check: Calculating the Price

#### Page 1: keypad

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 8;
        int total = tickets * 3;
        System.out.println("Tickets: " + tickets);
        System.out.println("Total: " + total);
    }
}
```

**An order is for 8 tickets. What number does this program print on its last line?**

Answer: `24`

- If they give `8`: 8 is on the first line, from tickets. The last line prints total.
- If they give `11`: 11 is 8 + 3. total is tickets * 3.

Why: total stores 8 times 3, which is 24, and the last println joins Total: with it.

#### Page 2: choose-one

```java
int tickets = 2;
int total = tickets * 3;
System.out.println(total);
```

**Which line of this program prints something on the screen?**

- ✗ int total = tickets * 3; (hint: This calculates and stores 6, but storing shows nothing.)
- ✓ System.out.println(total);
- ✗ int tickets = 2; (hint: This stores 2. Storing shows nothing.)

Why: Only println makes output. The first two lines store values that println then uses.

#### Page 3: choose-one

```java
System.out.println("Total: total");
```

**What does this statement print when total stores 12?**

- ✗ Total: 36 (hint: Nothing is multiplied in this statement.)
- ✗ Total: 12 (hint: Here total stands inside the quotes. What does Java do with text in quotes?)
- ✓ Total: total

Why: Everything inside the quotes is text, including the word total, so it is printed as written.

#### Page 4: put-in-order

```text
Tickets: 5
Total: 15
```

**Put the statements in the order the program needs, so it prints the receipt above.**

In the right order:
1. `int tickets = 5;`
2. `int total = tickets * 3;`
3. `System.out.println("Tickets: " + tickets);`
4. `System.out.println("Total: " + total);`

Why: tickets must be stored before total can use it, and the two println lines run in the order of the receipt.

#### Page 5: fill-gaps

**Change the program so it calculates the price of 10 tickets at 3 each and prints Total: 30.**

```java
int tickets = ___;
int total = tickets ___ 3;
System.out.println("Total: " + total);
```

Tiles: `10`, `*`. Right: `10`, `*`

- If they give `30`: 30 is the price. tickets stores how many tickets were ordered.
- If they give `3`: 3 is the price of one ticket. tickets stores how many were ordered.
- If they give `+`: tickets + 3 would give 13. Each ticket costs 3, so the count is multiplied.
- If they give `-`: tickets - 3 would give 7. The price grows with each ticket.

Why: tickets stores 10, and tickets * 3 gives 30, which println joins to Total: .

## Chapter 3: Make the Program Decide

Real prices have rules, like a discount for bigger orders. This chapter shows how a program compares numbers and chooses what to do with an if statement. You will test the rule on both sides of five tickets so you know it decides correctly.

### Compare the Ticket Count

#### Page 1: text

**Prices With a Rule**

In chapter 2 your program stored the number of tickets and worked out the price at 3 each. Every order was priced the same way.

The real kiosk has a rule: orders of five or more tickets get 2 off the whole order. To follow it, the program has to ask a question about the order, "is it five or more?", and act on the answer. This chapter teaches it to ask that question and then decide.

#### Page 2: read-code

This program asks Java two questions about the same order and prints the answers.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 6;
        System.out.println(tickets >= 5);
        System.out.println(tickets < 5);
    }
}
```

Notes, one at a time:
- `int tickets = 6;`: As in chapter 2, tickets stores the size of the order: 6.
- `tickets >= 5`: This is a **comparison**. `>=` asks: is tickets 5 or more? With 6 tickets the answer is yes, so Java gives `true`.
- `System.out.println(tickets >= 5);`: println prints the answer of the comparison: `true`. A comparison only ever gives true or false.
- `tickets < 5`: `<` asks: is tickets less than 5? 6 is not, so this prints `false`. It is always the opposite answer to `tickets >= 5`.
- `int tickets = 6;`: The discount rule switches at 5, its **boundary**. Try the numbers on both sides: with 4, `tickets >= 5` is false; with 5, it is true, because 5 counts as five or more.

#### Page 3: choose-one

```java
int tickets = 5;
System.out.println(tickets >= 5);
```

**tickets stores 5. What does this print?**

- ✗ 5 (hint: println prints the answer to the comparison, not the value of tickets.)
- ✓ true
- ✗ false (hint: >= means 5 or more. Does 5 count?)

Why: 5 is equal to 5, and >= means equal to or more, so the answer is true.

#### Page 4: choose-one

```java
int tickets = 4;
System.out.println(tickets >= 5);
```

**tickets stores 4. What does this print?**

- ✗ true (hint: Is 4 five or more?)
- ✗ 4 >= 5 (hint: There are no quotes, so Java answers the comparison.)
- ✓ false

Why: 4 is less than 5, so it is not five or more, and the answer is false.

#### Page 5: choose-many

**For which orders is tickets >= 5 true?**

- ✗ 4 tickets
- ✓ 9 tickets
- ✓ 5 tickets
- ✗ 3 tickets

Why: 5 and 9 are five or more. 3 and 4 are below the boundary, so the answer for them is false.

### Take 2 Off With if

#### Page 1: read-code

This is the ticket program with the discount rule added. Step through it with 6 tickets, then try 4.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 6;
        int total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Total: " + total);
    }
}
```

Notes, one at a time:
- `int total = tickets * 3;`: As in chapter 2: 6 tickets at 3 each, so total stores 18 before any discount.
- `if (tickets >= 5) {`: `if` asks the question in its brackets, called the **condition**. 6 >= 5 is true, so Java runs the statements inside the braces.
- `total = total - 2;`: This changes total. Java works out the right side first with the old value, 18 - 2, then stores 16 in total. There is no `int` because total already exists.
- `        }
        System.out.println`: The closing brace ends the part that only runs when the condition is true. After it, the program goes on as usual and prints `Total: 16`.
- `int tickets = 6;`: Now try 4 tickets. total starts at 12, 4 >= 5 is false, so Java skips the braces and total stays 12. The program prints `Total: 12`.

#### Page 2: keypad

```java
total = total - 2;
```

**total stores 30. What does it store after this statement runs?**

Answer: `28`

- If they give `30`: The statement stores a new value in total: the old value minus 2.
- If they give `-2`: Java works out total - 2 using the old value, 30, before storing.

Why: Java works out 30 - 2 with the old value, then stores 28 in total.

#### Page 3: choose-one

```java
int tickets = 5;
int total = tickets * 3;
if (tickets >= 5) {
    total = total - 2;
}
System.out.println("Total: " + total);
```

**With 5 tickets, what does this program print?**

- ✗ Total: 3 (hint: The discount takes 2 off the whole order, not off each ticket.)
- ✗ Total: 15 (hint: Is 5 >= 5 true or false? If true, the line inside the braces runs.)
- ✓ Total: 13

Why: 5 tickets cost 15. 5 >= 5 is true, so the braces run and total becomes 13.

#### Page 4: choose-one

```java
int tickets = 3;
int total = tickets * 3;
if (tickets >= 5) {
    total = total - 2;
}
System.out.println("Total: " + total);
```

**With 3 tickets, what does the same program print?**

- ✓ Total: 9
- ✗ Nothing, because the condition is false (hint: Only the part inside the braces is skipped. The println comes after them.)
- ✗ Total: 7 (hint: Is 3 >= 5 true? If not, Java skips the braces.)

Why: 3 >= 5 is false, so Java skips the discount, total stays 9, and the println after the braces still runs.

### Finish the Discount Rule

#### Page 1: text

**Two Ways the Rule Goes Wrong**

The rule `if (tickets >= 5) { total = total - 2; }` has to stand in the right place: after `int total = tickets * 3;` and before the `println`. Put it before total exists and Java refuses to run; put it after the println and the receipt is already printed without the discount.

The comparison matters too. `>` means greater than, so `tickets > 5` is false for exactly 5 tickets. That is why you test 4 and 5: 4 should pay 12, and 5 should pay 13.

#### Page 2: fill-gaps

**Finish the condition so orders of five or more tickets get 2 off.**

```java
int total = tickets * 3;
if (tickets ___ ___) {
    total = total - 2;
}
System.out.println("Total: " + total);
```

Tiles: `>=`, `5`. Right: `>=`, `5`

- If they give `>`: > means more than. Test 5 tickets: 5 > 5 is false, so an order of exactly five would miss the discount.
- If they give `<`: < gives the discount to small orders. The rule is for five or more.
- If they give `2`: 2 is how much comes off. The condition asks about the number of tickets.
- If they give `3`: 3 is the price of a ticket. The discount starts at a different number of tickets.

Why: tickets >= 5 is true for 5 and more, so exactly those orders get 2 off.

#### Page 3: put-in-order

```text
Total: 16
```

**Put the lines in order so an order of 6 tickets gives the receipt line shown above.**

In the right order:
1. `int tickets = 6;`
2. `int total = tickets * 3;`
3. `if (tickets >= 5) {`
4. `    total = total - 2;`
5. `}`
6. `System.out.println("Total: " + total);`

Why: Store the count, calculate 18, take 2 off inside the if, and only then print 16.

#### Page 4: choose-one

```java
int tickets = 5;
int total = tickets * 3;
if (tickets > 5) {
    total = total - 2;
}
System.out.println("Total: " + total);
```

**A kiosk program uses this rule. A customer orders exactly 5 tickets. What does it print, and is that right?**

- ✗ Total: 13, which is right (hint: Work out 5 > 5 first. Is 5 greater than 5?)
- ✗ Total: 15, which is right: 5 tickets get no discount (hint: Read the rule again: five or more tickets get 2 off.)
- ✓ Total: 15, which is wrong: 5 tickets should get 2 off

Why: 5 > 5 is false, so the discount is skipped. Five or more should get it, so the condition needs >=.

#### Page 5: keypad

```java
int tickets = 7;
int total = tickets * 3;
System.out.println("Total: " + total);
if (tickets >= 5) {
    total = total - 2;
}
```

**This program prints the total before the rule runs. What number does it print for 7 tickets?**

Answer: `21`

- If they give `19`: 19 is the right price, but this program prints before the if runs. Follow the lines top to bottom.

Why: Lines run top to bottom, so println prints 21 before the discount is taken off. The if has to come before the println.

### Write the Discount Rule

#### Page 1: workspace

In `Main.java`, write the ticket program for an order of 5 tickets, inside `main`:

- Store 5 in `tickets`, and calculate `total` at 3 per ticket.
- If the order is five or more tickets, take 2 off `total`.
- Print `Tickets: 5` and then `Total: 13`, joining each label with its variable.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        // Store the order and calculate the total

        // Take 2 off for five or more tickets

        // Print the receipt
    }
}
```

Explanation beside the editor: You now have every piece of the ticket program. Here is the same shape for a shop where a sticker costs 2 and orders of ten or more get 1 off:

```
int stickers = 12;
int cost = stickers * 2;
if (stickers >= 10) {
    cost = cost - 1;
}
System.out.println("Stickers: " + stickers);
System.out.println("Cost: " + cost);
```

This prints `Stickers: 12` and `Cost: 23`. Store, calculate, decide, then print. Before you press Run, work out what your receipt should say, then check the output against it.

Tests:
- `None` gives `None`. Hint: If you see Total: 15, the discount did not run: check that the condition is tickets >= 5, not tickets > 5, and that the if comes before the println.

### Check: Deciding the Discount

#### Page 1: choose-one

```java
int tickets = 4;
System.out.println(tickets * 3);
System.out.println(tickets >= 5);
```

**What does this program print?**

- ✗ 10, then false (hint: 12 comes from 4 * 3 with no discount. The second line only compares; it changes nothing.)
- ✓ 12, then false
- ✗ tickets * 3, then tickets >= 5 (hint: There are no quotes, so Java works out each one before printing.)
- ✗ 12, then true (hint: Is 4 five or more?)

Why: 4 * 3 is worked out to 12, and 4 >= 5 is false. Printing a comparison does not take anything off.

#### Page 2: keypad

```java
int tickets = 9;
int total = tickets * 3;
if (tickets >= 5) {
    total = total - 2;
}
System.out.println("Tickets: " + tickets);
System.out.println("Total: " + total);
```

**What number does the last line print for 9 tickets?**

Answer: `25`

- If they give `27`: 27 is the price before the rule. Is 9 >= 5 true?
- If they give `9`: 9 is printed on the first line. The last line prints total.
- If they give `7`: The discount comes off the whole order, 27, not off the number of tickets.

Why: 9 tickets cost 27, 9 >= 5 is true, so 2 comes off and the receipt shows Total: 25.

#### Page 3: choose-many

**You want to check that a discount program is right on both sides of its boundary. Which two orders should you test?**

- ✗ 1 ticket
- ✓ 5 tickets
- ✓ 4 tickets
- ✗ 20 tickets

Why: The rule switches between 4 and 5. A program with > instead of >= gives the wrong answer only at 5, and you need 4 to show small orders get no discount.

#### Page 4: choose-one

```java
int tickets = 2;
int total = tickets * 3;
if (tickets >= 5) {
    total = total - 2;
}
System.out.println("Total: " + total);
```

**What does this program print?**

- ✗ Total: 4 (hint: Is 2 >= 5 true? If not, the line inside the braces is skipped.)
- ✗ Nothing (hint: Only the braces are skipped. The println comes after them.)
- ✓ Total: 6

Why: 2 >= 5 is false, so the discount is skipped and the println after the braces prints Total: 6.

#### Page 5: fill-gaps

**Finish the program so 6 tickets cost 6 times 3, take 2 off, and print Total: 16.**

```java
int tickets = 6;
int total = tickets ___ 3;
if (tickets >= 5) {
    total = ___ - 2;
}
System.out.println("Total: " + ___);
```

Tiles: `*`, `total`, `total`. Right: `*`, `total`, `total`

- If they give `+`: tickets + 3 is 9. Each ticket costs 3, so multiply.
- If they give `tickets`: tickets - 2 would take 2 off the number of tickets. The 2 comes off the price.
- If they give `"total"`: In quotes, total is the word total. The receipt needs the value.
- If they give `tickets`: tickets stores 6. The receipt line shows the price.

Why: total is 18, the rule takes 2 off the old total to make 16, and println joins Total: with it.

## Chapter 4: Write the Rule for a New Order

Now you put everything together: printing, calculating and deciding. You practise finishing the rule for new orders, then write your own ticket-price program from start to finish and check it gives the right price for small and large orders.

### Put the Rule in a Method

#### Page 1: text

**One Rule, Any Order**

In chapter 3 your program decided the discount for one order: you typed the number of tickets, ran it, and read the receipt. To price another order, you had to change the number and run it again.

A kiosk serves order after order. This chapter puts the whole rule, price and discount, into one named piece called a **method**, so the program can price any new order. At the end you write that rule yourself.

#### Page 2: read-code

The rule from chapter 3 now sits in its own method. main uses it for two new orders.

```java
public class Main {
    static int price(int tickets) {
        int total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        return total;
    }

    public static void main(String[] args) {
        System.out.println("Total: " + price(4));
        System.out.println("Total: " + price(5));
    }
}
```

Notes, one at a time:
- `public static void main(String[] args) {`: The program still starts at main. Java reads the price method first only as a definition; it runs when main calls it.
- `price(4)`: This is a **call**. It runs the price method with tickets set to 4. The 4 goes into the name in the method's brackets.
- `static int price(int tickets) {`: This line names the method `price`. `int tickets` is its **parameter**: the order size it receives. The `int` before `price` says it hands back a whole number. `static` is for later, as in main.
- `int total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }`: The same rule as chapter 3. With 4 tickets, total is 12 and 4 >= 5 is false, so it stays 12.
- `return total;`: `return` hands total back to the line that called price, so `price(4)` becomes 12 and the first line prints `Total: 12`. Returning does not print anything; println does.
- `price(5)`: The second call sends 5. 15 minus 2 is 13, so this line prints `Total: 13`. One method, both sides of the boundary.

#### Page 3: keypad

```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    return total;
}
```

**Using the price method above, what number does price(6) give back?**

Answer: `16`

- If they give `18`: 18 is 6 * 3 before the rule. Is 6 >= 5 true?
- If they give `6`: 6 is the number of tickets sent in. The method returns total.

Why: tickets is 6, total is 18, 6 >= 5 is true, so the method returns 16.

#### Page 4: choose-one

```java
price(7);
```

**main contains only the line below. What appears on the screen?**

- ✗ 19 (hint: price(7) hands 19 back. Does anything print it?)
- ✗ Total: 19 (hint: The text Total: is only printed by a println that contains it.)
- ✓ Nothing

Why: return hands 19 back to main, but no println shows it, so nothing appears on the screen.

### Finish the price Method

#### Page 1: workspace

In `Main.java`, finish `price` so that it returns the price of an order:

- Each ticket costs 3 (already written).
- Orders of five or more tickets get 2 off the whole order. Write this `if` where the comment is.

main prints two orders so you can check them by eye too.

Starter `Main.java`:
```java
public class Main {
    static int price(int tickets) {
        int total = tickets * 3;
        // Take 2 off for five or more tickets

        return total;
    }

    public static void main(String[] args) {
        System.out.println("Total: " + price(4));
        System.out.println("Total: " + price(5));
    }
}
```

Explanation beside the editor: The price method is almost done. The calculation and the `return` are written; the decision is missing.

The tests below the editor **call** your method with different orders, such as `price(4)` and `price(5)`, and check the number it returns. They test both sides of the boundary, so a rule with `>` instead of `>=` fails on `price(5)`.

Here is the same shape with a different rule, where orders of ten or more get 1 off:

```
static int cost(int stickers) {
    int total = stickers * 2;
    if (stickers >= 10) {
        total = total - 1;
    }
    return total;
}
```

Tests:
- `price(4)` gives `12`. Hint: 4 tickets are below five, so no discount: 4 * 3.
- `price(5)` gives `13`. Hint: Exactly five tickets get the discount. Check that the condition is tickets >= 5, not tickets > 5.
- `price(1)` gives `3`. Hint: 
- `price(12)` gives `34` (hidden). Hint: 

### Check: Pricing New Orders

#### Page 1: keypad

```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    return total;
}

// inside main:
System.out.println("Total: " + price(11));
```

**A new order arrives for 11 tickets. What does this line print after Total: ?**

Answer: `31`

- If they give `33`: 33 is 11 * 3. Is an order of 11 five or more?
- If they give `11`: 11 is the order size sent in. The method returns the price.

Why: 11 tickets cost 33, 11 >= 5 is true, so price returns 31 and the line prints Total: 31.

#### Page 2: choose-one

```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets > 5) {
        total = total - 2;
    }
    return total;
}
```

**Someone wrote this price method. Tests show price(4) gives 12, price(5) gives 15 and price(6) gives 16. What is wrong?**

- ✓ The condition should be tickets >= 5, so exactly five tickets get the discount
- ✗ return total should be println(total) (hint: The method should hand the price back. Only one of the three results is wrong.)
- ✗ The price per ticket should be 2 (hint: price(4) gives 12, which is 4 * 3, so the price per ticket is right.)

Why: Only price(5) is wrong. 5 > 5 is false, so five tickets miss the discount; >= includes five.

#### Page 3: choose-one

```java
static int price(int tickets) {
    int total = tickets * 3;
    return total;
    if (tickets >= 5) {
        total = total - 2;
    }
}
```

**This method returns 18 for price(6), with no discount. Why?**

- ✗ total cannot be changed after it is made (hint: total = total - 2 does change total, when that line runs. Does it run?)
- ✓ return comes before the if, and the method stops at return
- ✗ 6 is not five or more (hint: Check 6 >= 5 again.)

Why: return hands the value back and the method stops, so the discount is never reached. The if must come before return.

#### Page 4: fill-gaps

**A new kiosk prices orders the same way. Finish its method so it returns the right price for any order.**

```java
static int price(int tickets) {
    int total = tickets * ___;
    if (tickets ___ 5) {
        total = total - ___;
    }
    return total;
}
```

Tiles: `3`, `>=`, `2`. Right: `3`, `>=`, `2`

- If they give `5`: 5 is the boundary for the discount. Each ticket costs a different amount.
- If they give `>`: > leaves out orders of exactly five tickets. Test price(5).
- If they give `<`: < gives the discount to small orders. The rule is five or more.
- If they give `3`: 3 is the price of one ticket. The discount takes a different amount off.

Why: 3 per ticket, >= so five counts, and 2 off the whole order.

#### Page 5: choose-one

```java
int sum = price(2) + price(5);
System.out.println("Both: " + sum);
```

**main has the two lines below. What is on the screen?**

- ✗ Both: 6 and Both: 13 on two lines (hint: There is one println, so one line. = stores the sum of the two returned values.)
- ✓ Both: 19
- ✗ Both: 21 (hint: price(5) gets the discount. Work out each call first.)

Why: price(2) returns 6 and price(5) returns 13. = stores 19 in sum, and println joins it to Both: .

### Your Own Ticket Kiosk

#### Page 1: workspace

Write your own ticket kiosk in `Main.java`:

- `price(int tickets)` returns the price of an order: 3 per ticket.
- Orders of five or more tickets get 2 off the whole order.
- In `main`, print a receipt for at least two orders of your choice, with labels of your own, using `price`.

Starter `Main.java`:
```java
public class Main {
    static int price(int tickets) {
        // Write the whole rule here
        return 0;
    }

    public static void main(String[] args) {
        // Print a receipt for your own orders
    }
}
```

Explanation beside the editor: This is your kiosk. The `price` method is empty: you write the whole rule, from the calculation to the `return`, with no parts given.

main is yours too. Choose the orders to price and how the receipt reads: the labels are any text you like between quotes, and each `println` gives one line. For example, a receipt could read:

```
Order for 3: 9
Order for 6: 16
```

Before you press Run, work out on paper what each line should say, including one order of four and one of five, so you can see the boundary in your own output.

Tests:
- `price(2)` gives `6`. Hint: A small order is 3 per ticket with nothing taken off.
- `price(4)` gives `12`. Hint: 4 tickets are below five, so there is no discount.
- `price(5)` gives `13`. Hint: Exactly five tickets get 2 off. Check the comparison includes five.
- `price(20)` gives `58` (hidden). Hint: Large orders get 2 off the whole order, not off each ticket.

