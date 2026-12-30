# Ticket Prices in Java

*Write or finish the Java rule that prints the price of a new ticket order, taking 2 off orders of five or more tickets.*

Written by a strong AI author (Claude Opus) through the MCP alone, on the draft guidance after the fixes to the first sample (branch authoring-repertoire-draft, commit 3e23265). Chapter 1 only.

## Chapter 1: Print and calculate a price

You start by running a real Java program and seeing what it prints. Then you learn how a program keeps a number, like how many tickets, and works out the price with ordinary arithmetic. By the end you can read each line and predict the output.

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

Explanation beside the editor: This is a Java **program**. It is ready to run.

```
System.out.println("Hello");
```

Press **Run**. The word `Hello` appears in the **output**, the panel that shows what the program prints.

Every Java program needs the lines around this one. What they mean comes later. Your code goes inside `main`.

Tests:
- Prints `'Tickets on sale'`. Hint: Change only the words between the quotes. Keep the quotes and the semicolon. Check the capital T and the spaces.

### Printing Words and Numbers

#### Page 1: text

**What You Just Did**

## Printing
`System.out.println` shows one line in the output.

```
System.out.println("Tickets on sale");
```

Output: `Tickets on sale`

## Quotes
The words go inside quotes. Java prints them as they are written. The quotes themselves are not printed.

## The Semicolon
Each instruction ends with `;`. It tells Java where the instruction stops.

#### Page 2: choose-one

```java
System.out.println("Tickets: 4");
```

**What does this line print?**

- ✗ Tickets (hint: Everything between the quotes is printed, the colon and the 4 too.)
- ✓ Tickets: 4
- ✗ "Tickets: 4" (hint: The quotes mark where the text starts and stops. They are not printed.)

Why: Java prints everything between the quotes, exactly as written, and leaves the quotes out.

#### Page 3: fill-gaps

**Make Java print Sold out.**

```java
System.out.___("Sold out")___
```

Tiles: `println`, `;`. Right: `println`, `;`

- If they give `printline`: Java has no `printline`. Look back at the line that printed `Tickets on sale`: the name is shorter.
- If they give `:`: A colon does not end an instruction in Java. The mark that does has a dot above a comma.

Why: `println` prints a line, and the instruction ends with `;`.

#### Page 4: text

**Why Java**

## What People Make With Java
- Android phone apps
- the systems behind banks, shops and booking sites
- large games such as Minecraft

## Why Learn It
- it runs on almost every computer and phone
- it is strict, so many mistakes are caught before the program runs
- it is one of the most used languages at work

#### Page 5: text

**Numbers Without Quotes**

## Arithmetic
Without quotes, Java works out the sum first and prints the result. `*` is the times sign.

```
System.out.println(4 * 3);
```

Output: `12`

## With Quotes
In quotes, the same characters are only text. Java prints them as written.

```
System.out.println("4 * 3");
```

Output: `4 * 3`

## The Other Signs
- `+` adds: `5 + 2` is 7
- `-` subtracts: `5 - 2` is 3

#### Page 6: choose-one

```java
System.out.println(5 * 3);
```

**What does this line print?**

- ✓ 15
- ✗ 5 * 3 (hint: There are no quotes here, so Java works the sum out first.)
- ✗ 8 (hint: `*` is the times sign, not plus.)

Why: With no quotes, Java works out 5 times 3 and prints 15.

#### Page 7: choose-one

```java
System.out.println("2 * 3");
```

**What does this line print?**

- ✗ 6 (hint: Look at the quotes. Inside quotes, Java does no arithmetic.)
- ✓ 2 * 3

Why: The quotes make `2 * 3` text, so Java prints it as written.

#### Page 8: read-code

One ticket costs 3. This program prints a heading, then the price of 4 tickets.

```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Price of 4 tickets:");
        System.out.println(4 * 3);
    }
}
```

