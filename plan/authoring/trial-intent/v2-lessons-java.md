# Lesson: Make the booth's sign

intent:
- Now: Has never written or run a program. Uses apps every day, so expects a computer to take typed English as it is. Likely mistakes: will type the sign's words bare, as in `System.out.println(Front row is sold out);`, with no quote marks; will leave off the semicolon, because English lines don't end in one; and, faced with five lines of program for one line of work, will think they must write or change all five.
- After: In a Main.java whose main is empty, writes the one line that prints a sign of their own, with the capital S, the quote marks and the semicolon right first time.
- Proof: An empty main. "Make the program print: Front row is sold out." Tested on its output.
- Need: Pressing Run and watching the computer print words they changed. Then seeing Java refuse the same words without quote marks. That failure is what makes the quote marks matter, not a rule about them.
- Leave out: class, public, static, void, String[] args, the word "string", print versus println, and what System.out means. None of them helps the learner print a line today. What to do with the lines around their line today is one instruction plus one pointer at what they do: Java starts at main and runs the lines between its braces, so type in there and leave the rest as it is. Numbers are left out too. A number inside quotes looks the same as one outside, and telling them apart is the next lesson's whole job.
- New things: the print line System.out.println("...");, and three marks in it the learner must get right when writing it alone: the quote marks (exact text), the capital S in System, the semicolon. One idea, the print line; the marks are checked one note at a time. Where to type (main's braces) is an instruction, not an idea.
- First page: Nothing to read before acting. Press Run, then change words between quote marks. The panel only points at the line that prints.
- Pages:
  1. workspace: run a ready program, change its words. Notice: what sits between the quote marks comes out letter for letter. First, because seeing their own change appear is the Need.
  2. choose-one: the same line with no quote marks; predict what Run does. Notice: without quotes Java reads the words as its own and stops. Second, because it is the mistake they'd make on the Proof, met while it costs nothing.
  3. read-code: the whole program, one note at a time: where Java starts and where lines go; the exact spelling of println; the semicolon. Each note has a change to try that shows the error. Notice: the frame is where your line goes; each mark is something Java checks. Before the Proof, because the Proof starts from an empty main and needs every mark.
  4. workspace: the Proof.
- Rejected: Starting with what Java is, or a tour of the five lines of the program. The learner has no reason to care about either until a line of theirs has printed. Also rejected: a fourth page practising two print lines. Order of lines belongs with "say what a program will print", next to numbers.

### Page 1: workspace

title: Make the booth's sign

teach:
Press Run. The output panel shows what the program printed.

This line does the printing:

```java
System.out.println("Tickets on sale");
```

Whatever sits between the two quote marks comes out, letter for letter.

prompt:
Change the program so it prints this:

```
Tickets on sale today
```

Then press Run to check.

language: java

files:
- name: Main.java
  code:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets on sale");
    }
}
```
  solution:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets on sale today");
    }
}
```

tests:
- prints: `Tickets on sale today`
  hint: Type today inside the quote marks, just before the second one, with a space in front of it.

why: The quote marks hold the exact words to print, so changing the words between them changes what comes out.

### Page 2: choose-one

before:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println(Tickets on sale);
    }
}
```

prompt: This line has the same words, but no quote marks. What happens when you press Run?

choices:
- a: It prints the line, the same as before
  hint: That's what would happen if Java read English. Without quote marks, Java reads Tickets as one of its own words, and it has no word Tickets.
- b: It runs, but prints nothing
  hint: Java doesn't skip what it can't read. Look at the words with no quote marks around them: Java tries to read those as part of the program.
- c: It stops with an error and prints nothing

answer: c

why: Without quote marks, Java tries to read Tickets on sale as part of the program, finds words it doesn't know, and stops before printing anything. The quote marks are what tell Java: print these exactly.

### Page 3: read-code

title: Where your line goes

language: java

code:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Tickets on sale today");
    }
}
```

