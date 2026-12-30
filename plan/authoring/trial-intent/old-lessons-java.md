# Lesson: Print a Line
taught: System.out.println prints one line; text goes in double quotes, and the quotes are not printed; a missing quote or semicolon stops the program with an error; each line of code ends with a semicolon; the lines in main run from top to bottom, and each println prints on a new line; what Java is, what people make with it and why it is worth learning.
later: what the class line and the main line mean (shown around every program, not explained).

### Page 1: workspace
title: Hello, World!

teach:
Press Run. Java runs the program and shows what it prints under Output.
Edit the code, then press Run again to see the new output.

prompt:
Run it. Then change it to print this, and run it again:
```
Hello, Java!
```

language: java

files:
Main.java
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, World!");
    }
}
```
solution:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}
```

tests:
- prints:
```
Hello, Java!
```
  hint: Change only the word World. The comma, the space and the ! stay as they are, inside the quotes.

why: You changed the words inside the quotes, and Java printed the new words exactly as you wrote them.

### Page 2: text
title: Printing Text

body:
## Print a Line
You just printed a line with `System.out.println`. Put the text you want between its parentheses:
```java
System.out.println("Hello, Java!");
```
Output:
```
Hello, Java!
```

## Quotes
Put the text in double quotes. Java prints what is inside them and leaves the quotes out.

Without quotes, Java looks for something called `Hello` in your code, finds nothing, and stops:
```java
System.out.println(Hello);
```
Output:
```
error: cannot find symbol
```

## Semicolon
End each line of code with a semicolon `;`. Leave it off and Java stops before printing anything:
```java
System.out.println("Hello, Java!")
```
Output:
```
error: ';' expected
```

## The class and main Lines
Every Java program needs the `class` line and the `main` line around its code, each with a pair of curly braces `{ }`. What they mean comes later. Put your code inside `main`, between its braces:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}
```

### Page 3: text
title: Why Java

body:
## What Java Is
- a programming language: you write instructions, and the computer carries them out
- released in 1995, and still one of the most used languages in the world

## What People Make With It
- Android apps
- Minecraft: Java Edition
- the servers behind banking, shopping and booking sites

## Why It Is Worth Learning
- companies all over the world hire people who write Java
- Java checks your code before it runs, so a mistake like a missing semicolon shows up straight away
- Kotlin and C# work much like Java, so what you learn here carries over

### Page 4: choose-one
before:
```java
System.out.println("See you soon");
```

prompt: What does this line print?

choices:
- a: `See you soon`
- b: `"See you soon"`
  hint: You picked the text with its quotes. The quotes mark where the text starts and ends, and Java leaves them out of the output.
- c: `System.out.println("See you soon")`
  hint: You picked the whole command. The command does the printing. Only the text inside the quotes appears.

answer: a

why: Java prints what is between the double quotes, and nothing else from the line.

### Page 5: read-code
title: Two Lines

language: java

code:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Good morning");
        System.out.println("Have a nice day");
    }
}
```

notes:
- on: `System.out.println("Good morning");`
  say: Java runs the lines inside main from top to bottom. This line runs first and prints `Good morning`.
- on: `System.out.println("Have a nice day");`
  say: This line runs next. Each println prints on a new line, so `Have a nice day` appears under `Good morning`. Press Try to print something else on the second line.
  try:
    put: `System.out.println("See you later");`
    see: The second line of output now reads `See you later`. The first line stays `Good morning`, because its println did not change.

### Page 6: put-in-order
prompt:
Put the lines in order so the program prints this:
```
3
2
1
Go!
```

items:
- `System.out.println("3");`
- `System.out.println("2");`
- `System.out.println("1");`
- `System.out.println("Go!");`

why: Java runs the lines from top to bottom, and each println prints on a new line. The line that prints 3 goes first, and the line that prints Go! goes last.

### Page 7: fill-gaps
prompt:
Fill the gaps so the line prints:
```
Done
```

