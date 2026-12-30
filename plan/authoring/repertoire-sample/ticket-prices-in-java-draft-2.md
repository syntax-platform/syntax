# Ticket Prices in Java

*Write the Java rule that prices a new ticket order: 3 per ticket, with 2 off the whole order when it has five or more tickets, and print the total.*

Written by a strong AI author (Claude Opus) through the MCP alone, on the draft repertoire guidance (branch authoring-repertoire-draft, commit 3e23265). The whole course. To play it, see README.md beside it.

## Chapter 1: Make Java Print

You start by running a real Java program and seeing what it prints. You learn which line makes each piece of output, the difference between printing words and printing a number, and how println puts each result on its own line. Everything later in the course shows its answers this way.

### Run Your First Java Program

#### Page 1: workspace

Run `Main.java`. Then change the words in quotes so it prints `Tickets on sale`. Run it again.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello");
    }
}
```

Explanation beside the editor: This is a whole Java program. It is ready to run.

## Run It

Press **Run**. The output panel shows one line:

```
Hello
```

## Change It

The words the program prints are the ones inside the quotes, `"Hello"`. Change them, press Run again, and the output changes too.

Every Java program needs the lines around `main`. What they mean comes later. Your code goes inside `main`.

Tests:
- Prints `'Tickets on sale'`. Hint: Change only the words between the quotes. Keep the quotes, the brackets and the semicolon. Capital T, small letters after.

### Printing Words and Numbers

#### Page 1: text

**What You Just Did**

## Printing
`System.out.println` prints a line of output. What it prints goes inside the brackets.

    System.out.println("Tickets on sale");

Output: `Tickets on sale`

## Quotes
Words go inside quotes. Java prints them exactly as written. The quotes themselves are not printed.

## The Semicolon
The `;` at the end closes the statement. A **statement** is one instruction. Leave it out and Java will not run the program.

#### Page 2: read-code

This program has three println statements. It prints three lines.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Price of one ticket:");
        System.out.println(3);
        System.out.println(3 + 3);
    }
}
```

Notes, one at a time:
- `public class Main {`: Every Java program needs these lines around it. What they mean comes later. The code goes inside main.
- `System.out.println("Price of one ticket:");`: Words in quotes are printed as written. Output line 1: `Price of one ticket:`
- `System.out.println(3);`: A number needs no quotes. Output line 2: `3`. Each println starts a new line, so the 3 sits under the words.
- `System.out.println(3 + 3);`: With no quotes, Java works out the sum before printing. Output line 3: `6`, the price of two tickets.

#### Page 3: choose-one

**What does this statement print?

    System.out.println("2 + 5");**

- ✗ "2 + 5" (hint: The quotes mark the text. They are not printed.)
- ✓ 2 + 5
- ✗ 7 (hint: Look at the quotes around 2 + 5. Text in quotes is printed as it is written.)

Why: The quotes make 2 + 5 text, so Java prints it exactly as written.

#### Page 4: choose-one

**What does this statement print?

    System.out.println(4 + 4);**

- ✗ 4 + 4 (hint: There are no quotes here, so Java works the sum out before it prints.)
- ✓ 8
- ✗ 44 (hint: 4 + 4 is ordinary addition. Java adds the two numbers.)

Why: With no quotes, Java adds 4 and 4 first and prints the result, 8.

#### Page 5: text

**Why Java**

## What People Make With Java
- Android phone apps
- the servers behind banks, shops and booking sites
- large business systems that run for years
- games such as Minecraft

## Why Learn It
- it is one of the most used languages in the world
- Java checks your program before it runs, so many mistakes are caught early
- the same program runs on Windows, Mac and Linux

#### Page 6: fill-gaps

**Make Java print the price of five tickets, 3 + 3 + 3 + 3 + 3, as one number.**

```java
System.out.___(3 + 3 + 3 + 3 + 3)___
```

Tiles: `println`, `;`, `"`, `:`. Right: `println`, `;`

- If they give `"`: A quote would make the sum text, and Java would print the plus signs. Leave the sum bare.
- If they give `:`: A colon does not end a statement in Java. Look at how every println line above ends.

Why: println prints the result of the sum, 15, and the semicolon ends the statement.

### Read and Predict the Output

#### Page 1: choose-one