notes:
1. on: `public static void main(String[] args) {`
   say: Java starts the program on this line. It runs the lines between this brace and the brace lined up under it, top to bottom. Type your lines in there, and leave the lines around them as they are.

2. on: `System.out.println`
   say: This is println, the command that prints a line. Copy its spelling exactly: Java reads system and System as two different words.
   try:
     put: `system.out.println("Tickets on sale today");`
     see: `error: package system does not exist`

3. on: `;`
   say: The semicolon ends the line, the way a full stop ends a sentence.
   try:
     put: `System.out.println("Tickets on sale today")`
     see: `error: ';' expected`

### Page 4: workspace

title: Write the line yourself

teach:
Your print line goes between main's braces:

```java
System.out.println("your words here");
```

Put your words between the quote marks.

prompt:
The booth needs a new sign. Make the program print this:

```
Front row is sold out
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
        System.out.println("Front row is sold out");
    }
}
```

tests:
- prints: `Front row is sold out`
  hint: Check your line against the one in the panel: a capital S in System, a quote mark before and after the words, and a semicolon at the end. It must sit between main's braces.

why: You wrote a whole print line from nothing: the command, the words in quote marks, and the semicolon that ends it.


# Lesson: Ask the rule for a price

intent:
- Now: Can write the price rule in main for one stored number of tickets (tickets * 3, then 2 off inside an if when tickets >= 5) and print it with a label, and has checked 4 and 5 tickets by changing the stored value. Every number they have printed came from a variable or a sum written on the println line. To price a second order they would copy the whole rule with new variable names. Likely mistake: will write a call such as price(6); on a line by itself and expect the total to appear, because until now nothing has ever produced a number without them printing it on that same line.
- After: Replaces two copies of the rule in main with calls to a given method price, and adds a third order with one line, so main prints Order A: 19, Order B: 13, Order C: 12.
- Proof: A Main.java with price already written and main pricing 7 and 5 tickets with two copies of the rule, one of them wrong. "Replace both copies with calls to price, and add Order C, for 4 tickets." Tested on the printed lines, plus a hidden check that price(5) still gives 13.
- Need: Two copies of the same rule drift apart. One copy says >= 5 and the other says > 5, so two orders of 5 tickets get different totals. They work out the wrong total themselves before anything is named.
- Leave out: Writing a method's first line themselves (static, int before the name, int tickets in the brackets), methods that print instead of handing back, and the words parameter, argument and return type. They only need to call a method today; the method is given, and their instruction is to leave it as it is. Writing it is the next lesson's one new thing, and testing it on both sides of five is the one after. Keeping those apart means this lesson brings only the call.
- New things: calling a method: its name with a number in brackets, the number going into tickets, and the call standing for the number that comes back. Named words: method, call. return is pointed at (it hands the total back), not written by the learner today.
- First page: Nothing new to read. The program on it uses only what they already know, so they can work out the number straight away.
- Pages:
  1. keypad: two copies of the rule, both for 5 tickets, Order B's copy with > instead of >=; what does Order B print? Notice: copies of one rule drift apart. First, because it is the Need, and it uses the boundary they just learned to test.
  2. read-code: the same two orders with the rule written once as price and two calls. Notes on the method, the call (try another number), and return. Notice: the 5 goes into tickets, and the call stands for the total that comes back. Second, because it answers the problem page 1 showed.
  3. choose-one: price(6); alone in main; what prints? Notice: a call hands a number back, and nothing prints it unless a println does. Before the Proof, because it is the likely mistake and the Proof's first wrong attempt would be exactly this.
  4. workspace: the Proof.
- Rejected: Opening with the method's first line, word by word. The learner has no reason to read static int price(int tickets) until two copies have disagreed. Also rejected: a fill-gaps page building one call from tiles, because the read-code page already shows that exact shape and the page would ask nothing new.

### Page 1: keypad

