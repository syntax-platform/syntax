// The one short table, and how far to trust it.
import type { Judged, Reader } from './judge.ts'
import { MARKS } from './judge.ts'
import type { Made } from './make.ts'

export interface Pair { made: string; id: string; ours: Judged[]; other: Judged[]; dollars: number; seconds: number; tokens?: { read: number; wrote: number } }
export const mean = (numbers: number[]) => numbers.reduce((sum, n) => sum + n, 0) / (numbers.length || 1)

/** How far a score moves when the same pair is read again the other way round: ours, theirs, and the gap between them. */
export function noise(pairs: Pair[]) {
  const moved = (of: (pair: Pair, reading: number) => number) => mean(pairs.map(pair => Math.abs(of(pair, 0) - of(pair, 1))))
  const gap = moved((pair, reading) => pair.ours[reading]!.score - pair.other[reading]!.score)
  return { score: moved((pair, reading) => pair.ours[reading]!.score), gap, /** Of the average gap: smaller, because it is an average of many readings. */ average: gap / Math.sqrt(2 * pairs.length) }
}

const k = (count: number | undefined) => (count === undefined ? 'not kept' : `${Math.round(count / 1000)}k`)
const spent = (one: Made | undefined) => (one?.tokens ? `${k(one.tokens.read)} / ${k(one.tokens.wrote)}` : 'not kept')
/** What went through the tools, which every saved run can tell. */
const sent = (one: Made | undefined) => (one ? `${k(one.calls.reduce((sum, call) => sum + JSON.stringify(call.input).length, 0))} / ${k(one.calls.reduce((sum, call) => sum + call.answer.length, 0))}` : 'not kept')

export function table(name: string, all: (Pair | { id: string; why: string })[], made: Map<string, Made>, how: { marker: Reader; maker: string }): string {
  const pairs = all.filter((one): one is Pair => 'ours' in one)
  const none = all.filter((one): one is { id: string; why: string } => 'why' in one)
  const n = (value: number) => value.toFixed(1)
  const row = (cells: (string | number)[]) => `| ${cells.join(' | ')} |`
  const makes = [...made.values()]
  const lines = [`# ${name}`, '', `Made by ${how.maker}. Marked blind by ${how.marker.model} ${how.marker.effort}, each pair read in both orders. Ours / the course beside it.`, '']
  if (pairs.length) {
    const zero = none.filter(one => one.why.startsWith('no course'))
    const ours = [...pairs.map(pair => mean(pair.ours.map(one => one.score))), ...zero.map(() => 0)]
    const other = pairs.map(pair => mean(pair.other.map(one => one.score)))
    const off = noise(pairs)
    lines.push(
      row(['', ...pairs.map(pair => pair.id), 'all']), row(['---', ...pairs.map(() => '---'), '---']),
      row(['**score of 100**', ...pairs.map((_, i) => `**${Math.round(ours[i]!)} / ${Math.round(other[i]!)}**`), `**${Math.round(mean(ours))} / ${Math.round(mean(other))}**`]),
      ...MARKS.map(mark => row([mark, ...pairs.map(pair => `${n(mean(pair.ours.map(one => one.marks[mark])))} / ${n(mean(pair.other.map(one => one.marks[mark])))}`), `${n(mean(pairs.flatMap(pair => pair.ours.map(one => one.marks[mark]))))} / ${n(mean(pairs.flatMap(pair => pair.other.map(one => one.marks[mark]))))}`])),
      row(['tokens ours read / wrote', ...pairs.map(pair => spent(made.get(pair.id))), '']),
      row(['tokens in the chat at the end', ...pairs.map(pair => k(made.get(pair.id)?.tokens?.chat)), '']),
      row(['characters ours sent / got back', ...pairs.map(pair => sent(made.get(pair.id))), '']),
      '', `Noise: read the other way round, the same course moves ${n(off.score)} marks of 100 and a gap moves ${n(off.gap)}. Believe a change in the average gap only when it is more than ${n(Math.max(2, 2 * off.average))}, and in one course only when it is more than ${n(Math.max(3, 2 * off.gap))}.`,
      '', 'Counted, not judged:', '', row(['', ...pairs.map(pair => pair.id)]), row(['---', ...pairs.map(() => '---')]),
      ...(Object.keys(pairs[0]!.ours[0]!.counts) as (keyof Judged['counts'])[]).map(count => row([count, ...pairs.map(pair => `${pair.ours[0]!.counts[count]} / ${pair.other[0]!.counts[count]}`)])),
      '', 'The worst of ours:', '', ...pairs.flatMap(pair => {
        const seen = new Set<string>()
        return pair.ours.flatMap(one => one.worst).filter(fault => !seen.has(fault.page) && seen.add(fault.page)).slice(0, 3).map(fault => `- ${pair.id} ${fault.page}: "${fault.quote.replace(/\s+/g, ' ')}" ${fault.why}`)
      }))
  }
  lines.push(...none.map(one => `- ${one.id}: ${one.why}`), '',
    `${makes.length ? `Making cost $${makes.reduce((sum, one) => sum + one.dollars, 0).toFixed(2)} and ${n(makes.reduce((sum, one) => sum + one.seconds, 0) / 60)} minutes, with ${makes.reduce((sum, one) => sum + one.refused, 0)} refused calls.` : 'What making them cost was not kept.'} Marking cost $${pairs.reduce((sum, pair) => sum + pair.dollars, 0).toFixed(2)}.`, '')
  return lines.join('\n')
}