Notes, one at a time:
- `public class Main {`: Every Java program needs these lines around it. What they mean comes later. The code goes inside main.
- `System.out.println("Price of 4 tickets:");`: Text in quotes, so the first line of output is `Price of 4 tickets:`.
- `System.out.println(4 * 3);`: No quotes. 4 tickets times 3 each is 12, so the second line of output is `12`.

#### Page 9: keypad

**A program has this line. What number does it print?

`System.out.println(7 * 3);`**

Answer: `21`

- If they give `10`: 10 is 7 plus 3. `*` means times.

Why: There are no quotes, so Java works out 7 times 3 and prints 21.

### Storing the Tickets and the Price

#### Page 1: read-code

One ticket costs 3. This program stores how many tickets are bought, works out the price, and prints both.

Output:

```
Tickets: 4
Price: 12
```

```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int price = tickets * 3;
        System.out.println("Tickets: " + tickets);
        System.out.println("Price: " + price);
    }
}
```

Notes, one at a time:
- `public class Main {`: Every Java program needs these lines around it. What they mean comes later. The code goes inside main.
- `int tickets = 4;`: This stores the number 4 under the name `tickets`. `int` says it is a whole number. Nothing is printed by this line.
- `int price = tickets * 3;`: Java takes the 4 stored in `tickets`, times 3, and stores 12 under the name `price`. Still nothing is printed.
- `System.out.println("Tickets: " + tickets);`: The text `Tickets: ` is printed, then the number stored in `tickets`. The `+` joins them on one line: `Tickets: 4`.
- `System.out.println("Price: " + price);`: Same pattern. `price` has no quotes, so its number is printed, not its name: `Price: 12`.

#### Page 2: text

**Variables**

## Storing a Number
A **variable** is a name that stores a value. `int` means the value is a whole number.

```
int tickets = 4;
```

`tickets` now stores 4.

## Using the Stored Number
Wherever the name appears, Java uses the number it stores.

```
int price = tickets * 3;
```

4 times 3, so `price` stores 12.

## Storing Is Not Printing
These two lines print nothing. Only `System.out.println` puts a line in the output.

## Text and a Number on One Line
`+` after text joins the number onto the text.

```
System.out.println("Price: " + price);
```

Output: `Price: 12`

#### Page 3: choose-one

```java
int tickets = 5;
int price = tickets * 3;
System.out.println("Price: " + price);
```

**What does this program print?**

- ✓ Price: 15
- ✗ Price: price (hint: `price` has no quotes, so Java prints the number it stores, not its name.)
- ✗ Price: 5 (hint: 5 is stored in `tickets`. The second line stores 5 times 3 in `price`.)

Why: `price` stores 5 times 3, which is 15, and the last line prints the text `Price: ` followed by 15.

#### Page 4: choose-one

```java
int tickets = 2;
int price = tickets * 3;
```

**What does this program print?**

- ✓ Nothing
- ✗ 2 and 6 (hint: These lines store numbers. Which instruction puts a line in the output?)
- ✗ 6 (hint: `price` does store 6. Look for a line that prints it.)

Why: Both lines only store numbers. With no `System.out.println`, nothing appears in the output.

#### Page 5: fill-gaps

**One ticket costs 3. Finish the line that works out the price of the tickets stored in `tickets`.**

```java
int price = ___ * ___;
```

Tiles: `tickets`, `3`, `price`, `+`. Right: `tickets`, `3`

- If they give `price`: `price` is the name being stored. The number of tickets is in `tickets`.

Why: The price is the number of tickets times 3, the cost of one ticket.

#### Page 6: keypad

```java
int tickets = 8;
int price = tickets * 3;
System.out.println("Price: " + price);
```

**This program runs. What number is printed after `Price: `?**

Answer: `24`

- If they give `11`: 11 is 8 plus 3. The line uses `*`, which is times.
- If they give `8`: 8 is stored in `tickets`. The line prints `price`.

Why: `price` stores 8 times 3, which is 24.

### Price a New Order

#### Page 1: workspace

A new order is for 7 tickets. In `Main.java`, write the lines that make the program print exactly:

- `Tickets: 7`
- `Price: 21`