text: `System.out.___(___Done___)___`

answers: `println`, `"`, `"`, `;`

extra: `show`, `'`, `:`

mistakes:
- put: `show`
  say: Java has no show command. Look at the command you used to print Hello, Java!.
- put: `'`
  say: You used a single quote. Java text needs double quotes around it, one at each end.
- put: `:`
  say: You ended the line with a colon. Look at the end of the println lines you have seen: Java needs a different mark there.

why: `println` prints the line, the double quotes mark the text, and the semicolon ends the line of code.

### Page 8: workspace
title: Print Two Lines

teach:
Each `System.out.println` prints one line. Put a second one under the first, inside `main`, and end it with a semicolon.
Press Run to check what it prints.

prompt:
Make the program print these two lines:
```
Hello, Java!
This is my first program
```

language: java

files:
Main.java
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}
```
solution:
```java
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
        System.out.println("This is my first program");
    }
}
```

tests:
- prints:
```
Hello, Java!
This is my first program
```
  hint: If only Hello, Java! shows, add a second System.out.println line under the first one, inside main. If the second line is there but the test fails, compare its words, spaces and capitals with the prompt.

why: Each println printed one line, in the order you wrote them.


# Lesson: Put the Rule in a Method
taught: a method holds code under a name so you write it once and use it many times; calling a method by its name with a value in parentheses, like price(4); a parameter is a variable that gets its value from the call; the int before the method's name says it hands back a whole number; return hands a value back to the call, and the call becomes that value; return prints nothing, main does the printing; the method goes inside the class braces, beside main.
later: what static means (shown on the method line, not explained); the class and main lines are still not explained.

### Page 1: workspace
title: A Second Order

teach:
This program prices an order of 4 tickets: 3 per ticket, and 2 off the whole order at five tickets or more. Press Run to see its total.
To price a second order, give `tickets` a new value with `tickets = 6;`, then work out `total` again with the same rule.

prompt:
Run it. Then add lines at the end of main that price an order of 6 tickets, so the program prints:
```
Total: 12
Total: 16
```

language: java

files:
Main.java
```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Total: " + total);
    }
}
```
solution:
```java
public class Main {
    public static void main(String[] args) {
        int tickets = 4;
        int total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Total: " + total);

        tickets = 6;
        total = tickets * 3;
        if (tickets >= 5) {
            total = total - 2;
        }
        System.out.println("Total: " + total);
    }
}
```

tests:
- prints:
```
Total: 12
Total: 16
```
  hint: If your second line says Total: 18, the second order skipped the 2 off. It needs its own if, after you work out its total. If Java reports that tickets is already defined, store the new value without int in front.

why: 6 tickets cost 6 × 3 = 18. 6 is at least 5, so the if takes 2 off: 16. To get that, you wrote the whole rule a second time.

### Page 2: text
title: Methods

body:
## Write the Rule Once
You just wrote the same rule twice. Put it in a method, and you write it once. A method is code with a name, and you can run it as often as you need:
```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    return total;
}
```

## Call the Method
Write the method's name with the number of tickets in parentheses. Java runs the rule with that number and hands back the total:
```java
System.out.println("Total: " + price(4));
System.out.println("Total: " + price(6));
```
Output:
```
Total: 12
Total: 16
```
Writing `price(6)` is called calling the method with 6.

### Page 3: read-code
title: Inside a Method Call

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
        System.out.println("Total: " + price(4));
        System.out.println("Total: " + price(6));
    }
}
```

notes:
- on: `price(4)`
  say: The program starts in main, as always. `price(4)` calls the method: Java goes to `price` and takes the 4 with it.
- on: `static int price(int tickets) {`
  say: This line starts the method. `price` is its name. The `int` before it says the method hands back a whole number. The main line has `static` too, and what it means comes later. The method sits inside the class braces, beside main, never inside main.
- on: `int tickets`
  say: `tickets` is the method's parameter: a variable that gets its value from the call. For `price(4)`, tickets holds 4.
