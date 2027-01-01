// What code can see in the name of a course. Whether it is a good one, only a reader can say.

const EMPTY = /\b(?:introduction|intro|overview|basics|fundamentals|essentials|beginners?|guide|crash course|101|masterclass|getting started|master(?:ing)?|unlock(?:ed|ing)?|demystif(?:ied|ying)|journey|deep dive|made (?:easy|simple)|makes? sense|ultimate)\b|^\S+(?: \S+)? from (?:zero|scratch|the (?:start|beginning|ground up))\b/i
/** AIs are told 32, which fits on a phone beside a picture. A few more are let through, so that no whole plan is sent again for one letter. */
const LETTERS = 36

/** They say nothing about which subject it is. */
const ANY_SUBJECT = new Set('a an the of and or for to in on at by with from my your our how what why i me is are be do does it its work works use using make making learn learning understand understanding basic basics beginner beginners new course class lesson unit chapter grade level year exam test assignment homework school study introduction intro first simple easy general history science maths math language'.split(' '))
const wordsOf = (text: string) => text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? []
/** "Percentages" and "percent" are one word here. */
const sameWord = (a: string, b: string) => { const least = Math.min(a.length, b.length, 4); return least > 2 ? a.slice(0, least) === b.slice(0, least) : a === b }

/** "WWI" and "regex": a word made of the beginnings of others, in their order. */
const madeOf = (word: string, [first, ...rest]: string[]): boolean =>
  !word || (!!first && [...first].some((_, at) => word.startsWith(first.slice(0, at + 1)) && madeOf(word.slice(at + 1), rest)))

/** The words that tell this subject from the others: "percentages", "Partition" and "India". */
export const subjectWords = (topic: string) => (topic.match(/[\p{L}\p{N}+#]+/gu) ?? []).filter(word => { const [plain = ''] = wordsOf(word); return plain && !ANY_SUBJECT.has(plain) && !/^\d+$/.test(plain) })

/** Whether it has a word of its topic, or a short form of it. A topic in letters this cannot read is let be. */
function saysSubject(name: string, topic: string): boolean {
  const said = wordsOf(name), all = wordsOf(topic), own = all.filter(word => !ANY_SUBJECT.has(word) && !/^\d+$/.test(word))
  if (!own.length || /[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(name + topic)) return true
  return said.some(word => own.some(one => sameWord(word, one)) || (word.length > 1 && !ANY_SUBJECT.has(word) && (madeOf(word, all) || madeOf(word, own))))
}

/** What is wrong with it, in one sentence, or nothing. */
export function courseNameProblem(name: string, topic = ''): string | undefined {
  const empty = EMPTY.exec(name)
  if (empty) return `"${name}" could be the name of any course: "${empty[0]}" says nothing about this one.`
  if (name.toLowerCase() === topic.toLowerCase()) return `"${name}" is only the subject.`
  if (!saysSubject(name, topic)) return `Nobody can tell from "${name}" that it teaches "${topic}". Put ${subjectWords(topic).map(word => `"${word}"`).join(' or ')} in it. If the name is in another language, send the topic in that language too.`
  if (/[:;]| [-–\u2014] /.test(name)) return `"${name}" is two names in one.`
  if ([...name].length > LETTERS) return `"${name}" is ${[...name].length} characters, and a phone shows about 32.`
}