Work the price out in the program with `*`. Do not type 21 yourself.

Starter `Main.java`:
```java
public class Main {
    public static void main(String[] args) {
        // Store the tickets, work out the price, print both
    }
}
```

Explanation beside the editor: A ticket program has three steps: store the tickets, work out the price, print the result.

```
int tickets = 2;
int price = tickets * 3;
System.out.println("Tickets: " + tickets);
System.out.println("Price: " + price);
```

Output:

```
Tickets: 2
Price: 6
```

One ticket costs 3. Your code goes inside `main`, where the comment is.

Tests:
- Prints `'Tickets: 7\nPrice: 21'`. Hint: Check each label: a capital letter, a colon, then one space before the number. Print tickets first, then the price.

### Read and Fix Ticket Programs

#### Page 1: keypad

```java
int tickets = 10;
int price = tickets * 3;
System.out.println(price);
```

**What number does this program print?**

Answer: `30`

- If they give `10`: 10 is stored in `tickets`. The program prints `price`.
- If they give `13`: 13 is 10 plus 3. The price line uses `*`, times.

Why: `price` stores 10 times 3, which is 30, and the last line prints it.

#### Page 2: choose-many

**Which of these lines put something in the output? Pick every one.**

- ✓ System.out.println("Sold out");
- ✗ int price = tickets * 3; (hint: This line works out a number and stores it. Nothing is printed.)
- ✗ int tickets = 6; (hint: This line stores 6. It does not print.)
- ✓ System.out.println(price);

Why: Only `System.out.println` prints. The `int` lines store numbers for later lines to use.

#### Page 3: choose-one

```java
int tickets = 6;
System.out.println("tickets");
```

**What does this program print?**

- ✗ 6 (hint: Look at the quotes around `tickets` in the second line.)
- ✓ tickets

Why: In quotes, `tickets` is only text, so Java prints the word as written, not the number stored under that name.

#### Page 4: put-in-order

**Put these lines in an order that prints the price of 5 tickets: `Price: 15`.**

In the right order:
1. `int tickets = 5;`
2. `int price = tickets * 3;`
3. `System.out.println("Price: " + price);`

Why: `price` needs the number in `tickets`, so `tickets` is stored first. The price can only be printed once it is stored.

#### Page 5: choose-one

```java
int tickets = 4;
int price = tickets * 3;
System.out.println("Price: price");
```

**This program prints `Price: price` instead of `Price: 12`. Which last line fixes it?**

- ✗ System.out.println("Price: tickets * 3"); (hint: Inside quotes, Java does no arithmetic. This prints the characters as written.)
- ✓ System.out.println("Price: " + price);
- ✗ System.out.println("Price: " + "price"); (hint: `price` is still in quotes, so it is still printed as a word.)

Why: Taking `price` out of the quotes makes Java use the number it stores, 12, and `+` joins it to the label.

#### Page 6: fill-gaps

**An order is for 9 tickets. Finish the program so it prints `Price: 27`.**

```java
int tickets = ___;
int price = tickets * ___;
System.out.println("Price: " + ___);
```

Tiles: `9`, `3`, `price`, `27`, `tickets`. Right: `9`, `3`, `price`

- If they give `27`: 27 is the price. The first line stores how many tickets are bought.
- If they give `tickets`: That prints the 9 stored in `tickets`. The label says Price.

Why: 9 tickets times 3 each stores 27 in `price`, and the last line prints that number after the label.

#### Page 7: choose-one

```java
int tickets = 3;
int price = tickets * 3;
System.out.println("Tickets: " + tickets);
System.out.println("Price: " + price);
```

**What does this program print?**

- ✗ Tickets: 3 Price: 9, on one line (hint: Each `println` prints its own line.)
- ✓ Tickets: 3 then Price: 9, on two lines
- ✗ Price: 9 then Tickets: 3, on two lines (hint: Java runs the lines from top to bottom.)

Why: Lines run from top to bottom, and each `println` prints one line: first the tickets, then the price, 3 times 3.

