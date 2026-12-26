// A Java lesson as files for the compiler, and what came back as a run. The compiler and the running are the host's
// (engine.ts); the page and the proof both use this. Every test starts the program anew, and calls it from a class of
// ours that extends the learner's.
import type { CodeTest, RawRun, RawTest, Stopped } from '../../parts/code/run.js'

export interface JavaFile { name: string; code: string }
/** A mistake the compiler found. Line and column are counted from 1. */
export interface Said { file: string; line: number; column: number; message: string }
export interface Made { said: Said[]; program: Uint8Array<ArrayBuffer> | null }
/** What one start of the program wrote, marks and all, and why it ended, if not by itself. */
export interface Ran { text: string; more: boolean; threw: string | null; /** It goes on. */ going?: true }
export interface JavaHost {
  make(files: JavaFile[]): Promise<Made>
  /** Starts it once for each of these, in order, and tells what each writes as it comes. */
  run(program: Uint8Array<ArrayBuffer>, starts: string[][], hear: (start: number, ran: Ran) => void): Promise<void>
}
export interface JavaJob { source: string; files?: readonly JavaFile[]; tests: readonly CodeTest[] }
export interface JavaStep { line?: string; test?: RawTest }

export const MISTAKE = 'JavaMistake'
export const MAIN = 'Main.java'
export const RUN_CLASS = 'LessonRun'
const [MARK, THEN, AND, END] = ['\u0001', '\u0002', '\u0003', '\u0004']
const MAX_LINES = 200
const MAX_TEXT = 2000

