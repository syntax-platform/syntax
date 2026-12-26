// What javac and a Java program say when something is wrong, in words a beginner can use.
import { stoppedInWords, type Stopped } from '../../parts/code/run.js'
import type { FileNow } from '../rules.js'
import { MISTAKE } from './program.js'

const tick = (text: string) => (text.includes('`') ? text : `\`${text}\``)
/** `java.lang.String` as a learner writes it. */
const short = (type: string) => type.replace(/\b(?:[a-z][\w$]*\.)+(?=[A-Z])/g, '')
const simple = (name: string) => name.slice(name.lastIndexOf('.') + 1)
const NO_WAY = 'A program here has no files and no network.'
const NOT_HERE = `The program uses a part of Java that is not here. ${NO_WAY}`

/** What each kind of value is called. */
const KIND: Record<string, string> = { String: 'text', int: 'a whole number', long: 'a whole number', double: 'a number with a decimal point', float: 'a number with a decimal point', boolean: '`true` or `false`', char: 'one letter' }
const kind = (type: string) => KIND[type] ?? tick(type)
const Line = (where: string) => (where ? where.replace(' on line', 'Line') : 'A line')
const count = (types: string) => (/^no arguments$/.test(types) ? 0 : types.split(',').length)
const values = (n: number) => (n === 0 ? 'nothing' : n === 1 ? '1 value' : `${n} values`)

function symbol(message: string, where: string): string {
  const [, what, name] = /symbol:\s+(variable|method|class)\s+([\w$]+)/.exec(message) ?? []
  const type = short(/location:[^\n]*of type ([\w$.<>]+)/.exec(message)?.[1] ?? '')
  if (!name) return `Java does not know a name${where}. Check its spelling.`
  if (what === 'class') {
    if (/^(?:ArrayList|List|HashMap|Map|HashSet|Set|Random|Scanner|Arrays|Collections)$/.test(name)) return `${tick(name)}${where} has to be brought in first. Write \`import java.util.${name};\` at the top.`
    if (/^(?:string|integer|boolean|double)$/i.test(name) && /^[a-z]/.test(name)) return `There is no ${tick(name)}${where}. A capital letter counts: ${tick(name[0]!.toUpperCase() + name.slice(1))}.`
    return `There is no class ${tick(name)}${where}. Check its spelling. Capital letters count.`
  }
  if (what === 'method') return type ? `${tick(type)} has no method ${tick(`${name}()`)}${where}. Check its spelling.` : `There is no method ${tick(`${name}()`)} that takes these values${where}. Check its spelling and what it is given.`
  return type ? `${tick(type)} has no ${tick(name)}${where}. Check its spelling.` : `Java does not know \`${name}\`${where}. If it is text, put double quotes round it. If it is a name, check its spelling and make it first, such as \`int ${name} = 0;\`.`
}

function types(message: string, where: string): string {
  const lossy = /possible lossy conversion from ([\w.]+) to ([\w.]+)/.exec(message)
  if (lossy) return lossy[2] === 'int' || lossy[2] === 'long'
    ? `A ${tick(lossy[1]!)}${where} does not fit in ${lossy[2] === 'int' ? 'an' : 'a'} ${tick(lossy[2])}, which holds whole numbers only. Make the name a ${tick(lossy[1]!)}, or write \`(${lossy[2]})\` before the value to drop what comes after the point.`
    : `A ${tick(lossy[1]!)}${where} does not fit in a ${tick(lossy[2]!)}.`
  const other = /incompatible types: (.+?) cannot be converted to (.+)$/m.exec(message)
  if (other) {
    const [from, to] = [short(other[1]!), short(other[2]!)]
    if (from === 'void') return `What is called${where} gives nothing back: its method is \`void\`. Let it \`return\` ${to === 'Object' ? 'a value' : kind(to)}, or call it on a line of its own.`
    if (from === '<null>') return `\`null\`${where} cannot be ${kind(to)}.`
    if (to === 'boolean' && from === 'int') return `Java needs \`true\` or \`false\`${where}, and it is given a number. Two values are compared with \`==\`.`
    return `Java needs ${kind(to)}${where}, and it is given ${kind(from)}.${from === 'String' && to === 'int' ? ' `Integer.parseInt()` turns text into a number.' : to === 'String' ? ' Put double quotes round text, or add `""` to a value.' : ''}`
  }
  if (/unexpected return value/.test(message)) return `A value is given back${where}, and this method is \`void\`: it gives nothing back. Write the type of the value in place of \`void\`.`
  if (/missing return value/.test(message)) return `\`return\`${where} needs a value after it.`
  return `A value${where} is of the wrong type. Java says: ${short(message)}`
}