before:
```java
public class Main {
    public static void main(String[] args) {
        int ticketsA = 5;
        int totalA = ticketsA * 3;
        if (ticketsA >= 5) {
            totalA = totalA - 2;
        }
        System.out.println("Order A: " + totalA);

        int ticketsB = 5;
        int totalB = ticketsB * 3;
        if (ticketsB > 5) {
            totalB = totalB - 2;
        }
        System.out.println("Order B: " + totalB);
    }
}
```

prompt: Two classes each ordered 5 tickets, and each order has its own copy of the price rule. What number does the Order B line print?

sameAs: 15

mistakes:
- entry: 13
  say: 13 is what Order A prints. Look at Order B's if: it says > 5, and 5 is not more than 5, so the 2 never comes off.
- entry: 10
  say: That takes 5 off, but the rule takes 2 off, and Order B's copy doesn't take anything off. Check its if with 5 tickets.

whyRight: Order A's copy says >= 5 and Order B's says > 5. They were meant to be the same rule, but one copy was fixed and the other wasn't, so the same 5 tickets cost 13 in one place and 15 in the other. Every copy of a rule is one more place to get it wrong.

### Page 2: read-code

title: The rule written once

body:
The same two orders, with the rule written once and asked twice. It prints:

```
Order A: 13
Order B: 13
```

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
        System.out.println("Order A: " + price(5));
        System.out.println("Order B: " + price(5));
    }
}
```

notes:
1. on: `static int price(int tickets) {`
   say: This is a method: the price rule, written once, with the name price. tickets is the number of tickets it's asked about. It has no value of its own; it gets one each time the method is asked.

2. on: `"Order A: " + price(5)`
   say: This calls price: it asks the method for the total of 5 tickets. The 5 goes into tickets, and the method's lines run from the top.
   try:
     put: `System.out.println("Order A: " + price(6));`
     see: `Order A: 16`

3. on: `return total;`
   say: return hands total back to the line that made the call. Back in main, price(5) stands for that number, 13, and + joins it to the label like any other number.

### Page 3: choose-one

before:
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

prompt: main calls price for 6 tickets, on a line by itself. What does the program print?

choices:
- a: 16
  hint: price does work out 16 and hands it back to that line. Look at the line in main: nothing on it prints.
- b: Nothing
- c: An error, because 6 isn't stored in a variable
  hint: A call can take a number straight in its brackets. The 6 goes into tickets, and the program runs.

answer: b

why: The call works out 16 and hands it back to its line, but nothing on that line uses it, so it is thrown away. To see it, put the call inside a println:

```java
System.out.println(price(6));
```

### Page 4: workspace

title: Price every order with one rule

teach:
A call asks price for one order's total. Put it in a print line where the number goes:

```java
System.out.println("Total: " + price(6));
```

That prints:

```
Total: 16
```

prompt:
Each order in main has its own copy of the rule, and Order B's copy is wrong. Replace both copies with calls to price, and add Order C, for 4 tickets. The program should print:

```
Order A: 19
Order B: 13
Order C: 12
```

Leave the price method as it is.

language: java

files:
- name: Main.java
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
        int ticketsA = 7;
        int totalA = ticketsA * 3;
        if (ticketsA >= 5) {
            totalA = totalA - 2;
        }
        System.out.println("Order A: " + totalA);

        int ticketsB = 5;
        int totalB = ticketsB * 3;
        if (ticketsB > 5) {
            totalB = totalB - 2;
        }
        System.out.println("Order B: " + totalB);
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
        System.out.println("Order A: " + price(7));
        System.out.println("Order B: " + price(5));
        System.out.println("Order C: " + price(4));
    }
}
```

tests:
- prints:
```
Order A: 19
Order B: 13
Order C: 12
```
  hint: Each order needs one line in main: a println with its label, then + and a call to price with that order's tickets in the brackets. If Order B still says 15, its old copy is still there.
- run: `price(5)`
  gives: `13`
  hidden: true
  hint: Leave the price method as it was given: price(5) should still give 13.

why: Every order now goes through the one rule in price, so Order B gets its 2 off like any other order of five or more, and Order C took one line.
