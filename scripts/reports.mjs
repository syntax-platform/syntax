const [command, id] = process.argv.slice(2)
const key = process.env.SYNTAX_REPORT_READ_KEY
if (!key || !(command === 'list' || (command === 'show' && /^[a-f0-9-]{36}$/.test(id)))) {
  console.error('Set SYNTAX_REPORT_READ_KEY and run npm run reports -- list or show <id>')
  process.exit(1)
}
const base = process.env.SYNTAX_SERVER_URL || 'http://localhost:8787'
const url = new URL('/api/reports' + (command === 'show' ? '/' + id : ''), base)
if (url.protocol !== 'https:' && !['127.0.0.1','localhost'].includes(url.hostname)) throw Error('Use HTTPS')
const response = await fetch(url, { headers: { Authorization: 'Bearer ' + key }, redirect: 'error' })
if (!response.ok) throw Error('Cannot read reports (' + response.status + ')')
console.log(JSON.stringify(await response.json(), null, 2))