**What does this program print?

    System.out.println("Tickets:");
    System.out.println(2);
    System.out.println(3 + 3);**

- ✗ Tickets:
2
3 + 3 (hint: The last line has no quotes, so Java works out 3 + 3 before printing.)
- ✗ Tickets: 2 6 (hint: Each println starts a new line. Count the println statements: there are three.)
- ✓ Tickets:
2
6

Why: Three println statements print three lines, and the bare sum 3 + 3 becomes 6.

#### Page 2: keypad

**System.out.println(3 + 3 + 3 + 3);. What number does this statement print?**

Answer: `12`

- If they give `4`: 4 is how many 3s there are. Java adds the 3s together.
- If they give `3333`: The plus signs add. Java does not put the digits side by side here.

Why: There are no quotes, so Java adds the four 3s and prints 12.

#### Page 3: put-in-order

**Put the statements in order so the program prints:

    Order
    4 tickets
    12**

In the right order:
1. `System.out.println("Order");`
2. `System.out.println("4 tickets");`
3. `System.out.println(3 + 3 + 3 + 3);`

Why: Java runs the statements from top to bottom, and each println prints the next line of output.

#### Page 4: fill-gaps

**Make the second line print the words 3 + 3, not the number 6.**

```java
System.out.println("Two tickets cost");
System.out.println(___3 + 3___);
```

Tiles: `"`, `"`, `(`, `;`. Right: `"`, `"`

- If they give `(`: Brackets do not turn a sum into text. The mark that does is around "Two tickets cost" on the first line.
- If they give `;`: The semicolon is already at the end. The gaps sit on each side of the sum.

Why: Quotes on both sides make 3 + 3 text, so Java prints it as written.

#### Page 5: choose-one

**This program does not run:

    System.out.println("Tickets on sale")

What is missing?**

- ✗ Quotes around the words (hint: The words already sit inside two quote marks. Look at the very end of the line.)
- ✓ The semicolon at the end
- ✗ A number to print (hint: println can print words alone, as in your first program. Look at how the line ends.)

Why: Every statement ends with ;, and this one does not, so Java stops before running it.

## Chapter 2: Calculate the Price

A program can remember numbers and do arithmetic with them. Here you store how many tickets are in an order, multiply by the price of one ticket, take 2 off, and print the result. You will see the difference between what a line stores and what it prints.

### Store Numbers in Variables

#### Page 1: read-code

This program works out the price of an order. Read each note, then press Try on the line that sets the number of tickets.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int price = tickets * 3;
        System.out.println(price);
    }
}
```

Notes, one at a time:
- `int tickets = 4;`: This line stores 4 under the name `tickets`. It prints nothing.
- `int price = tickets * 3;`: `*` multiplies. Java takes the 4 stored in `tickets`, times 3, the price of one ticket, and stores 12 in `price`. This line prints nothing either.
- `System.out.println(price);`: No quotes, so Java prints what `price` holds. Output: `12`.

#### Page 2: text

**Variables**

## A Variable Stores a Value
A **variable** is a named place that keeps a value for later lines.

    int tickets = 4;

`tickets` now holds 4.

## int
`int` says the variable holds a whole number. It is written once, when the variable is made.

## The = Sign
`=` stores the value on the right in the variable on the left. It is an instruction, not a question.

## Multiply With *

    int price = tickets * 3;

4 tickets times 3 each: `price` holds 12.

## Storing Is Not Printing
The two lines above print nothing. Output appears only when `println` runs:

    System.out.println(price);

Output: `12`

#### Page 3: choose-one

**What does this program print?

    int tickets = 7;
    int price = tickets * 3;
    System.out.println(price);**

- ✗ price (hint: There are no quotes around `price`, so Java prints the value it stores.)
- ✓ 21
- ✗ 7 (hint: 7 is what `tickets` holds. The line that prints uses `price`, which is 7 times 3.)

Why: tickets holds 7, so price holds 7 * 3 = 21, and println prints that value.

#### Page 4: fill-gaps

**tickets holds 5. Fill in what the second line prints.**

```text
int tickets = 5;
System.out.println("tickets");

