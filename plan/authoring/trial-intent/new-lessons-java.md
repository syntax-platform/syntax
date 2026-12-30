# Lesson: Make Java Print a Ticket Sign

intent:
Now: Has never written or run code. Likely mistakes: thinks quotes are decoration, so will write `"3 + 3"` and expect 6, or type words with no quotes and expect them to print. Will also type a new line outside main's braces, or delete one of the lines around it.
After: Writes a program that prints `Four tickets` and then `12`, with Java adding up the 12 from 3 + 3 + 3 + 3.
Proof: In a program with nothing inside main yet: "A family buys four tickets at 3 dollars each. Make the program print Four tickets, then 12, and let Java add up the 12."
Need: Seeing a cinema sign they changed come out of the computer, then seeing Java add up a ticket total for them. Adding up a total is the first thing the ticket program will do, so it is the reason to care about numbers.
Leave out: What class, public, static, void, String[] args and System.out each mean. Today they keep the first two lines and the last two exactly as they are and type only inside main. Chapter 4 has them write a line shaped like main's for their own rule, so the words get explained where they are needed. Also left out: joining words and a number on one line with + (today each goes on its own line), variables, print versus println, and single quotes.
Pages:
1. workspace: run a ready sign program, change its words to `Tickets are 3 dollars each`. Notice: whatever is between the quotes comes out exactly. First, because one change and one Run show them the computer will say what they write.
2. read-code: one line with words in quotes and one with `3 + 3` and no quotes. Notice: without quotes Java works the sum out, so it prints 6. Next, because now that quotes print words, they will assume quotes go round everything.
3. choose-one: predict `"3 + 3 + 3"` against `3 + 3 + 3`. Notice: the same characters print differently depending on the quotes. They have to predict before they see it, so they find out whether page 2 changed what they expect.
4. fill-gaps: finish a two-line sign, `Two tickets` and then 6. Notice: they have to choose quotes for the words and none for the sum. Comes before the Proof so they make that choice once with tiles before typing it alone.
5. workspace, the Proof: four tickets, a number of tickets they have not used yet, with an empty main.
Rejected: opening with a page that explains the frame line by line. Six new words before anything prints, and nothing on screen would need them. Also rejected: a page about missing quotes on their own. That error is handled as a wrong-answer reply and in a test hint, where it comes up.

### Page 1: workspace

title: Your first sign

teach:
## The line that prints
```java
System.out.println("Welcome to Lumen Cinema");
```
This puts the words between the quotes in the output panel, then moves to the next line.

## Where Java starts
```java
public static void main(String[] args) {
```
Java starts here. It runs the lines between this `{` and its `}`, top to bottom.

## The lines to leave alone
Keep the first two lines and the last two exactly as they are. Type only between main's `{` and `}`, where the println line is. In chapter 4 you write a line like main's yourself, for your ticket rule, and each word in it is explained there.

prompt:
Press Run and read the output panel. Then change the words between the quotes so the program prints this, and press Run again:
```
Tickets are 3 dollars each
```

language: java

files:
- name: Main.java
  code:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Welcome to Lumen Cinema");
    }
}
```
  solution:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets are 3 dollars each");
    }
}
```

tests:
- prints:
```
Tickets are 3 dollars each
```
  hint: Change only the words between the two quote marks. Keep both quotes, and keep the `);` after them.

why: Whatever you put between the quotes comes out exactly, letter for letter and space for space.

### Page 2: read-code

title: Words and sums

body: This program prints two lines. Read each note, then try its change.

language: java

code:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Lumen Cinema");
        System.out.println(3 + 3);
    }
}
```

notes:
- on: `System.out.println("Lumen Cinema");`
  say: The quotes tell Java to print these characters exactly. This line prints:
```
Lumen Cinema
```
- on: `System.out.println(3 + 3);`
  say: There are no quotes here, so Java works the sum out first. This line prints:
```
6
```
  try:
    put: `System.out.println("3 + 3");`
    see:
```
3 + 3
```
- on: `;`
  say: Each line inside main ends with `;`. It tells Java where the line stops.
  try:
    put: `System.out.println(3 + 3)`
    see:
```
error: ';' expected
```

### Page 3: choose-one

before:
figure: program, java
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("3 + 3 + 3");
        System.out.println(3 + 3 + 3);
    }
}
```

prompt: Three tickets cost 3 dollars each. What does this program print?

choices:
- id: a
  label:
```
9
9
```
  hint: That's what you'd get if both lines added up the sum. Look at the first println: its sum is inside quotes.
- id: b
  label:
```
3 + 3 + 3
3 + 3 + 3
```
  hint: The second println has no quotes, so Java adds before it prints.
- id: c
  label:
```
3 + 3 + 3
9
```
- id: d
  label: An error, and nothing prints.
  hint: Both lines are correct Java. One prints characters, the other prints a number.

answer: c

why: The first line has quotes, so Java prints the characters exactly as they are written. The second has none, so Java adds 3 + 3 + 3 and prints 9.

### Page 4: fill-gaps

before:
figure: output
```
Two tickets
6
```

prompt: Fill the gaps so the program prints the two lines above. Let Java work out the 6.

text:
```java
System.out.println([1]Two tickets[2]);
System.out.println([3]);
```

answers:
- 1: `"`
- 2: `"`
- 3: `3 + 3`

extra:
- `"3 + 3"`
- `;`

mistakes:
- put: `"3 + 3"`
  say: With quotes, Java prints the characters 3 + 3. The sign needs 6, so leave the quotes off and Java adds.
- put: `;`
  say: A `;` ends a line, and the line already has one after the `)`. Words need a quote on each side so Java prints them exactly.

why: The words sit between quotes, so Java prints them as they are. The sum has no quotes, so Java adds 3 + 3 and prints 6.

### Page 5: workspace

title: Four tickets

teach:
## Words
Put words between quotes and Java prints them exactly.
```java
System.out.println("Two tickets");
```
prints
```
Two tickets
```

## Sums
Leave the quotes off and Java works the sum out first.
```java
System.out.println(3 + 3);
```
prints
```
6
```

## Where your lines go
Type each line between main's `{` and `}`, and end it with `;`.

prompt:
A family buys four tickets at 3 dollars each. Make the program print these two lines, and let Java add up the 12:
```
Four tickets
12
```

language: java

files:
- name: Main.java
  code:
```java
public class Main {
    public static void main(String[] args) {

    }
}
```
  solution:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Four tickets");
        System.out.println(3 + 3 + 3 + 3);
    }
}
```

tests:
- prints:
```
Four tickets
12
```
  hint: Use two println lines inside main. The first has Four tickets between quotes. The second has the sum with no quotes.
- prints:
```
Four tickets
```
  hint: If Java says it cannot find a symbol, a word is missing its quotes. Put one quote before Four and one after tickets.

why: You put quotes round the words and none round the sum, so Java printed the words as typed and added 3 + 3 + 3 + 3 for you.


# Lesson: Write the Rule Once

intent:
Now: Can write the price rule inside main: `int tickets`, `total = tickets * 3`, `if (tickets >= 5)` taking 2 off, and print it with a label using +. Has tested orders of 4 and 5 tickets. Has never written a method. Likely mistakes: will put `price(6);` on its own line and expect the total to appear in the output panel. Will also print the total inside the method instead of handing it back with return.
After: Writes `static int price(int tickets)` that hands back the total, and prints `price(4)` and `price(5)`, getting 12 and 13.
Proof: With nothing inside main and no price method yet: "Write price, which takes a number of tickets and hands back the total. Print the totals for 4 and for 5 tickets." Hidden tests check 1 and 10 tickets.
Need: A program that prices two orders by copying the rule. The ticket price goes up, the change is made in one copy only, and the second order comes out wrong. They work out the wrong total themselves.
Leave out: What public means and why main has it (price doesn't need it). The words "parameter" and "argument"; they say "the number it takes" and "hands back". Methods that take two numbers, methods that return nothing other than main, and naming rules. static gets one sentence: type it at the start, as main's line has it, because without it main can't use price.
Pages:
1. choose-one: predict Order 2 in the copied program after a price change. Notice: the copy that wasn't changed gives a wrong total. First, because it makes one rule in one place feel needed before they see one.
2. read-code: the same rule as a method price, used twice from main. Notice: the first line says what it takes and what it hands back, return hands the total back, and `price(4)` turns into 12 where it is written. Comes after the Need so every part answers it.
3. choose-one: `price(6);` alone on a line. Notice: nothing shows, because the value handed back is thrown away. Here, because this is their most likely mistake and the read-code page only showed calls inside println.
4. fill-gaps: the method's first line and its return. Notice: int, not void, before the name; a name for the number, not a value, in the brackets; return, not println. Each extra tile is one of those mistakes.
5. keypad: work out `price(5)`. Notice: five gets the discount, so 4 and 5 are the two orders to test. The Proof asks for both sides of five, so they check the edge first.
6. workspace, the Proof: write price from nothing and print 4 and 5. Hidden tests use 1 and 10.
Rejected: opening with the method's syntax. A first line with four new parts means nothing until a copied rule has gone wrong. Also rejected: a text page on return. The choose-one with nothing in the output panel teaches it through something they predicted wrong.

### Page 1: choose-one

before:
figure: program, java
```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int total = tickets * 4;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Order 1: " + total);

        tickets = 6;
        total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Order 2: " + total);
    }
}
```

prompt: Tickets now cost 4 dollars, and the price line for Order 1 was changed to match. What does the Order 2 line print?

choices:
- id: a
  label: `Order 2: 22`
  hint: 22 is what 6 tickets should cost at 4 dollars: 24, then 2 off. Look at Order 2's price line. It still says `* 3`.
- id: b
  label: `Order 2: 16`
- id: c
  label: `Order 2: 18`
  hint: 18 is 6 * 3 with nothing taken off. 6 >= 5 is true, so the if takes 2 off.
- id: d
  label: `Order 2: 24`
  hint: 24 is 6 * 4, but Order 2's price line doesn't multiply by 4. Read the line `total = tickets * 3;` under `tickets = 6;`.

answer: b

why: Order 2's copy of the rule still multiplies by 3. 6 * 3 is 18, and 2 off makes 16. The price changed in one copy only, so this order is now 6 dollars too cheap. If the rule is written once, in one place, a change reaches every order.

### Page 2: read-code

title: The rule, written once

body: Here the rule sits in one place, named price, and main uses it for two orders. price is inside the class's braces next to main, not inside main. Read each note, then try its change.

language: java

code:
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
        System.out.println(price(4));
        System.out.println(price(6));
    }
}
```

notes:
- on: `static int price(int tickets) {`
  say: This line makes a rule named price. `int tickets` in the brackets is the number of tickets it gets each time it is used. The `int` before price means it hands back a whole number. Start the line with `static`, as main's line does, because without it main can't use price.
- on: `int total = tickets * 3;`
  say: This is the rule you already wrote, now between price's `{` and `}`. tickets is whatever number price was given this time.
- on: `return total;`
  say: return hands total back to the place where price was used, and price stops here.
  try:
    put: `return 0;`
    see:
```
0
0
```
- on: `System.out.println(price(4));`
  say: `price(4)` runs the rule with tickets set to 4. It hands back 12, which takes the place of `price(4)`, so println prints:
```
12
```
  try:
    put: `System.out.println(price(5));`
    see:
```
13
```
- on: `System.out.println(price(6));`
  say: The same rule, now given 6. It prints:
