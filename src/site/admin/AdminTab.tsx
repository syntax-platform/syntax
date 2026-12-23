// Profile's Admin tab, for who runs Syntax: the address their AI connects to, the quickest ways to connect it, and the
// way into the portal.
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Copy, ExternalLink } from 'lucide-react'
import { AiMark } from '../ai/AiMark'
import { copyText } from '../core/copyText'
import { claudeCodeCommand, claudeConnectHref } from '../create/connect/routes'
import { notify } from '../notice/notify'
import { Island, IslandHeader } from '../ui/island'
import { Key } from '../ui/key'
import { Row, RowList } from '../ui/page'
import { adminMcpUrl } from './adminMcp'
import './adminTab.css'

const ICON = { size: 16, strokeWidth: 2.2, 'aria-hidden': true } as const

export function AdminTab({ onNavigate }: { onNavigate: (path: string) => void }) {
  const link = adminMcpUrl()
  const command = claudeCodeCommand(link, 'syntax-admin')
  const [copied, setCopied] = useState<string | null>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const copy = async (words: string) => {
    if (await copyText(words, 'admin') !== 'copied') {
      notify('The browser did not copy it. Select it and copy it yourself.', { tone: 'error', source: 'admin' })
      return
    }
    setCopied(words)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(null), 2000)
  }
  const copyKey = (words: string, name: string, testId: string) => (
    <Key size="small" width="words" tone="quiet" aria-label={`Copy ${name}`} data-testid={testId} onClick={() => void copy(words)}>
      {copied === words ? <Check {...ICON} /> : <Copy {...ICON} />}
      {copied === words ? 'Copied' : 'Copy'}
    </Key>
  )

  return (
    <div className="sx-pt-stack" data-testid="profile-admin">
      <Island className="sx-admin-mcp">
        <IslandHeader
          title="Your Admin MCP"
          subtitle="Every normal Syntax tool, and the tools to run Syntax."
          action={
            <Key size="small" width="words" data-testid="admin-open-portal" onClick={() => onNavigate('/admin')}>
              Open Admin <ArrowRight {...ICON} />
            </Key>
          }
        />
        <div className="sx-admin-address">
          <code>{link}</code>
          {copyKey(link, 'the Address', 'admin-copy-address')}
        </div>
        <RowList>
          <Row
            icon={<AiMark name="Claude" size={38} />}
            title="Claude"
            meta="Web, desktop and phone"
            end={
              <Key size="small" width="words" tone="quiet" href={claudeConnectHref(link, 'Syntax Admin')} target="_blank" rel="noreferrer" data-testid="admin-add-claude">
                Add <ExternalLink {...ICON} />
              </Key>
            }
          />
          <Row icon={<AiMark name="Claude Code" size={38} />} title="Claude Code" meta={<code className="sx-admin-command">{command}</code>} end={copyKey(command, 'the Command', 'admin-copy-command')} />
        </RowList>
      </Island>
    </div>
  )
}
