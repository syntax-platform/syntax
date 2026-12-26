// Proves that full Python cannot take the server down with it. It starts the released image with the memory the real one
// has, saves two lessons with every large library at the same moment and one in Java beside them, and then lessons whose
// programs keep taking memory. The server has to answer its health address all through. Needs Linux, Docker and a Postgres:
//   node scripts/prove-image-memory.mjs <image> <postgres address>
import { execFileSync } from 'node:child_process'
import { createSign, generateKeyPairSync } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const [image, database] = process.argv.slice(2)
const [NAME, PORT, SITE] = ['syntax-memory', 8790, 'http://site.test']
/** At rest and one check with all the libraries may take this much together. */
const MOST_MB = 800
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

let [most, sealed, atOnce, data, first, asked, missed, slowest, over] = [0, 0, 0, 0, null, 0, 0, 0, false]
const watching = (async () => {
  while (!over) {
    most = Math.max(most, held())
    const running = inGroup().filter(pid => read(`/proc/${pid}/cmdline`).includes('sealed.js') && !read(`/proc/${pid}/cmdline`).startsWith('/bin/sh'))
    atOnce = Math.max(atOnce, running.length)
    for (const pid of running) {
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
const save = async (who, input) => {
  const began = Date.now()
  const course = { id: who, name: who, lessons: [{ id: 'one', name: 'One', pages: [{ id: 'work', kind: 'workspace', input }] }] }
  const answer = await fetch(`http://127.0.0.1:${PORT}/api/courses`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token(who)}` }, body: JSON.stringify({ course }) })
  return { who, status: answer.status, seconds: ((Date.now() - began) / 1000).toFixed(1), text: answer.ok ? '' : (await answer.text()).slice(0, 700) }
}

const faults = []
const expect = (that, words) => { if (!that) faults.push(words) }
const lines = []
const part = async (words, work) => {
  most = held()
  sealed = data = 0
  const before = kills()
  const answers = await work()
  lines.push(`${words}: the container held at most ${mb(most)} MB, the sealed process ${mb(sealed)} MB (data ${mb(data)} MB), ended for memory ${kills() - before} times`)
  for (const { who, status, seconds, text } of answers) lines.push(`  ${who}: ${status} after ${seconds} s ${text}`)
  return { answers, most: mb(most) }
}
await wait(3000)
lines.push(`Node in the image ${docker('exec', NAME, 'node', '-v')}, at rest ${mb(held())} MB`)
const net = docker('exec', NAME, 'node', '--permission', '-e', `const s = require('net').connect(${PORT}, '127.0.0.1'); s.on('connect', () => { console.log('reached'); process.exit() }); s.on('error', error => console.log(error.code))`)
expect(net === 'ERR_ACCESS_DENIED', `Node's permissions do not close the network: ${net}`)

const alone = await part('One lesson with every library', () => Promise.all([save('alone', inPython(chart, 5))]))
expect(alone.answers[0].status === 201, 'The lesson by itself was not saved.')
expect(alone.most < MOST_MB, `At rest with one check is ${alone.most} MB, more than ${MOST_MB}.`)
const pair = await part('Two together, and one in Java', () => Promise.all([save('left', inPython(chart, 6)), save('right', inPython(chart, 7)), save('java', java('One'))]))
for (const { who, status } of pair.answers) expect(status === 201, `The good lesson "${who}" was not saved.`)
const compilers = await part('Two in Java together', () => Promise.all([save('java-left', java('Two')), save('java-right', java('Three'))]))
const greedy = await part('A program that keeps numbers, and one in Java', () => Promise.all([save('greedy', inPython('kept = []\nwhile True:\n    kept.append(np.ones(1_000_000))', 8)), save('beside', java('Four'))]))
for (const { who, status } of [...compilers.answers, greedy.answers[1]]) expect(status === 201, `The good lesson "${who}" was not saved.`)
expect(greedy.answers[0].text.includes('until there was no room'), 'The greedy lesson did not get its message.')
const outside = await part('A program that keeps files, which are outside Python', () => Promise.all([save('files', inPython('k = 0\nwhile True:\n    k += 1\n    open(f"/tmp/{k}", "wb").write(b"1" * 10_000_000)', 9))]))
expect(outside.answers[0].text.includes('until there was no room'), 'The lesson that keeps files did not get its message.')
const after = await part('One more good lesson after them', () => Promise.all([save('after', inPython(chart, 10))]))
expect(after.answers[0].status === 201, 'The lesson after the greedy ones was not saved.')

over = true
await Promise.all([watching, asking])
clearTimeout(overall)
const [running, restarts] = docker('inspect', '-f', '{{.State.Running}} {{.RestartCount}}', NAME).split(' ')
lines.push(`Sealed processes at once: ${atOnce}. Their place in the line when memory runs out: ${first} of 1000`, `Health asked ${asked} times, missed ${missed}, slowest ${slowest} ms`)
expect(atOnce === 1, `${atOnce} sealed processes ran at once.`)
expect(first === 1000, 'The sealed process is not the first to go.')
expect(missed === 0 && running === 'true' && restarts === '0', 'The server did not answer all through.')
console.log(lines.join('\n'))
if (faults.length) console.log(docker('logs', '--tail', '40', NAME))
docker('rm', '-f', NAME)
for (const fault of faults) console.error(`FAULT: ${fault}`)
process.exit(faults.length ? 1 : 0)
