// stats <log.jsonl>... : calls, lesson writes, refused writes, saved lessons, KB of replies, the refusals and warnings.
import { readFileSync } from 'node:fs'
for (const file of process.argv.slice(2)) {
  const rows = readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
  const writes = rows.filter(r => r.tool === 'write_lesson')
  const refused = writes.filter(r => r.isError || /not ready|was refused|Nothing was saved/.test(r.text.slice(0, 200)))
  const saved = writes.length - refused.length
  const warned = writes.filter(r => !r.isError && /carry on|asked before|If that is what you meant/i.test(r.text))
  const kb = rows.reduce((n, r) => n + r.bytes, 0) / 1024
  const errors = rows.filter(r => r.isError)
  console.log(JSON.stringify({ file: file.split('/').at(-1), calls: rows.length, writes: writes.length, refusedWrites: refused.length, savedWrites: saved, warnedWrites: warned.length, otherErrors: errors.length - refused.filter(r => r.isError).length, kbRead: +kb.toFixed(1) }))
  if (process.env.SHOW) for (const r of [...errors, ...warned]) console.log('  -', r.tool, r.isError ? 'ERR' : 'WARN', r.text.replace(/\s+/g, ' ').slice(0, 260))
}