Output: ___
```

Tiles: `tickets`, `5`, `"tickets"`. Right: `tickets`

- If they give `5`: Look at the quotes around tickets. Words in quotes are printed as written, even when a variable has the same name.
- If they give `"tickets"`: The quotes mark the text. They are not printed.

Why: The quotes make it text, so Java prints the word tickets, not the value 5.

#### Page 5: choose-one

**How many lines of output does this program print?

    int tickets = 2;
    int price = tickets * 3;
    System.out.println(price);**

- ✗ 3 (hint: Storing a value prints nothing. Count only the println statements.)
- ✓ 1
- ✗ 2 (hint: The first two lines store values. Only println shows output.)

Why: Only the println line prints. It prints 6.

#### Page 6: fill-gaps

**Store 9 tickets, then work out their price at 3 each.**

```java
___ tickets = 9;
int price = tickets ___ 3;
```

Tiles: `int`, `*`, `x`, `+`. Right: `int`, `*`

- If they give `x`: Java does not use the letter x to multiply. Its sign for multiply is the star.
- If they give `+`: + adds 3 once. The price is 3 for each ticket, so multiply.

Why: int makes a whole-number variable, and * multiplies tickets by the price of one ticket.

### Print the Price of an Order

#### Page 1: workspace

Finish `Main.java` so the order of 6 tickets prints these two lines:

- `Price: 18`
- `With 2 off: 16`

Work out the second number in a variable called `reduced`, using `price`. Then press Run.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        int tickets = 6;
        int price = tickets * 3;
        // Store price minus 2 in reduced

        // Print the two lines

    }
}
```

Explanation beside the editor: ## Words and a Number on One Line

Inside `println`, a `+` between words in quotes and a variable joins them into one line.

```
int tickets = 2;
System.out.println("Tickets: " + tickets);
```

Output: `Tickets: 2`

The space before the closing quote keeps the word and the number apart. Without it the output is `Tickets:2`.

## Taking Away With -

`-` subtracts, as in ordinary arithmetic.

```
int cost = 10;
int less = cost - 2;
```

`less` holds 8.

The program in `Main.java` already stores 6 tickets and works out their price.

Tests:
- Prints `'Price: 18\nWith 2 off: 16'`. Hint: Check the spaces after the colons, and that the second line prints reduced, not price. Use two println statements, one for each line.

### Check the Price Calculation

#### Page 1: choose-one

**What does this program print?

    int tickets = 8;
    int price = tickets * 3;
    System.out.println("Tickets: " + tickets);
    System.out.println("Price: " + price);**

- ✗ Tickets: tickets
Price: price (hint: tickets and price sit outside the quotes, so Java prints what they hold.)
- ✓ Tickets: 8
Price: 24
- ✗ Tickets: 8
Price: 8 (hint: price is not the number of tickets. Look at the line that stores it: tickets times 3.)

Why: tickets holds 8 and price holds 8 * 3 = 24; each println joins its words to one of those values.

#### Page 2: keypad

int tickets = 10;
    int price = tickets * 3;
    int reduced = price - 2;
    System.out.println(reduced);

**This order has 10 tickets, and 2 is taken off. What number does the last line print?**

Answer: `28`

- If they give `30`: 30 is price, 10 times 3. The line prints reduced, which takes 2 off price.
- If they give `8`: 8 is 10 minus 2. Java multiplies first on the line above, so reduced is price minus 2.

Why: price is 10 * 3 = 30, and reduced is 30 - 2 = 28.

#### Page 3: choose-one

**Which line prints `Total: 15` when total holds 15?**

- ✓ System.out.println("Total: " + total);
- ✗ System.out.println("Total:" + total); (hint: This prints Total:15 with no space. The space belongs inside the quotes, after the colon.)
- ✗ System.out.println("Total: total"); (hint: Here total is inside the quotes, so it is printed as the word total.)

Why: The words and the space sit inside the quotes, and total sits outside them, so Java prints its value.

#### Page 4: put-in-order

**Put the lines in order so the program prints `Price: 12`.**

In the right order:
1. `int tickets = 4;`
2. `int price = tickets * 3;`
3. `System.out.println("Price: " + price);`

Why: A variable has to hold its value before a later line uses it: tickets first, then price from tickets, then the print.

#### Page 5: fill-gaps

**Finish the program so it prints `With 2 off: 13` for 5 tickets.**

