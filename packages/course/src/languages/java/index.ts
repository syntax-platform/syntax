import type { WrittenWorkspace } from '../../parts/workspace/declaration.js'
import type { Import, LanguageRules } from '../rules.js'
import { bareJava, writtenJava } from './program.js'
import { aboutJava, explainJava, saysJava } from './words.js'

const example: WrittenWorkspace = {
  title: 'A Method That Answers',
  teach: [
    '```\nstatic int doubled(int n) {\n    return n * 2;\n}\n```',
    '`doubled(4)` sends back 8, so `int total = doubled(4) + 1;` makes `total` 9. Sending a value back is what **`return`** does, and the `int` before the name says that value is a whole number. A named piece of a program like `doubled` is a **method**.',
    '## Asking Another Class',
    '`Ores.IRON` is 4, the number that `Ores.java` keeps under the name `IRON`. Each class has a file of its own, and the dot reaches inside it.',
  ].join('\n\n'),
  prompt: 'Finish `haulWorth` in `Main.java`. `haulWorth(3)` should give 12, because `Ores.java` says one piece of iron is worth 4.\n\n- Return the worth of all the pieces together.\n- For 10 or more pieces, add a bonus of 5.',
  language: 'java',
  files: [
    {
      name: 'Main.java',
      code: 'public class Main {\n    static int haulWorth(int count) {\n        // Write your code here\n        return 0;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(haulWorth(3));\n    }\n}\n',
      solution: 'public class Main {\n    static int haulWorth(int count) {\n        int worth = Ores.IRON * count;\n        if (count >= 10) {\n            worth = worth + 5;\n        }\n        return worth;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(haulWorth(3));\n    }\n}\n',
    },
    { name: 'Ores.java', code: '/** What one piece of each ore is worth. */\npublic class Ores {\n    static final int COAL = 1;\n    static final int IRON = 4;\n    static final int GOLD = 9;\n}\n', locked: true },
  ],
  tests: [
    { run: 'haulWorth(3)', gives: 12 },
    { run: 'haulWorth(9)', gives: 36, hint: 'Nine pieces are not 10 or more, so there is no bonus.' },
    { run: 'haulWorth(10)', gives: 45, hint: '10 pieces earn the bonus too. `>=` means "or more".' },
    { run: 'haulWorth(25)', gives: 105, hidden: true },
  ],
  hints: ['`Ores.IRON` is what one piece is worth. Multiply it by `count`.', 'Keep the worth in an `int`, add 5 to it under an `if`, and return it on the last line.'],
  why: '`return worth;` sends the number back, so `println(haulWorth(3))` shows 12 and each test can check its answer.',
}

/** The package a class is brought in from. */
function imports(code: string): Import[] {
  return bareJava(code).split('\n').flatMap((line, n) =>
    [...line.matchAll(/(?:^|;)\s*import\s+(?:static\s+)?([\w.\s]+?)\s*(?:\.\s*\*\s*)?;/g)].map(([, name]) => ({ name: name!.replace(/\s/g, '').replace(/(?:\.[A-Z]\w*)+(?:\.\w+)?$/, ''), line: n + 1 })))
}

export const java: LanguageRules = {
  name: 'Java',
  version: 'Java 25 (TeaVM 0.17)',
  ending: '.java',
  main: 'Main.java',
  runs: 'browser',
  large: true,
  libraries: [
    { name: 'java.util', gives: 'ArrayList, List, HashMap, Map, HashSet, Arrays, Collections, Random, Scanner and the rest of the usual ones' },
    { name: 'java.util.function', gives: 'Function, Predicate, Supplier and Consumer' },
    { name: 'java.util.stream', gives: 'streams of a list or of numbers' },
    { name: 'java.time', gives: 'LocalDate, LocalTime and Duration' },
    { name: 'java.math', gives: 'BigInteger and BigDecimal' },
  ],
  imports,
  fileName: /^[A-Z][A-Za-z0-9]{0,30}$/,
  fileNameSays: 'A file is called what its class is called, with a capital letter first, such as "Ores.java".',
  taken: ['Lesson', 'LessonRun', 'LessonAsks', 'Scanner', 'InputMismatchException', 'String', 'System', 'Math', 'Object', 'Integer', 'Double', 'Boolean', 'List', 'Map'],
  testForm: '"run" is an expression as Main could write it: `haulWorth(3)`, or `new Pickaxe(5).uses()`. A method it calls is static and not private. "gives" is its value as JSON: an array or a list is a list, an object is the text of its toString(). Each test starts the program anew, without running main first.',
  advice: [
    'Main.java holds `public class Main` with `public static void main(String[] args)`. Every other class has a file of its own, and there is no `package` line.',
    'Give each method 2 to 8 lines to write, and a clear name with a small letter first.',
    'Say each type in the task: "a whole number", "text". A `return 0;` in the start keeps it running until the learner writes.',
    'A program that asks uses `new Scanner(System.in)` and nothing else. No files, no network, no threads.',
  ],
  limits: { page: 6000, proof: 3000 },
  tongue: { print: 'System.out.println()', written: writtenJava, part: 'method' },
  example,
  sample: {
    title: 'Give a Number Back',
    teach: '**`return`** hands a value to the line that called.\n\n```\nstatic int doubled(int n) {\n    return n * 2;\n}\n```\n\n`doubled(4)` becomes `8`.',
    prompt: 'Finish `price`. A ticket costs 3. From 5 tickets on, take 2 off the total.',
    language: 'java',
    files: [{
      name: 'Main.java',
      code: 'public class Main {\n    static int price(int tickets) {\n        // Write here\n        return 0;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(price(2));\n    }\n}',
      solution: 'public class Main {\n    static int price(int tickets) {\n        int total = tickets * 3;\n        if (tickets >= 5) {\n            total = total - 2;\n        }\n        return total;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(price(2));\n    }\n}',
    }],
    tests: [{ run: 'price(2)', gives: 6 }, { run: 'price(5)', gives: 13, hint: '5 is enough. `>=` means "or more".' }, { run: 'price(8)', gives: 22, hidden: true }],
    why: '`return` hands the total back, so any line can use it.',
  },
  explain(stopped, at, files) {
    const words = explainJava(stopped, at)
    // A program of one file has only one line 3.
    return at === files[0] || !stopped.line ? words : `In \`${at.name}\`: ${words.startsWith('`') ? words : words[0]!.toLowerCase() + words.slice(1)}`
  },
  says: saysJava,
  about: aboutJava,
}
