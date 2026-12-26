// Proves that Java and full Python cannot take the server down with them. It starts the released image with the memory the real one
// has, saves lessons in Java and with every large library at the same moment, and then lessons whose programs ask for more
// than there is. The server has to answer its health address all through. Needs Linux, Docker and a Postgres:
//   node scripts/prove-image-memory.mjs <image> <postgres address> [a course to save as well]
import { execFileSync } from 'node:child_process'
import { createSign, generateKeyPairSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const [image, database, extra] = process.argv.slice(2)
const [NAME, PORT, SITE] = ['syntax-memory', 8790, 'http://site.test']
/** What the whole container may hold at any moment, and how long any answer may take. */
const [MOST_MB, MOST_SECONDS] = [800, 50]
const WHOLE_MS = 8 * 60_000
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const mb = bytes => Math.round(bytes / 1024 / 1024)
const overall = setTimeout(() => { console.error('It took too long.'); docker('rm', '-f', NAME); process.exit(1) }, WHOLE_MS)
const read = path => { try { return readFileSync(path, 'utf8') } catch { return '' } }

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } })
const token = sub => {
  const now = Math.floor(Date.now() / 1000)
  const text = [{ alg: 'RS256', typ: 'JWT', kid: 'test', cat: 'cl_B7d4PD111AAA' }, { sub, sid: `sess_${sub}`, azp: SITE, iss: 'https://clerk.test', iat: now - 10, nbf: now - 10, exp: now + 300 }]
    .map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')
  return `${text}.${createSign('RSA-SHA256').update(text).sign(privateKey, 'base64url')}`
}

docker('run', '-d', '--name', NAME, '-m', '1g', '--memory-swap', '1g', '--network', 'host',
  '-e', `DATABASE_URL=${database}`, '-e', `CLERK_JWT_KEY=${publicKey}`, '-e', `SYNTAX_ORIGINS=${SITE}`, '-e', `PORT=${PORT}`, image)
const id = docker('inspect', '-f', '{{.Id}}', NAME)
const group = `/sys/fs/cgroup/system.slice/docker-${id}.scope`
const inGroup = () => read(`${group}/cgroup.procs`).split('\n').filter(Boolean)
const held = () => Number(/^anon (\d+)/m.exec(read(`${group}/memory.stat`))?.[1] ?? 0) + Number(/^kernel (\d+)/m.exec(read(`${group}/memory.stat`))?.[1] ?? 0)
const kills = () => Number(/^oom_kill (\d+)/m.exec(read(`${group}/memory.events`))?.[1] ?? 0)

const health = async () => { try { return (await fetch(`http://127.0.0.1:${PORT}/health`, { signal: AbortSignal.timeout(5000) })).ok } catch { return false } }
for (let tries = 0; !await health(); tries++) {
  if (tries > 120) { console.error(docker('logs', NAME)); throw new Error('The server did not start.') }
  await wait(500)
}

const running = () => inGroup().filter(pid => read(`/proc/${pid}/cmdline`).includes('sealed.js') && !read(`/proc/${pid}/cmdline`).startsWith('/bin/sh'))
let [most, sealed, atOnce, data, first, asked, missed, slowest, over] = [0, 0, 0, 0, null, 0, 0, 0, false]
const watching = (async () => {
  while (!over) {
    most = Math.max(most, held())
    const now = running()
    atOnce = Math.max(atOnce, now.length)
    for (const pid of now) {
      const said = read(`/proc/${pid}/status`)
      sealed = Math.max(sealed, Number(/VmHWM:\s+(\d+)/.exec(said)?.[1] ?? 0) * 1024)
      data = Math.max(data, Number(/VmData:\s+(\d+)/.exec(said)?.[1] ?? 0) * 1024)
      first ??= Number(read(`/proc/${pid}/oom_score_adj`))
    }
    await wait(50)
  }
})()
const asking = (async () => {
  while (!over) {
    const began = Date.now()
    asked++
    if (!await health()) missed++
    slowest = Math.max(slowest, Date.now() - began)
    await wait(200)
  }
})()

