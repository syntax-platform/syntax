// What Syntax noted down while it ran. Dev has it as a place of its page, and Alpha and Beta at /logs.
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Check, Copy, Pause, Play, Trash2 } from 'lucide-react'
import { copyText } from '../core/copyText'
import { clearLogEntries, formatLogEntriesForReport, getLogEntries, getLogSessionId, subscribeLogEntries, type LogEntry, type LogLevel } from '../core/log'
import { getChannel } from '../core/channel'
import { notify } from '../notice/notify'
import { Key } from '../ui/key'
import { PaneLine, Panes, useTwoPanes } from '../ui/panes'
import { SearchBox } from '../ui/searchBox'
import { StateBlock } from '../ui/state'
import { CapsuleControl } from '../ui/tabs'
import './logs.css'

type Level = 'all' | LogLevel
const LEVELS = [['all', 'All'], ['error', 'Errors'], ['warn', 'Warnings'], ['info', 'Info'], ['debug', 'Debug']] as const
const ONE: Record<LogLevel, string> = { error: 'Error', warn: 'Warning', info: 'Info', debug: 'Debug' }
const ICON = { size: 16, strokeWidth: 2.2, 'aria-hidden': true } as const

const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
export const useLogs = (): readonly LogEntry[] => useSyncExternalStore(subscribeLogEntries, getLogEntries, getLogEntries)
/** Everything an entry says, to look through. */
const wordsOf = (entry: LogEntry) => `${entry.area} ${entry.event} ${entry.message} ${entry.route} ${JSON.stringify(entry.data ?? '')} ${entry.extension?.id ?? ''}`.toLowerCase()

export function LogView({ openId, onOpen }: { openId: string | null; onOpen: (id: string | null) => void }) {
  const live = useLogs()
  /** Held still, with what was there when it was paused. */
  const [held, setHeld] = useState<readonly LogEntry[] | null>(null)
  const entries = held ?? live
  const [level, setLevel] = useState<Level>('all')
  const [words, setWords] = useState('')
  const wide = useTwoPanes()
  // Beside a list that keeps growing, what is open stays the same one.
  const [first] = useState(() => live.at(-1)?.id ?? null)

  const looked = useMemo(() => {
    const asked = words.toLowerCase().split(/\s+/).filter(Boolean)
    return entries.filter(entry => asked.every(word => wordsOf(entry).includes(word))).reverse()
  }, [entries, words])
  const shown = level === 'all' ? looked : looked.filter(entry => entry.level === level)
  const since = held ? live.length - live.findIndex(entry => entry.id === held.at(-1)?.id) - 1 : 0
  const open = entries.find(entry => entry.id === (openId ?? (wide ? first : null))) ?? (openId || !wide ? undefined : shown[0])

  return (
    <div className="sx-logs" data-testid="logs">
      {(wide || !openId) && (
        <div className="sx-logs-look">
          <SearchBox value={words} onChange={setWords} label="Search Logs" testId="logs-search" />
          <CapsuleControl
            size="small"
            ariaLabel="Level"
            testId="logs-level"
            value={level}
            onChange={setLevel}
            choices={LEVELS.map(([value, label]) => ({ value, label, count: value === 'all' ? looked.length : looked.filter(entry => entry.level === value).length }))}
          />
          <span className="sx-logs-doings">
            <Key size="small" width="words" tone="quiet" aria-pressed={held !== null} data-testid="logs-pause" onClick={() => setHeld(held ? null : live)}>
              {held ? <Play {...ICON} /> : <Pause {...ICON} />}
              {held ? `Go On${since > 0 ? ` (${since} New)` : ''}` : 'Pause'}
            </Key>
            <CopyKey words={() => report(shown, entries.length)} label="Copy" testId="logs-copy" />
            <Key size="small" width="words" tone="quiet" data-testid="logs-clear" onClick={() => { clearLogEntries(); setHeld(null); onOpen(null) }}>
              <Trash2 {...ICON} />Clear
            </Key>
          </span>
        </div>
      )}
      <Panes
        name="Logs"
        open={openId ?? (wide ? open?.id ?? null : null)}
        list={shown.length ? shown.map(entry => (
          <PaneLine
            key={entry.id}
            testId="logs-line"
            data-level={entry.level}
            current={wide && entry.id === open?.id}
            onOpen={() => onOpen(entry.id)}
            icon={<span className="sx-logs-mark" data-level={entry.level}><span className="sx-sr-only">{ONE[entry.level]}</span></span>}
            title={entry.message}
            meta={entry.event}
            end={clock(entry.time)}
          />
        )) : <StateBlock compact art={entries.length ? 'search' : 'empty'} title={entries.length ? 'No Logs Like That' : 'No Logs Yet'} testId="logs-none" />}
      >
        {open ? <One entry={open} /> : openId ? (
          <StateBlock art="search" title="This Log Is Gone" description="Logs are kept until the page loads again, and only the last 250." primaryAction={{ label: 'All Logs', onClick: () => onOpen(null) }} testId="logs-gone" />
        ) : null}
      </Panes>
    </div>
  )
}

const report = (shown: readonly LogEntry[], of: number) =>
  [`Session: ${getLogSessionId()}`, `Channel: ${getChannel()}`, `Entries: ${shown.length} of ${of}`, '', formatLogEntriesForReport([...shown].reverse())].join('\n')

function One({ entry }: { entry: LogEntry }) {
  const facts = [['Time', clock(entry.time)], ['Area', entry.area], ['Event', entry.event], ['Page', entry.route], ...(entry.extension ? [['Extension', [entry.extension.id, entry.extension.version].filter(Boolean).join(' ')]] : [])]
  return (
    <article className="sx-logs-one" data-testid="logs-open">
      <p className="sx-logs-level" data-level={entry.level}>{ONE[entry.level]}</p>
      <h2>{entry.message}</h2>
      <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {entry.data && <pre tabIndex={0} aria-label="Details">{JSON.stringify(entry.data, null, 2)}</pre>}
      <CopyKey words={() => formatLogEntriesForReport([entry])} label="Copy This Log" testId="logs-copy-one" />
    </article>
  )
}

export function CopyKey({ words, label, testId, tone = 'quiet' }: { words: () => string; label: string; testId: string; tone?: 'quiet' | 'ink' }) {
  const [copied, setCopied] = useState(0)
  const copy = async () => {
    if ((await copyText(words(), 'copy')) !== 'copied') return void notify('The browser did not copy it. Select it and copy it yourself.', { tone: 'error', source: 'copy' })
    const mine = window.setTimeout(() => setCopied(now => (now === mine ? 0 : now)), 1800)
    setCopied(mine)
  }
  return (
    <Key size="small" width="words" tone={tone} data-testid={testId} onClick={() => void copy()}>
      {copied ? <Check {...ICON} /> : <Copy {...ICON} />}
      {copied ? 'Copied' : label}
    </Key>
  )
}
