// Stands in for the sealed process (packages/course/src/work/sealed.ts), with a Java compiler that breaks as a real one did.
import { createInterface } from 'node:readline'

const say = told => process.stdout.write(`${JSON.stringify(told)}\n`)
for await (const line of createInterface({ input: process.stdin })) {
  if ('language' in JSON.parse(line)) say({ ready: true })
  else {
    say({ failed: 'RangeError: array element access out of bounds' })
    process.exit()
  }
}