/** A mistake the compiler found, before anything ran. */
function mistake({ message, atEnd }: Stopped, line: string, where: string): string {
  const first = message.split('\n')[0]!
  const missing = /^(?:'?([^' ]+)'?(?:, '?([^' ]+)'?)*(?:,? or '?([^' ]+)'?)?) expected$/.exec(first)
  if (atEnd || /^reached end of file/.test(first)) return 'The code ends before it is finished. A `{` is still open: each one needs a `}` further down.'
  if (first === "';' expected") return `A \`;\` is missing${where}. In Java it ends every step.`
  if (first === '<identifier> expected') return /^\s*[\w.]+\s*\(/.test(line) || /^\s*System\b/.test(line) ? `The step${where} stands outside a method. Move it between the \`{\` and the \`}\` of \`main\`.` : `A name is missing${where}.`
  if (/^class, interface, .*expected$/.test(first)) return `The class has ended before${where || ' this'}. There is one \`}\` too many above it.`
  if (missing) return `${tick(missing[1]!)} is missing${where}.`
  if (first === 'not a statement') return `${Line(where)} does nothing by itself. Give the value a name, print it, or call a method with \`()\`.`
  if (/^unclosed string literal/.test(first)) return `The text${where} is opened with a double quote and never closed.`
  if (/^(?:unclosed|empty) character literal/.test(first)) return `Single quotes${where} hold exactly one letter. Text goes in double quotes.`
  if (/^illegal start of (?:expression|type)/.test(first)) return `The code stops making sense${where}. Look there, and on the line before, for a bracket that is missing or one too many.`
  if (/^'else' without 'if'/.test(first)) return `The \`else\`${where} has no \`if\` right before it. Look at the brackets above, and for a \`;\` after the \`if\`.`
  if (first === 'unexpected type') return /\b(?:if|while)\s*\([^=]*[^=!<>]=[^=]/.test(line) ? `One \`=\`${where} gives a value to a name. Two of them, \`==\`, ask whether two values are the same.` : `Something${where} is given a value and cannot hold one. A name belongs on the left of \`=\`.`
  if (/^cannot find symbol/.test(first)) return symbol(message, where)
  if (/on current target$|^cannot access .*/.test(first)) return `${Line(where)} uses a part of Java that is not here. ${NO_WAY}`
  if (/^missing return statement/.test(first)) return `This method promises to give a value back, and it can reach its end${where} without a \`return\`.`
  if (/^incompatible types/.test(first)) return types(message, where)
  const twice = /^variable ([\w$]+) is already defined/.exec(first)
  if (twice) return `${tick(twice[1]!)} is made twice. Leave out the type${where} to give it a new value.`
  const unset = /^variable ([\w$]+) might not have been initialized/.exec(first)
  if (unset) return `${tick(unset[1]!)} is used${where}, and it may not have a value yet. Give it one when you make it.`
  const fixed = /^cannot assign a value to (?:static )?final variable ([\w$]+)/.exec(first)
  if (fixed) return `${tick(fixed[1]!)} is \`final\`, so it keeps its first value and cannot be changed${where}.`
  const outside = /^non-static (?:method|variable) ([\w$]+)[^ ]* cannot be referenced from a static context/.exec(first)
  if (outside) return `${tick(outside[1]!)}${where} belongs to an object, and there is none here. Make one with \`new\`, or write \`static\` where ${tick(outside[1]!)} is made.`
  const call = /^(method|constructor) ([\w$]+) in .* cannot be applied to given types;/.exec(first)
  if (call) {
    const [wanted, found] = [short(/required:\s*(.+)/.exec(message)?.[1] ?? ''), short(/found:\s*(.+)/.exec(message)?.[1] ?? '')]
    const name = call[1] === 'constructor' ? `new ${call[2]}()` : `${call[2]}()`
    return count(wanted) !== count(found) ? `${tick(name)} takes ${values(count(wanted))} in its brackets${count(wanted) ? ` (${tick(wanted)})` : ''}, and${where} it is given ${values(count(found))}.` : `${tick(name)} takes ${tick(wanted)}, and${where} it is given ${tick(found)}.`
  }
  const signs = /^bad operand types for binary operator '(.+)'/.exec(first)
  if (signs) {
    const [one, two] = ['first', 'second'].map(at => short(new RegExp(`${at} type:\\s*(.+)`).exec(message)?.[1] ?? ''))
    return `${tick(signs[1]!)}${where} does not work with ${kind(one!)} and ${kind(two!)}.${one === 'String' && two === 'String' ? ' Text is compared with `.equals()`.' : ''}`
  }
  if (/^unreachable statement/.test(first)) return `${Line(where)} can never run. Look for a \`return\`, a \`break\` or an endless loop right above it.`
  const own = /^class ([\w$]+) is public, should be declared in a file named/.exec(first)
  if (own) return `The class in this file has to be called what the file is called. It is ${tick(own[1]!)} now. Give it back its own name.`
  if (/^invalid method declaration; return type required/.test(first)) return `The method${where} does not say what it gives back. Write \`void\`, \`int\` or another type before its name.`
  const hidden = /^([\w$]+)(?:\(.*\))? has private access in ([\w$]+)/.exec(first)
  if (hidden) return `${tick(hidden[1]!)} is \`private\`: only ${tick(hidden[2]!)} itself can use it. Call a method of ${tick(hidden[2]!)} that gives it to you.`
  const away = /^package ([\w.]+) does not exist/.exec(first)
  if (away) return `There is no ${tick(away[1]!)} here${where}. Take the line out, and use what \`java.util\` and \`java.time\` have.`
  const undone = /^([\w$.]+) is not abstract and does not override abstract method ([\w$]+)/.exec(first)
  if (undone) return `${tick(short(undone[1]!))} promises a method ${tick(`${undone[2]}()`)} and does not have it yet. Write it.`
  const thrown = /^unreported exception ([\w$.]+)/.exec(first)
  if (thrown) return `What is called${where} can fail with ${tick(short(thrown[1]!))}. Put it in \`try { } catch\`, or add \`throws ${simple(thrown[1]!)}\` to the method.`
  if (/cannot be dereferenced/.test(first)) return `A plain value${where} has no methods, so nothing can stand after its dot.`
  if (/^array required/.test(first)) return `Square brackets${where} are for arrays. A list gives a thing with \`.get()\`.`
  return `Java does not understand${where || ' this'}. It says: ${short(first)}`
}

export function explainJava(stopped: Stopped, at: FileNow): string {
  const { name, message, line } = stopped
  const where = line ? ` on line ${line}` : ''
  if (name === MISTAKE) return mistake(stopped, at.code.split('\n')[(line ?? 1) - 1] ?? '', where)
  if (name === 'NotHere') return NOT_HERE
  if (name === 'NoMain') return 'A Java program starts in `main`, and there is none. Write `public static void main(String[] args) { }` in `Main`.'
  if (name === 'JavaCall') {
    const [, what, called] = /symbol:\s+(method|variable|class)\s+([\w$]+)/.exec(message) ?? []
    if (called) return what === 'method' ? `The tests call ${tick(`${called}()`)}, and \`Main\` has no such method that takes these values. It has to be \`static\` and not \`private\`.` : `The tests ask for ${tick(called)}, and it is not there. Check its spelling.`
    return `The tests cannot use this code as it is. Java says: ${short(message.split('\n')[0] || 'nothing')}`
  }
  if (name === 'EOFError') return `The program asks for something${where}, and nobody is left to answer. Ask only as often as the task says.`
  if (name === 'Exit') return 'The program ended itself with `System.exit()`. Take that out, so that it can go on.'
  switch (simple(name)) {
    case 'ArithmeticException': return `Something is divided by 0${where}, and that has no answer in whole numbers.`
    case 'ArrayIndexOutOfBoundsException': case 'IndexOutOfBoundsException': return `There is nothing at that place${where}. Counting starts at 0, so the last of three is number 2.`
    case 'StringIndexOutOfBoundsException': return `The text has no letter at that place${where}. Counting starts at 0.`
    case 'NullPointerException': return `Something${where} is \`null\`, so nothing can be asked of it. Give it a value first.`
    case 'NumberFormatException': return `The text${where} is not a number, so it cannot become one.`
    case 'InputMismatchException': return `The program waits for a number${where}, and something else was typed.`
    case 'ClassCastException': return `A value${where} is treated as a type that it is not.`
    case 'StackOverflowError': return `A method keeps calling itself${where} and never stops. Give it a case where it returns.`
    case 'OutOfMemoryError': return `The program kept more and more until there was no room${where}. Look for a list or text that never stops growing.`
    case 'NegativeArraySizeException': return `An array is made with fewer than 0 places${where}.`
    case 'NoSuchElementException': return `There is nothing left to take${where}.`
    case 'UnsupportedOperationException': return `This list${where} cannot be changed. \`new ArrayList<>()\` makes one that can.`
    case 'ConcurrentModificationException': return `A list is changed${where} while a loop goes through it. Change it after the loop.`
    case 'TimeLimit': case 'PrintLimit': case 'Halted': case 'NoRunner': return stoppedInWords(stopped, at.code)
  }
  return `The program stopped${where} with ${tick(simple(name))}${message ? `: ${message}` : '.'}`
}

/** As javac or Java itself writes it. */
export function saysJava({ name, message, line }: Stopped, file: string): string {
  if (name === MISTAKE) return `${file}:${line}: error: ${message}`
  if (name === 'JavaCall') return message
  if (!name.includes('.')) return ''
  return `Exception in thread "main" ${name}${message ? `: ${message}` : ''}${line ? `\n    at ${file}:${line}` : ''}`
}

const RUNTIME: Record<string, RegExp> = {
  ArithmeticException: /[/%]=?\s*(?:\w[\w.]*(?:\[[^\]]*\]|\([^)]*\))*|\([^)]*\))/,
  ArrayIndexOutOfBoundsException: /\w[\w.]*\[[^\]]*\]/,
  IndexOutOfBoundsException: /\.\s*(?:get|remove|set)\s*\([^)]*\)/,
  StringIndexOutOfBoundsException: /\.\s*(?:charAt|substring)\s*\([^)]*\)/,
  NumberFormatException: /\b(?:Integer|Double|Long)\.(?:parse\w+|valueOf)\s*\([^)]*\)/,
  EOFError: /\w+\.next\w*\s*\(\s*\)/,
  InputMismatchException: /\w+\.next\w*\s*\(\s*\)/,
}
/** Exactly what a mistake is about: javac says where it begins. */
export function aboutJava({ name, message, at }: Stopped, line: string): [number, number] | null {
  if (name !== MISTAKE || at === undefined) {
    const found = RUNTIME[simple(name)]?.exec(line)
    return found ? [found.index, found.index + found[0].trimEnd().length] : null
  }
  const called = /symbol:\s+(?:variable|method|class)\s+([\w$]+)/.exec(message)?.[1]
  const named = called ? line.indexOf(called, Math.max(0, at - 1)) : -1
  if (named >= 0) return [named, named + called!.length]
  if (/expected$/.test(message.split('\n')[0]!)) {
    // What is missing belongs right after the last thing that is there.
    const last = /(?:[\w$]+|"[^"]*"|\S)$/.exec(line.slice(0, at + 1).trimEnd())
    return last ? [last.index, last.index + last[0].length] : null
  }
  // javac points at the bracket or the dot of a call.
  const call = /^\.\s*([\w$]+)/.exec(line.slice(at))
  if (call) return [at + call[0].length - call[1]!.length, at + call[0].length]
  if (line[at] === '(') return [/[\w$]*$/.exec(line.slice(0, at))!.index, at + 1 + (/^[^)]*\)?/.exec(line.slice(at + 1))![0].length)]
  const word = /^(?:"(?:\\.|[^"\\])*"?|[\w$]+|[^\w\s$]+)/.exec(line.slice(at))
  return word ? [at, at + word[0].length] : null
}