```java
int tickets = 5;
int price = tickets ___ 3;
int reduced = price ___ 2;
System.out.println("With 2 off: " + ___)___
```

Tiles: `*`, `-`, `reduced`, `;`, `+`, `price`, `:`. Right: `*`, `-`, `reduced`, `;`

- If they give `price`: price is 15, before 2 comes off. The line should print the smaller number.
- If they give `+`: + here would add. Check which sign each line needs: times for the price, minus for the 2 off.
- If they give `:`: A statement ends with a semicolon, not a colon.

Why: 5 * 3 = 15, 15 - 2 = 13, and printing reduced shows 13 after the label.

## Chapter 3: Make the Program Decide

A real ticket program has to choose: does this order get the discount or not? You learn how Java compares two numbers, how an if statement runs a line only when a comparison is true, and how to test orders of 4 and 5 tickets to check the rule is right on both sides.

### Decide With if

#### Page 1: read-code

This program takes 2 off only for orders of five or more tickets. Read each note, then press Try on the first line.

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 6;
        int price = tickets * 3;
        if (tickets >= 5) {
            price = price - 2;
        }
        System.out.println("Price: " + price);
    }
}
```

Notes, one at a time:
- `int tickets = 6;`: An order of 6 tickets.
- `int price = tickets * 3;`: 6 times 3: price holds 18.
- `if (tickets >= 5) {`: `>=` means greater than or equal to. 6 is at least 5, so this is true and the line inside the curly braces runs.
- `price = price - 2;`: No `int` here, because price already exists. Java works out 18 - 2 with the old value, then stores 16 in price.
- `System.out.println("Price: " + price);`: This line sits after the if, so it runs for every order. Output: `Price: 16`.

#### Page 2: text

**How the Program Decides**

## A Comparison Is True or False

    tickets >= 5

`>=` means greater than or equal to.
- tickets is 6: true
- tickets is 5: true
- tickets is 4: false

## if Runs Lines Only When True

    if (tickets >= 5) {
        price = price - 2;
    }

The comparison goes in round brackets. The lines to run go inside the curly braces `{ }`. When the comparison is false, Java skips them and carries on after the closing brace.

## Changing a Stored Value

    price = price - 2;

With no `int` in front, this changes a variable that already exists. Java works out the right side with the old value, 18 - 2, and stores 16 in price.

#### Page 3: choose-one

**tickets holds 5. Is `tickets >= 5` true or false?**

- ✓ true
- ✗ false (hint: >= is greater than OR equal to. 5 is equal to 5.)

Why: 5 is equal to 5, and >= includes equal, so an order of exactly 5 gets the 2 off.

#### Page 4: choose-one

**What does this program print?

    int tickets = 3;
    int price = tickets * 3;
    if (tickets >= 5) {
        price = price - 2;
    }
    System.out.println("Price: " + price);**

- ✗ Price: 7 (hint: 3 is not 5 or more, so the comparison is false and the line inside the braces is skipped.)
- ✓ Price: 9
- ✗ Nothing is printed (hint: Only the line inside the braces is skipped. The println is after the closing brace, so it always runs.)

Why: tickets >= 5 is false for 3, so nothing is taken off and price stays 3 * 3 = 9.

#### Page 5: choose-one

**After these lines, what does price hold?

    int price = 21;
    price = price - 2;**

- ✗ 21 (hint: The second line stores a new value in price: the old 21 minus 2.)
- ✓ 19
- ✗ -2 (hint: Java uses the old value of price on the right side, so it is 21 - 2.)

Why: Java works out 21 - 2 with the old value, then stores 19 in price.

#### Page 6: fill-gaps

**Take 2 off only when the order has five or more tickets.**

```java
___ (tickets ___ 5) {
    price = price - 2;
}
```

Tiles: `if`, `>=`, `when`, `>`. Right: `if`, `>=`

- If they give `>`: > is greater than, so an order of exactly 5 would miss the 2 off. Five or more needs the sign that includes equal.
- If they give `when`: Java's word for a decision is if.

Why: if runs the line in the braces only when tickets >= 5 is true, which includes exactly 5.

### Test the Rule on Both Sides

#### Page 1: text

**Two Orders Either Side of 5**

## Why Test Both Sides
A rule can look right and still be wrong at the edge. Run it for the last order that should not get 2 off and the first one that should.

## Order of 4
- price: 4 * 3 = 12
- tickets >= 5: false, so the if is skipped
- Output: `Price: 12`

## Order of 5
- price: 5 * 3 = 15
- tickets >= 5: true, so price = 15 - 2
- Output: `Price: 13`

If both lines come out like this, the rule is right on both sides of 5.

#### Page 2: keypad

int tickets = 7;
    int price = tickets * 3;
    if (tickets >= 5) {
        price = price - 2;
    }
    System.out.println("Price: " + price);

**Work through an order of 7, the same way. Price before the if: 7 * 3 = 21. Is 7 >= 5? Yes, so the if runs. What does the program print after `Price: `?**

Answer: `19`

- If they give `21`: 21 is the price before the if. The comparison is true for 7, so 2 comes off.
- If they give `5`: 7 - 2 is 5, but the 2 comes off price, not tickets. Look at the line inside the braces.

Why: 21 before the if, then 21 - 2 = 19 because 7 is at least 5.

#### Page 3: choose-one

**Someone wrote the rule with `>`:

    if (tickets > 5) {
        price = price - 2;
    }

The steps for an order of 5: price is 5 * 3 = 15. Is `5 > 5` true? What does the program print?**

- ✓ Price: 15
- ✗ Price: 13 (hint: > means strictly greater. 5 is not greater than 5, so the line inside the braces is skipped.)

Why: 5 > 5 is false, so an order of 5 misses its 2 off. The test at 5 catches this mistake; a test at 6 would not.

#### Page 4: choose-one

**Which pair of orders best checks the rule "five or more tickets get 2 off"?**

- ✗ 6 tickets and 7 tickets (hint: Both get 2 off under either rule. Test one order that should not get it.)
- ✓ 4 tickets and 5 tickets
- ✗ 2 tickets and 10 tickets (hint: Both rules, >= 5 and > 5, give the same answers for 2 and 10. The mistake hides at the edge.)

Why: 4 is the last order without the 2 off and 5 is the first with it, so a mistake at the edge shows up.

#### Page 5: fill-gaps

**This output is for an order of 5. Fill in the price the program prints.**

```text
Tickets: 5
Price: ___
```

Tiles: `13`, `15`, `3`. Right: `13`

- If they give `15`: 15 is 5 * 3, before the if. 5 >= 5 is true, so 2 comes off.
- If they give `3`: 3 is the price of one ticket. The program prints the whole order.

Why: 5 * 3 = 15, and 5 >= 5 is true, so the program prints 15 - 2 = 13.

### Mixed Check on Deciding

#### Page 1: choose-one

**What does this program print?

    int tickets = 2;
    System.out.println(tickets * 3);
    System.out.println("tickets * 3");**

- ✗ 6
6 (hint: The second line has quotes, so Java prints it as written.)
- ✓ 6
tickets * 3
- ✗ tickets * 3
tickets * 3 (hint: The first line has no quotes, so Java works out 2 * 3.)

Why: Without quotes Java works the value out; with quotes it prints the text as written.

#### Page 2: keypad

int tickets = 12;
    int price = tickets * 3;
    if (tickets >= 5) {
        price = price - 2;
    }
    System.out.println("Price: " + price);

**What number does this program print after `Price: `?**

Answer: `34`

- If they give `36`: 36 is 12 * 3, before the if. 12 is at least 5, so 2 comes off.
- If they give `10`: The 2 comes off price, not tickets.

Why: 12 * 3 = 36, and 12 >= 5 is true, so the program prints 36 - 2 = 34.

#### Page 3: choose-many

**For which orders does this program print a smaller number than tickets * 3?

    if (tickets >= 5) {
        price = price - 2;
    }**

- ✗ 4 tickets (hint: 4 >= 5 is false, so nothing comes off.)
- ✗ 1 ticket (hint: 1 >= 5 is false, so nothing comes off.)
- ✓ 9 tickets
- ✓ 5 tickets

Why: Only orders where tickets >= 5 is true get 2 off: 5 and 9, not 1 or 4.

#### Page 4: put-in-order

**Put the lines in order so an order of 6 prints `Price: 16`.**

In the right order:
1. `int tickets = 6;`
2. `int price = tickets * 3;`
3. `if (tickets >= 5) {`
4. `    price = price - 2;`
5. `}`
6. `System.out.println("Price: " + price);`

Why: The price has to exist before the if changes it, and the print comes last, after the closing brace, so it shows the final price.

#### Page 5: choose-one

**This program prints `Price: 15` for an order of 5. What is wrong?

    int price = tickets * 3;
    if (tickets > 5) {
        price = price - 2;
    }**

- ✓ > should be >=, so that exactly 5 counts
- ✗ tickets * 3 should be tickets + 3 (hint: Each ticket costs 3, so multiplying is right. The order of 5 is the edge of the rule.)
- ✗ - should be + (hint: The 2 is taken off, so minus is right. Look at what happens for exactly 5.)

Why: 5 > 5 is false, so the order of 5 is skipped. >= includes 5.

## Chapter 4: Price a New Order

Here you put everything together. You will finish and then write the rule for new orders, calculate and print the total, and check it against orders just below, at and above five tickets. The course ends with your own version of the ticket-price program.

### Finish the Rule in a Method

#### Page 1: workspace

Finish `orderPrice` in `Main.java`. Add the rule so that orders of five or more tickets get 2 off the whole order. Keep `return price;` as the last line of the method.

- `orderPrice(4)` gives 12
- `orderPrice(5)` gives 13

Then press Run. `main` prints the total for 7 tickets.

Starter `Main.java`:
```java
public class Main {
    static int orderPrice(int tickets) {
        int price = tickets * 3;
        // Take 2 off for five or more tickets

        return price;
    }

    public static void main(String[] args) {
        System.out.println("Total: " + orderPrice(7));
    }
}
```

Explanation beside the editor: ## A Method Works Out the Price for Any Order

A **method** is a named block of code. Each time a line calls it, it runs again with a new number.

```
static int timesThree(int n) {
    int result = n * 3;
    return result;
}
```

- `int timesThree` names the method and says it gives back a whole number.
- `int n` in the brackets is its **parameter**: the number it is called with.
- `return result;` hands the value back.

The word `static` is needed in front for now. What it means comes later.

## Calling It

```
System.out.println(timesThree(4));
System.out.println(timesThree(7));
```

Output:

```
12
21
```

`timesThree(4)` runs the method with `n` holding 4, and becomes 12.

`orderPrice` in `Main.java` already works out 3 per ticket. Syntax will call it with orders on both sides of 5.

Tests:
- `orderPrice(4)` gives `12`. Hint: 4 tickets is not five or more, so nothing comes off: 4 * 3 = 12.
- `orderPrice(5)` gives `13`. Hint: Exactly 5 gets 2 off. Check you used >=, not >.
- Prints `'Total: 19'`. Hint: 7 tickets: 21, minus 2. Make sure the if sits before return price;.
- `orderPrice(11)` gives `31` (hidden). Hint: 

### Price a New Order on Your Own

#### Page 1: workspace

In `Main.java`, write the body of `orderPrice` from nothing:

- each ticket costs 3
- an order of five or more tickets gets 2 off the whole order
- return the total

Then finish `main` so a new order of 8 tickets prints exactly:

- `Tickets: 8`
- `Total: 22`

Starter `Main.java`:
```java
public class Main {
    static int orderPrice(int tickets) {
        // Write the rule here

    }

    public static void main(String[] args) {
        int tickets = 8;
        // Print the two lines

    }
}
```

Explanation beside the editor: ## The Whole Program, Your Way

Nothing new here. Everything this program needs has come before: a variable for the price, `*` and `-`, an `if` with `>=`, `return`, and `println` with a label in quotes joined by `+`.

## Check Both Sides

Before you press Run, work out by hand what an order of 4 and an order of 5 should cost. The tests check those two, a larger order, and one hidden order.

The lines around `main` and the word `static` are the same as in the last lesson.

Tests:
- `orderPrice(4)` gives `12`. Hint: 4 tickets gets nothing off: 4 * 3 = 12.
- `orderPrice(5)` gives `13`. Hint: Exactly 5 tickets gets 2 off. >= includes 5; > does not.
- Prints `'Tickets: 8\nTotal: 22'`. Hint: Check the space after each colon, and that the second line prints orderPrice(tickets), not tickets * 3.
- `orderPrice(30)` gives `88` (hidden). Hint: 