- on: `int total = tickets * 3;`
  say: The same rule you wrote before. With 4 tickets, total is 4 × 3 = 12. The 3 is the price of one ticket.
- on: `if (tickets >= 5) {`
  say: 4 is less than 5, so Java skips the 2 off. The 5 is the fewest tickets that get it.
- on: `return total;`
  say: `return` hands total back to the call. In main, `price(4)` becomes 12, and println shows `Total: 12`. return prints nothing itself. main does the printing.
- on: `price(6)`
  say: The same method runs again, with 6 in tickets: 6 × 3 = 18, and 6 >= 5, so 2 off makes 16. Press Try to price an order of 5 tickets.
  try:
    put: `System.out.println("Total: " + price(5));`
    see: The second line now reads `Total: 13`. 5 × 3 = 15, and 5 >= 5, so the order gets the 2 off.

### Page 4: keypad
before:
```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    return total;
}
```

prompt: What number does `price(10)` hand back?

sameAs: 28

mistakes:
- entry: 30
  say: 30 is 10 × 3, the total before the if. Check whether 10 tickets passes the if.
- entry: 10
  say: 10 is the number of tickets the call passes in. The method hands back total, so follow total through the rule.

whyRight: tickets holds 10, so total is 10 × 3 = 30. 10 >= 5, so the if takes 2 off: 28.

### Page 5: choose-one
before:
```java
static int price(int tickets) {
    int total = tickets * 3;
    if (tickets >= 5) {
        total = total - 2;
    }
    return total;
}
```

prompt: Which line hands the total back to the call?

choices:
- a: `int total = tickets * 3;`
  hint: This line works out total and stores it. total is still inside price after it runs.
- b: `total = total - 2;`
  hint: This line changes total. It still stays inside price after it runs.
- c: `return total;`

answer: c

why: `return` hands total back to the call, so `price(4)` becomes 12 in main.

### Page 6: fill-gaps
prompt:
Fill the gaps so the line prints the total for 7 tickets:
```
Total: 19
```

text: `System.out.println("Total: " + ___(___));`

answers: `price`, `7`

extra: `total`, `tickets`, `return`

mistakes:
- put: `total`
  say: total is the variable inside the method. A call uses the method's name, on its first line.
- put: `tickets`
  say: tickets is the parameter, and it only exists inside price. In the call, put the number of tickets in this order.
- put: `return`
  say: return goes inside the method to hand a value back. A call starts with the method's name.

why: `price(7)` calls the method with 7: 7 × 3 = 21, and 7 >= 5, so 2 off makes 19.

### Page 7: workspace
title: Add the 2 Off

teach:
`price` takes the number of tickets in its parameter, `tickets`, and hands back `total` with `return`.
Code after `return` never runs, so any change to total goes above it.

prompt:
Run it. 5 tickets should cost 13, not 15. Add the 2 off to price, so the program prints:
```
Total: 12
Total: 13
```

language: java

files:
Main.java
```java
public class Main {
    static int price(int tickets) {
        int total = tickets * 3;
        return total;
    }

    public static void main(String[] args) {
        System.out.println("Total: " + price(4));
        System.out.println("Total: " + price(5));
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
        System.out.println("Total: " + price(4));
        System.out.println("Total: " + price(5));
    }
}
```

tests:
- prints:
```
Total: 12
Total: 13
```
  hint: If the second line still says Total: 15, the 2 off never ran for 5 tickets. Put the if between the total line and return, and check that it compares tickets with >= 5. If Java reports an unreachable statement, your if is below return.
- run: price(4)
  gives: 12
  hint: price(4) should hand back 12. 4 tickets is below 5, so its total gets no 2 off.
- run: price(10)
  gives: 28
  hint: Your method works for the two calls in main but not for 10 tickets. The if should take 2 off for every order of 5 tickets or more.
  hidden: true

why: The if sits inside price, so every call gets the 2 off at five tickets or more. One change to the method fixed both orders.