```
16
```
  To change the ticket price for every order now, you change one line: the `* 3` inside price.
  try:
    put: `int total = tickets * 4;`
    see:
```
16
22
```

### Page 3: choose-one

before:
figure: program, java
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
        price(6);
    }
}
```

prompt: What shows in the output panel when this runs?

choices:
- id: a
  label: `16`
  hint: price(6) does work out 16 and hands it back to main. This line does nothing with it, and only println puts anything in the output panel.
- id: b
  label: Nothing
- id: c
  label: An error message
  hint: Java accepts this line. price exists and is given a whole number, so it runs. It just shows nothing.

answer: b

why: return hands 16 back to main, and this line doesn't use it, so the 16 is lost. To see it, put the call inside println:
```java
System.out.println(price(6));
```

### Page 4: fill-gaps

prompt: Fill the gaps so price takes a number of tickets and hands back the total.

text:
```java
static [1] price([2]) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    [3] total;
}
```

answers:
- 1: `int`
- 2: `int tickets`
- 3: `return`

extra:
- `void`
- `6`
- `System.out.println`

mistakes:
- put: `void`
  say: void means the method hands nothing back, which is why main's line has it. price hands back the total, a whole number, so it says int.
- put: `6`
  say: `price(6)` is how main uses the rule. The method's own line needs a name for whatever number arrives, so the lines below can use it: `int tickets`.
- put: `System.out.println`
  say: That would show total in the output panel, but main would get nothing back to use. return hands total back to wherever price was used.

why: `int` before the name says price hands back a whole number. `int tickets` names the number it is given, so the rule can use tickets. `return` hands total back.

### Page 5: keypad

before:
figure: program, java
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
        System.out.println(price(5));
    }
}
```

prompt: What does this program print?

sameAs: 13

mistakes:
- entry: 15
  say: 15 is 5 * 3 before the discount. 5 >= 5 is true, so the if takes 2 off.
- entry: 12
  say: 12 is what price(4) hands back. Here price is given 5, which is enough for the discount.

whyRight: 5 * 3 is 15, and 5 >= 5 is true, so 2 comes off and price hands back 13. Five is the smallest order with the discount, so testing 4 and 5 checks both sides of where the rule changes.

### Page 6: workspace

title: Write price yourself

teach:
## The method's first line
```java
static int price(int tickets) {
```
`static` as on main's line, then `int` because it hands back a whole number, then its name, then the number it takes, in brackets.

## Handing back
```java
return total;
```
This sends total back to where price was used.

## Using it
Put the call inside println to see what comes back:
```java
System.out.println(price(4));
```

## Where it goes
Write price inside the class's braces, above main, not inside main's braces.

prompt:
Write a method price that takes a number of tickets and hands back the total: 3 dollars a ticket, and 2 off the whole order at five or more tickets. Then, in main, print the total for 4 tickets and for 5 tickets, one order on each side of five. The output panel should show:
```
12
13
```

language: java

files:
- name: Main.java
  code:
```java
public class Main {

    public static void main(String[] args) {

    }
}
```
  solution:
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
        System.out.println(price(4));
        System.out.println(price(5));
    }
}
```

tests:
- prints:
```
12
13
```
  hint: In main, print price(4), then price(5), each inside its own println.
- run: price(4)
  gives: 12
  hint: Four is below five, so there's no discount: 4 * 3. Check that price ends with return total.
- run: price(5)
  gives: 13
  hint: Five gets the discount. Check that the if says >= 5, not > 5.
- run: price(10)
  gives: 28
  hidden: true
  hint: Ten tickets is 30, minus 2. Check that the if takes 2 off total, not off tickets.
- run: price(1)
  gives: 3
  hidden: true
  hint: One ticket is 3 dollars with nothing off. Check that the multiplication uses tickets, not a fixed number.

why: The rule is written once, in price. main gives it any number of tickets and prints what comes back. Testing 4 and 5 shows the discount starts at exactly five.