/* What a program types into, for TeaVM has neither System.in nor what is thrown for a wrong answer. What is typed is seen, and marked, because the program did not print it. */
const SCANNER = String.raw`
class InputMismatchException extends java.util.NoSuchElementException { InputMismatchException(String said) { super(said); } }
class Scanner implements AutoCloseable {
  Scanner(Object from) {}
  private static String read(boolean line) {
    String typed = Lesson.typed;
    int at = Lesson.at;
    if (!line) while (at < typed.length() && typed.charAt(at) <= ' ') at++;
    if (at >= typed.length()) throw new LessonAsks();
    int from = at;
    while (at < typed.length() && (line ? typed.charAt(at) != '\n' : typed.charAt(at) > ' ')) at++;
    String got = typed.substring(from, at);
    Lesson.at = at < typed.length() && typed.charAt(at) == '\n' ? at + 1 : at;
    Lesson.tell("typed", got);
    return got;
  }
  private static String next(String kind) {
    String got = read(false);
    try {
      if (kind.equals("int")) Integer.parseInt(got); else if (kind.equals("long")) Long.parseLong(got); else Double.parseDouble(got);
    } catch (NumberFormatException wrong) { throw new InputMismatchException("For input string: \"" + got + "\""); }
    return got;
  }
  public String nextLine() { return read(true); }
  public String next() { return read(false); }
  public int nextInt() { return Integer.parseInt(next("int")); }
  public long nextLong() { return Long.parseLong(next("long")); }
  public double nextDouble() { return Double.parseDouble(next("double")); }
  public boolean nextBoolean() { return Boolean.parseBoolean(read(false)); }
  public boolean hasNext() { return Lesson.at < Lesson.typed.length(); }
  public boolean hasNextLine() { return hasNext(); }
  public void close() {}
}`
const LESSON = String.raw`
class LessonAsks extends RuntimeException {}
class Lesson {
  static String typed = "";
  static int at = 0;
  static void tell(String kind, String what) { System.out.print("\u0001" + kind + "\u0002" + what + "\u0004"); }
  static void got(Object value) {
    StringBuilder seen = new StringBuilder(), json = new StringBuilder();
    show(seen, value, false);
    show(json, value, true);
    String kind = value == null ? "null" : value instanceof String || value instanceof Character ? "string" : value instanceof Number ? "number" : "other";
    tell("got", kind + "\u0003" + seen + "\u0003" + json);
  }
  static void stopped(Throwable why, String files) {
    String at = "";
    for (StackTraceElement step : why.getStackTrace()) {
      if (step.getFileName() == null || !files.contains("/" + step.getFileName() + "/")) continue;
      at = step.getFileName() + ":" + step.getLineNumber();
      break;
    }
    String said = why.getMessage();
    tell("stopped", why.getClass().getName() + "\u0003" + (said == null ? "" : said) + "\u0003" + at);
  }
  private static void text(StringBuilder to, String text) {
    to.append('"');
    for (int i = 0; i < text.length(); i++) {
      char one = text.charAt(i);
      if (one == '"' || one == '\\') to.append('\\').append(one);
      else if (one == '\n') to.append("\\n");
      else if (one == '\t') to.append("\\t");
      else if (one >= ' ') to.append(one);
    }
    to.append('"');
  }
  private static void list(StringBuilder to, Iterable<?> all, boolean json) {
    String between = "";
    to.append('[');
    for (Object one : all) { to.append(between); show(to, one, json); between = ", "; }
    to.append(']');
  }
  private static java.util.List<Object> each(Object array) {
    java.util.List<Object> all = new java.util.ArrayList<>();
    if (array instanceof Object[] a) for (Object one : a) all.add(one);
    else if (array instanceof int[] a) for (int one : a) all.add(one);
    else if (array instanceof double[] a) for (double one : a) all.add(one);
    else if (array instanceof boolean[] a) for (boolean one : a) all.add(one);
    else if (array instanceof char[] a) for (char one : a) all.add(one);
    else if (array instanceof long[] a) for (long one : a) all.add(one);
    else return null;
    return all;
  }
  static void show(StringBuilder to, Object value, boolean json) {
    java.util.List<Object> array = value == null ? null : each(value);
    if (array != null) list(to, array, json);
    else if (value instanceof Iterable<?> all) list(to, all, json);
    else if (value instanceof java.util.Map<?, ?> map) {
      String between = "";
      to.append('{');
      for (java.util.Map.Entry<?, ?> one : map.entrySet()) {
        to.append(between);
        if (json) text(to, String.valueOf(one.getKey())); else show(to, one.getKey(), false);
        to.append(json ? ": " : "=");
        show(to, one.getValue(), json);
        between = ", ";
      }
      to.append('}');
    }
    else if (value instanceof Character one && !json) to.append('\'').append(one.charValue()).append('\'');
    else if (value instanceof Double one && (one.isNaN() || one.isInfinite()) && json) text(to, one.toString());
    else if (value == null || value instanceof Number || value instanceof Boolean) to.append(value);
    else text(to, String.valueOf(value));
  }
}`

