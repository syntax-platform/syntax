import { useEffect, useRef, useState } from 'react'
import type { Report } from '@syntax-platform/course/reports'
import { endpoint } from './transport'

type Summary = Pick<Report, 'id' | 'kind'> & { received: number }

function Playback({ report }: { report: Report }) {
  const [index, select] = useState(0)
  const frame = report.frames[index]
  const [target, highlight] = useState('')
  const [playing, play] = useState(false)
  useEffect(() => {
    if (!playing) return
    const next = report.frames[index + 1]
    if (!next) { play(false); return }
    const timer = setTimeout(() => select(index + 1), next.at - frame.at)
    return () => clearTimeout(timer)
  }, [index, playing, frame, report])
  return <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
    <div>
      <h2>{report.kind}</h2>
      <p>{report.note}</p>
      <p>{report.lines[0].session}</p>
      {frame ? <>
        <svg width="100%" viewBox={`0 0 ${frame.width} ${frame.height}`} style={{ maxHeight: '55vh', background: '#eee' }}>
          {frame.boxes.map(([id,x,y,w,h]) => <rect key={id} x={x} y={y} width={w} height={h}
            fill={target === id ? '#f98' : '#2873aa22'} stroke="#346786" onMouseEnter={() => highlight(id)}>
            <title>{id}</title>
          </rect>)}
        </svg>
        <input aria-label="Recording" style={{ width: '100%' }} type="range" min="0" max={report.frames.length - 1}
          value={index} onChange={e => select(+e.target.value)} />
        <button onClick={() => {
          if (index === report.frames.length - 1) select(0)
          play(!playing)
        }}>{playing ? 'Pause' : 'Play'}</button> {new Date(frame.at).toISOString()} {target}
      </> : 'No frames captured.'}
    </div>
    <div style={{ maxHeight: '75vh', overflow: 'auto' }}>
      {report.lines.map((line,i) => <div key={i}>
        <button style={{ textAlign: 'left' }} onClick={() => {
          highlight(line.target ?? '')
          const next = report.frames.findIndex(f => f.at >= line.at)
          select(next < 0 ? Math.max(0, report.frames.length - 1) : next)
        }}>
          {new Date(line.at).toISOString().slice(11,23)} {line.kind} {line.event} {line.target} {line.other} {line.value}
          <br />{line.page} · {line.course}/{line.lesson} · {line.browser} · {line.width}×{line.height} · {line.theme}
        </button>
      </div>)}
    </div>
  </section>
}

export function Reports() {
  const input = useRef<HTMLInputElement>(null)
  const [items, list] = useState<Summary[]>([])
  const [report, show] = useState<Report>()
  const [status, message] = useState('')
  async function read(id = '') {
    try {
      const response = await fetch(endpoint + (id ? '/' + id : ''), {
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Authorization: 'Bearer ' + input.current!.value },
      })
      if (!response.ok) throw Error()
      const data = await response.json()
      if (id) show(data)
      else { list(data); show(undefined) }
      message(!id && !data.length ? 'No reports yet.' : '')
    } catch { message('Could not load reports. Check the server and access key.') }
  }
  return <main style={{ padding: 24, height: '100dvh', overflow: 'auto', background: 'white', color: '#222' }}>
    <h1>Problem Reports</h1>
    <input type="password" autoComplete="off" aria-label="Read key" placeholder="Read key" ref={input} />
    <button onClick={() => read()}>List Reports</button>
    <p role="status">{status}</p>
    {report ? <Playback key={report.id} report={report} /> : items.map(item => <div key={item.id}>
      <button onClick={() => read(item.id)}>{new Date(item.received).toLocaleString()} · {item.kind} · {item.id}</button>
    </div>)}
  </main>
}
