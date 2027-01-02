// Plays a Gemini run's lessons through write_lesson again, as the AI sent them, and counts the calls.
// node test/replay-run.ts <tries.json>. The tries are rebuilt from a run's trail. Not a test: nothing here is asserted.
import { readFileSync } from 'node:fs'
import { coursePlans } from '../src/db/schema.ts'
import { setup } from './helpers.ts'

const { plan, lessons } = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as { plan: any; lessons: Record<string, { end: string; sent: unknown[]; partial: boolean }[]> }
const t = await setup()
const { tokens } = await t.connect('u1', 'Gemini')
const as = tokens.access_token as string
const courseId = '00000000-0000-4000-8000-000000000001'
const { drafts: _, ...clean } = plan
const now = new Date()
await t.db.insert(coursePlans).values({ courseId, ownerId: 'u1', plan: clean, asked: null, createdAt: now, updatedAt: now })
const path = `/api/plans/${courseId}/lessons`
let calls = 0
for (const lesson of plan.lessons as { id: string }[]) {
  const tries = (lessons[lesson.id] ?? []).filter(one => !(one as { looked?: boolean }).looked)
  let saved = false, used = 0, looks = 0
  const said: string[] = []
  for (let i = 0; i < tries.length && !saved && used < 20; i++) {
    let res = await t.call('POST', path, as, { lessonId: lesson.id, pages: tries[i]!.sent })
    used++
    // The second look: every explanation kept as it is, as often as it is asked.
    const added = (body: any) => [...`${body.text ?? ''}\n${body.next ?? ''}`.matchAll(/Page \d+: Syntax (?:added|took out|put)[^\n]*?(?=\.(?:\s|$))/g)].map(([one]) => `note: ${one}`)
    said.push(...added(res.body))
    while (res.status !== 200 && /Your Explanations|Some fixes are not done/.test(`${res.body.next ?? ''}${res.body.error ?? ''}`) && looks < 3) {
      res = await t.call('POST', path, as, { lessonId: lesson.id, explained: [] })
      used++, looks++
    }
    saved = res.status === 200
    said.push(saved ? 'saved' : `refused[${[...new Set((res.body.problems ?? []).map((p: any) => p.code))].join(',')}]${res.body.problems?.length ? '' : ` ${String(res.body.error).slice(0, 120)}`}`)
    if (saved) said.push(...added(res.body))
  }
  calls += used
  console.log(`${lesson.id}: ${used} write_lesson calls (${looks} second looks), ${saved ? 'saved' : 'NOT SAVED'}\n   ${said.join('\n   ')}`)
}
console.log(`all write_lesson calls: ${calls}`)
await t.close()
