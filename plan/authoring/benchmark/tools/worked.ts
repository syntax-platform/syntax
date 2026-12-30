import { readFileSync, writeFileSync } from 'node:fs'
import { inOrder, shortHash } from '../../../../packages/course/src/parts/core/signature.ts'
const [file, on] = process.argv.slice(2)
const course = JSON.parse(readFileSync(file, 'utf8'))
for (const lesson of course.lessons) for (const page of lesson.pages) {
  if (page.kind !== 'workspace') continue
  const { language, files, tests, teach } = page.input
  page.input.worked = { on, ran: shortHash(inOrder([language, files, tests, teach])) }
}
writeFileSync(file, JSON.stringify(course, null, 2) + '\n')