const workspace = (language, name, code, solution, tests) => ({ title: 'One', prompt: 'Finish it.', teach: 'One thing at a time.', language, files: [{ name, code, solution }], tests })
const inPython = (body, n) => workspace('python', 'main.py', 'import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\n\ndef total(n):\n    pass\n',
  `import numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\n\ndef total(n):\n${body.split('\n').map(line => `    ${line}`).join('\n')}\n`, [{ run: `total(${n})`, gives: n * (n - 1) / 2 }])
const chart = 'table = pd.DataFrame({"n": np.arange(n)})\nplt.plot(table["n"])\nplt.show()\nreturn int(table["n"].sum())'
const java = title => ({ ...workspace('java', 'Main.java', 'public class Main {\n    static int twice(int n) {\n        return 0;\n    }\n    public static void main(String[] args) {\n    }\n}\n',
  'public class Main {\n    static int twice(int n) {\n        return n * 2;\n    }\n    public static void main(String[] args) {\n    }\n}\n', [{ run: 'twice(4)', gives: 8 }]), title })
const send = async (who, course, signal) => {
  const began = Date.now()
  const answer = await fetch(`http://127.0.0.1:${PORT}/api/courses`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token(who)}` }, body: JSON.stringify({ course }), signal })
  return { who, status: answer.status, seconds: ((Date.now() - began) / 1000).toFixed(1), text: answer.ok ? '' : (await answer.text()).slice(0, 400) }
}
const save = (who, input, signal) => send(who, { id: who, name: who, lessons: [{ id: 'one', name: 'One', pages: [{ id: 'work', kind: 'workspace', input }] }] }, signal)

const faults = []
const expect = (that, words) => { if (!that) faults.push(words) }
const lines = []
const part = async (words, work) => {
  most = held()
  sealed = data = 0
  const before = kills()
  const answers = await work()
  lines.push(`${words}: the container held at most ${mb(most)} MB, the sealed process ${mb(sealed)} MB (asked for ${mb(data)} MB), ended by Linux ${kills() - before} times`)
  for (const { who, status, seconds, text } of answers) lines.push(`  ${who}: ${status} after ${seconds} s ${text}`)
  expect(mb(most) <= MOST_MB, `${words}: ${mb(most)} MB is more than ${MOST_MB}.`)
  for (const { who, seconds } of answers) expect(Number(seconds) < MOST_SECONDS, `"${who}" had its answer after ${seconds} s.`)
  return answers
}
const together = (...all) => Promise.all(all)
const saved = answers => { for (const { who, status } of answers) expect(status === 201, `The good lesson "${who}" was not saved.`) }
await wait(3000)
lines.push(`Node in the image ${docker('exec', NAME, 'node', '-v')}, at rest ${mb(held())} MB`)
const net = docker('exec', NAME, 'node', '--permission', '-e', `const s = require('net').connect(${PORT}, '127.0.0.1'); s.on('connect', () => { console.log('reached'); process.exit() }); s.on('error', error => console.log(error.code))`)
expect(net === 'ERR_ACCESS_DENIED', `Node's permissions do not close the network: ${net}`)

// What the server itself holds, without any process it starts.
const own = () => { const pid = inGroup().find(pid => read(`/proc/${pid}/cmdline`).includes('src/main.ts')); return mb(Number(/RssAnon:\s+(\d+)/.exec(read(`/proc/${pid}/status`))?.[1] ?? 0) * 1024) }
let firstSeconds
const highest = async work => {
  let [top, done] = [own(), false]
  const looking = (async () => { while (!done) { top = Math.max(top, own()); await wait(20) } })()
  const answer = await work()
  saved([answer])
  firstSeconds = answer.seconds
  done = true
  await looking
  return top
}
const before = own()
const inJava = await highest(() => save('first-java', java('Zero')))
const again = await save('second-java', java('Once More'))
saved([again])
lines.push(`Java the first time ${firstSeconds} s, the second time ${again.seconds} s`)
await wait(10_000)
lines.push(`The server by itself: ${before} MB at rest, ${inJava} at most in a Java check, ${own()} ten seconds after`)
expect(!running().length, 'A sealed process was left after its job.')
saved(await part('One lesson with every library', () => together(save('alone', inPython(chart, 5)))))
// On a slow computer the last in the line has no time left, and is told so. It is never called wrong.
const inLine = (answers, least) => {
  for (const { who, status, text } of answers) expect(status === 201 || text.includes('nothing is wrong with the course'), `"${who}" was neither saved nor asked to try again.`)
  expect(answers.filter(({ status }) => status === 201).length >= least, `Fewer than ${least} of the ${answers.length} were saved.`)
}
inLine(await part('Two together, and one in Java', () => together(save('left', inPython(chart, 6)), save('right', inPython(chart, 7)), save('java', java('One')))), 2)
saved(await part('Two in Java together', () => together(save('java-left', java('Two')), save('java-right', java('Three')))))
inLine(await part('Three in Java and two with every library', () => together(save('a', java('Four')), save('b', inPython(chart, 11)), save('c', java('Five')), save('d', inPython(chart, 12)), save('e', java('Six')))), 3)
const numbers = await part('A program with too many numbers, and one in Java', () => together(save('numbers', inPython('kept = []\nwhile True:\n    kept.append(np.ones(1_000_000))', 8)), save('beside', java('Seven'))))
expect(numbers[0].text.includes('until there was no room'), 'The lesson with too many numbers did not get its message.')
saved([numbers[1]])
const files = await part('A program with too many files', () => together(save('files', inPython('k = 0\nwhile True:\n    k += 1\n    open(f"/tmp/{k}", "wb").write(b"1" * 10_000_000)', 9))))
expect(files[0].text.includes('until there was no room'), 'The lesson with too many files did not get its message.')
await part('A caller who hangs up', async () => {
  const caller = new AbortController()
  const asked = save('hung-up', inPython(chart, 13), caller.signal).catch(() => undefined)
  while (!running().length) await wait(20)
  caller.abort()
  await asked
  const began = Date.now()
  while (running().length && Date.now() - began < 5000) await wait(20)
  lines.push(`Its Python was gone ${Date.now() - began} ms after`)
  expect(!running().length, 'The Python of a caller who hung up went on.')
  return []
})
saved(await part('One more good lesson after them', () => together(save('after', inPython(chart, 10)))))
if (extra) {
  const course = JSON.parse(readFileSync(extra, 'utf8'))
  saved(await part('Half of a course', () => together(send('half', { ...course, id: 'half', lessons: course.lessons.slice(0, course.lessons.length / 2) }))))
  saved(await part('All of it', () => together(send('whole', course))))
}

over = true
await Promise.all([watching, asking])
clearTimeout(overall)
const [up, restarts] = docker('inspect', '-f', '{{.State.Running}} {{.RestartCount}}', NAME).split(' ')
lines.push(`Sealed processes at once: ${atOnce}. Their place in the line when memory runs out: ${first} of 1000`, `Health asked ${asked} times, missed ${missed}, slowest ${slowest} ms`)
expect(atOnce === 1, `${atOnce} sealed processes ran at once.`)
expect(first === 1000, 'The sealed process is not the first to go.')
expect(missed === 0 && up === 'true' && restarts === '0', 'The server did not answer all through.')
console.log(lines.join('\n'))
if (faults.length) console.log(docker('logs', '--tail', '40', NAME))
docker('rm', '-f', NAME)
for (const fault of faults) console.error(`FAULT: ${fault}`)
process.exit(faults.length ? 1 : 0)
