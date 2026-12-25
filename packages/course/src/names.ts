// What code can see in the name of a course. Whether it is a good one, only a reader can say.

const EMPTY = /\b(?:introduction|intro|overview|basics|fundamentals|essentials|beginners?|guide|crash course|101|masterclass|getting started|master(?:ing)?|unlock(?:ed|ing)?|demystif(?:ied|ying)|journey|deep dive|made (?:easy|simple)|makes? sense|ultimate)\b|^\S+(?: \S+)? from (?:zero|scratch|the (?:start|beginning|ground up))\b/i
/** What fits on a phone beside a picture. */
const LETTERS = 32

/** What is wrong with it, in one sentence, or nothing. */
export function courseNameProblem(name: string, topic = ''): string | undefined {
  const empty = EMPTY.exec(name)
  if (empty) return `"${name}" could be the name of any course: "${empty[0]}" says nothing about this one.`
  if (name.toLowerCase() === topic.toLowerCase()) return `"${name}" is only the subject.`
  if (/[:;]| [-–\u2014] /.test(name)) return `"${name}" is two names in one.`
  if ([...name].length > LETTERS) return `"${name}" is ${[...name].length} characters, and a phone shows about 30.`
}