/** Java with its texts and notes blanked out, every place in it as it was. */
export const bareJava = (code: string): string =>
  code.replace(/\/\*[^]*?(?:\*\/|$)|\/\/.*|"""[^]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, text => text.replace(/[^\n]/g, ' '))
const SCANNER_IMPORT = /^[ \t]*import\s+java\s*\.\s*util\s*\.\s*Scanner\s*;/m
const OUR_IMPORTS = /^[ \t]*import\s+java\s*\.\s*util\s*\.\s*(?:Scanner|InputMismatchException)\s*;/gm
const ownLine = (text: string) => text.replace(/[^\n]/g, ' ')

/** A test calls something for its value, or only for what it does. Which of the two is known once javac has read it. */
type Call = 'value' | 'does' | 'none'

function runClass(tests: readonly CodeTest[], calls: readonly Call[], main: string, files: string, hasMain: boolean): string {
  const brought = [...bareJava(main).replace(OUR_IMPORTS, '').matchAll(/^[ \t]*import\s[^;]*;/gm)].map(([line]) => line!.trim())
  return [
    `import java.util.*; ${brought.join(' ')}`,
    `class ${RUN_CLASS} extends Main {`,
    // One line each, so that the line of a mistake says which test it is in.
    ...tests.map((test, n) => `static void t${n}() throws Throwable { ${
      calls[n] === 'none' ? '' : calls[n] === 'value' ? `Lesson.got(${test.run!.replace(/\n/g, ' ')});` : `${test.run!.replace(/\n/g, ' ')}; Lesson.tell("void", "");`} }`),
    `static void program() throws Throwable { ${hasMain ? 'Main.main(new String[0]);' : ''} }`,
    `public static void main(String[] a) {
  Lesson.typed = a[1];
  try {
    switch (a[0]) {
      case "program": program(); break;
      ${tests.map((_, n) => `case "${n}": t${n}(); break;`).join('\n      ')}
    }
    Lesson.tell("done", "");
  } catch (Throwable why) { Lesson.stopped(why, ${JSON.stringify(files)}); }
}
}`,
  ].join('\n')
}
const FIRST_TEST_LINE = 3

/** The files the compiler is given. `reads`: the program asks with a Scanner. */
const wholeOf = (files: readonly JavaFile[], reads: boolean, ...run: Parameters<typeof runClass>): JavaFile[] =>
  [...files, { name: `${RUN_CLASS}.java`, code: runClass(...run) + LESSON + (reads ? SCANNER : '') }]
const HELLO = 'public class Main { public static void main(String[] args) { System.out.println("Hi"); } }'
/** The first program takes a compiler the longest. Made before anybody asks, this one has all that every lesson needs. */
export const FIRST_JAVA: JavaFile[] = wholeOf([{ name: MAIN, code: HELLO }], false, [], [], HELLO, `/${MAIN}/`, true)

interface Read { all: string; printed: string; more: boolean; got: { type: string; seen: string; json: string } | null; gave: boolean; stopped: Stopped | null; asked: number }
/** What one start came to. `all` is what is seen, with what was typed in it. */
function read({ text, more, threw }: Ran): Read {
  const out: Read = { all: '', printed: '', more, got: null, gave: false, stopped: null, asked: 0 }
  let ended = false
  text.split(MARK).forEach((part, n) => {
    let rest = part
    if (n) {
      const [kind, what = ''] = [part.slice(0, part.indexOf(THEN)), part.slice(part.indexOf(THEN) + 1, part.indexOf(END))]
      rest = part.slice(part.indexOf(END) + 1)
      if (kind === 'typed') {
        out.asked++
        out.all += `${what}\n`
        // What stands before it on that line is the question.
        out.printed = out.printed.slice(0, out.printed.lastIndexOf('\n') + 1)
      } else if (kind === 'got') {
        const [type, seen, json] = what.split(AND)
        out.got = { type: type!, seen: seen!, json: json! }
      } else if (kind === 'void') out.gave = true
      else if (kind === 'done') ended = true
      else if (kind === 'stopped') {
        const [name, message, at] = what.split(AND)
        const [file, line] = at!.split(':')
        out.stopped = { name: name === 'LessonAsks' ? 'EOFError' : name === 'InputMismatchException' ? 'java.util.InputMismatchException' : name!, message: message!, line: line ? Number(line) : null, ...(file && file !== MAIN ? { file: file.replace(/\.java$/, '') } : {}) }
        ended = true
      }
    }
    out.all += rest
    out.printed += rest
  })
  if (more) out.stopped = { name: 'PrintLimit', message: 'The program printed too much.', line: null }
  else if (threw === 'exit') out.stopped = { name: 'Exit', message: '', line: null }
  else if (threw) out.stopped = { name: /call stack|recursion/i.test(threw) ? 'java.lang.StackOverflowError' : /memory/i.test(threw) ? 'java.lang.OutOfMemoryError' : /cannot reach/.test(threw) ? 'NotHere' : 'Error', message: '', line: null }
  else if (!ended) out.stopped = { name: 'Exit', message: '', line: null }
  return out
}

function same(got: unknown, wanted: unknown): boolean {
  if (typeof got === 'number' && typeof wanted === 'number') return got === wanted || Math.abs(got - wanted) <= 1e-9 * Math.max(1, Math.abs(got), Math.abs(wanted))
  if (Array.isArray(got) && Array.isArray(wanted)) return got.length === wanted.length && got.every((one, n) => same(one, wanted[n]))
  if (got && wanted && typeof got === 'object' && typeof wanted === 'object' && !Array.isArray(got) && !Array.isArray(wanted)) {
    const keys = Object.keys(wanted)
    return Object.keys(got).length === keys.length && keys.every(key => Object.hasOwn(got, key) && same((got as Record<string, unknown>)[key], (wanted as Record<string, unknown>)[key]))
  }
  return got === wanted
}
/** A value from a test, as Java would show it. */
export function writtenJava(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(writtenJava).join(', ')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([key, one]) => `${JSON.stringify(key)}=${writtenJava(one)}`).join(', ')}}`
  return JSON.stringify(value) ?? 'null'
}
const tidy = (text: string) => text.split('\n').map(line => line.trimEnd()).join('\n').replace(/\n+$/, '')
const linesOf = (text: string) => (text === '' ? [] : text.replace(/\n$/, '').split('\n').slice(0, MAX_LINES).map(line => line.slice(0, MAX_TEXT)))

const mistake = ({ file, line, column, message }: Said, lines: number): Stopped => ({
  name: MISTAKE, message, line: Math.min(line, lines), at: Math.max(0, column - 1),
  ...(message.startsWith('reached end of file') ? { atEnd: true } : {}),
  ...(file === MAIN ? {} : { file: file.replace(/\.java$/, '') }),
})

/** Runs a program and all its tests. A mistake javac finds stops everything, as in Java. */
export async function runJava(job: JavaJob, host: JavaHost, onStep: (step: JavaStep) => void = () => undefined): Promise<RawRun> {
  const own: JavaFile[] = [{ name: MAIN, code: job.source }, ...(job.files ?? []).map(({ name, code }) => ({ name: `${name}.java`, code }))]
  const nothing = { printed: [], more: false, tests: [] }
  const reads = own.some(({ code }) => /\bScanner\b/.test(bareJava(code))) && !own.some(({ code }) => /\bclass\s+Scanner\b/.test(bareJava(code)))
  // Ours stands in for java.util's, and only for a file that brought it in.
  const unbrought = own.map(({ name, code }) => ({ name, bare: bareJava(code) })).find(({ bare }) => reads && /\bScanner\b/.test(bare) && !SCANNER_IMPORT.test(bare) && !/^[ \t]*import\s+java\.util\.\*\s*;/m.test(bare))
  if (unbrought) {
    const before = unbrought.bare.slice(0, unbrought.bare.search(/\bScanner\b/)).split('\n')
    return { ...nothing, stopped: mistake({ file: unbrought.name, line: before.length, column: before.at(-1)!.length + 1, message: `cannot find symbol\n  symbol:   class Scanner\n  location: class ${unbrought.name.replace(/\.java$/, '')}` }, Infinity) }
  }
  const files = own.map(({ name, code }) => ({ name, code: reads ? code.replace(OUR_IMPORTS, ownLine) : code }))
  const { tests } = job
  const calls: Call[] = tests.map(test => (!test.run ? 'none' : test.gives !== undefined ? 'value' : 'does'))
  const wrong = new Map<number, Stopped>()
  const hasMain = /\bvoid\s+main\s*\(/.test(bareJava(job.source))
  const noMain = { ...nothing, stopped: { name: 'NoMain', message: '', line: null } }
  if (!hasMain && (!tests.length || tests.some(test => !test.run))) return noMain
  const make = () => host.make(wholeOf(files, reads, tests, calls, job.source, `/${own.map(file => file.name).join('/')}/`, hasMain))

  let made = await make()
  // Each round settles one call at least: given its value, or only made, or told why it cannot be.
  for (let round = 0; !made.program && round < 2 * tests.length + 1; round++) {
    const theirs = made.said.find(({ file }) => own.some(one => one.name === file))
    if (theirs) return { ...nothing, stopped: mistake(theirs, own.find(file => file.name === theirs.file)!.code.trimEnd().split('\n').length) }
    let settled = false
    const heard = new Set<number>()
    for (const { file, line, message } of made.said) {
      const n = line - FIRST_TEST_LINE
      if (file !== `${RUN_CLASS}.java` || heard.has(n) || n < 0 || n >= tests.length || calls[n] === 'none') continue
      heard.add(n)
      settled = true
      if (calls[n] === 'value' && /^incompatible types: void|'void' type not allowed/.test(message)) calls[n] = 'does'
      else if (calls[n] === 'does' && message === 'not a statement') calls[n] = 'value'
      else {
        calls[n] = 'none'
        wrong.set(n, { name: 'JavaCall', message, line: null })
      }
    }
    if (!settled) {
      // The line that calls main stands after the tests.
      if (made.said.some(({ file, line }) => file === `${RUN_CLASS}.java` && line === FIRST_TEST_LINE + tests.length)) return noMain
      throw new Error(`Java's helper does not compile: ${made.said[0]?.message}`)
    }
    made = await make()
  }
  if (!made.program) return { ...nothing, stopped: { name: 'JavaCall', message: '', line: null } }

  const first = tests[0]
  const typed = (types?: readonly string[]) => (types?.length ? `${types.join('\n')}\n` : '')
  const starts = [
    ...(hasMain ? [{ test: -1, args: ['program', typed(first?.types)] }] : []),
    ...tests.flatMap((test, n) => (n === 0 && !test.run || wrong.has(n) ? [] : [{ test: n, args: [test.run ? String(n) : 'program', typed(test.types)] }])),
  ]
  const out: RawRun = { printed: [], more: false, stopped: null, tests: [] }
  const judge = (n: number, ran: Read | null) => {
    const test = tests[n]!
    const result: RawTest = { ok: true, got: null, type: null, wanted: null, printed: null, stopped: wrong.get(n) ?? ran?.stopped ?? null }
    if (test.gives !== undefined) result.wanted = writtenJava(test.gives)
    if (result.stopped) result.ok = false
    else if (test.run && ran) {
      result.got = (ran.got?.seen ?? 'nothing').slice(0, 400)
      result.type = ran.got?.type ?? 'undefined'
      if (test.gives !== undefined && !(ran.got && same(JSON.parse(ran.got.json), test.gives))) result.ok = false
    }
    if (test.prints !== undefined) {
      result.printed = tidy(ran?.printed ?? '').slice(0, 1000)
      if (result.printed !== tidy(test.prints)) result.ok = false
    }
    out.tests.push(result)
    onStep({ test: result })
  }
  const heard = new Map<number, Read>()
  /** Judges every test whose turn it is, in order. */
  const go = () => {
    for (let n = out.tests.length; n < tests.length; n++) {
      const from = n === 0 && !tests[0]!.run ? -1 : n
      if (!wrong.has(n) && !heard.has(from)) return
      judge(n, heard.get(from) ?? null)
    }
  }
  let halted = false
  let sent = 0
  await host.run(made.program, starts.map(start => start.args), (at, ran) => {
    const { test } = starts[at]!
    const result = read(ran)
    if (ran.going && test >= 0) return
    if (test < 0) {
      const lines = linesOf(result.all)
      for (; sent < lines.length; sent++) onStep({ line: lines[sent]! })
      if (ran.going) return
      out.printed = lines
      out.more = result.more || result.all.split('\n').length > MAX_LINES + 1
      out.stopped = result.stopped
      halted = result.stopped?.name === 'PrintLimit'
    }
    heard.set(test, result)
    if (!halted) go()
  })
  if (halted) return { ...out, tests: [] }
  go()
  return out
}

