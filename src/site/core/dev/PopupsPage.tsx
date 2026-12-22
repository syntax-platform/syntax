// The pop-ups to play with, at /dev/popups: windows opened from one another, a question on top, and one that scrolls.
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDialog } from '../../ui/dialog'
import { Key } from '../../ui/key'
import { MenuItem, MenuPanel } from '../../ui/menu'
import { Sheet } from '../../ui/sheet'
import { chooseStep } from '../../ui/sheet/pileMotion'
import { Switch } from '../../ui/action'
import { TextBox } from '../../ui/textBox'
import { POPUPS } from './popups'
import './popupsPage.css'

const WINDOWS = ['Settings', 'Your Account', 'AI Connections', 'What Changed'] as const
type Name = (typeof WINDOWS)[number]

export function PopupsPage() {
  const [open, setOpen] = useState<readonly Name[]>([])
  const [asking, setAsking] = useState(false)
  const [small, setSmall] = useState(false)
  const [sounds, setSounds] = useState(true)
  const [words, setWords] = useState('')
  const [diagonal, setDiagonal] = useState(false)
  const choose = (on: boolean) => { setDiagonal(on); chooseStep(on ? 'diagonal' : 'back') }
  const show = (...names: Name[]) => setOpen(was => [...was, ...names.filter(name => !was.includes(name))])
  const close = (name: Name) => setOpen(was => was.filter(item => item !== name))
  const window = (name: Name) => ({ title: name, open: open.includes(name), onClose: () => close(name), stacks: true, testId: `dev-popup-${WINDOWS.indexOf(name)}` })
  const others = (name: Name) => (
    <div className="sx-popups-keys">
      {WINDOWS.filter(item => item !== name).map(item => <Key key={item} size="small" width="words" tone="quiet" onClick={() => show(item)}>{item}</Key>)}
      <Key size="small" width="words" tone="danger" onClick={() => setAsking(true)}>Delete This</Key>
    </div>
  )

  return (
    <div className="sx-popups">
      <h1>Pop-ups</h1>
      <p>Open one, then another from inside it. Press the edge of a window behind to bring it to the front.</p>
      <table className="sx-popups-list">
        <thead><tr><th>Pop-up</th><th>Opened from</th><th>Stacks</th></tr></thead>
        <tbody>{POPUPS.map(item => <tr key={item.name}><td>{item.name}</td><td>{item.from}</td><td>{item.stacks ? 'Yes' : 'No'}</td></tr>)}</tbody>
      </table>
      <div className="sx-popups-keys">
        <Key size="small" width="words" onClick={() => show('Settings')}>One</Key>
        <Key size="small" width="words" onClick={() => show('Settings', 'Your Account')}>Two</Key>
        <Key size="small" width="words" onClick={() => show('Settings', 'Your Account', 'AI Connections')}>Three</Key>
        <Key size="small" width="words" onClick={() => show(...WINDOWS)}>Four</Key>
        <Key size="small" width="words" tone="quiet" onClick={() => show('What Changed')}>A Long One</Key>
        <Key size="small" width="words" tone="quiet" onClick={() => setAsking(true)}>A Question</Key>
        <Key size="small" width="words" tone="quiet" onClick={() => setSmall(true)}>One That Does Not Stack</Key>
      </div>

      <label className="sx-popups-row">Diagonal, Instead of Straight Back (on a computer) <Switch checked={diagonal} onCheckedChange={choose} ariaLabel="Diagonal" /></label>

      <Sheet {...window('Settings')}>
        <label className="sx-popups-row">Sounds <Switch checked={sounds} onCheckedChange={setSounds} ariaLabel="Sounds" /></label>
        <p>What you change here is still here when you come back.</p>
        <Key size="small" width="words" tone="quiet" onClick={() => setSmall(true)}>One That Does Not Stack</Key>
        <Menu />
        {others('Settings')}
      </Sheet>
      <Sheet title="A Small One" open={small} onClose={() => setSmall(false)} testId="dev-popup-small">
        <p>It stands over what is open and closes back to it.</p>
        <Key size="small" width="words" onClick={() => setSmall(false)}>Done</Key>
      </Sheet>
      <Sheet {...window('Your Account')}>
        <p>A short one.</p>
        {others('Your Account')}
      </Sheet>
      <Sheet {...window('AI Connections')} footer={<Key size="small" width="words" onClick={() => close('AI Connections')}>Done</Key>}>
        <TextBox label="What should your AI know?" value={words} onChange={setWords} placeholder="Type, bring another to the front, then come back." limit={400} />
        {others('AI Connections')}
      </Sheet>
      <Sheet {...window('What Changed')} width="reading">
        {others('What Changed')}
        {Array.from({ length: 24 }, (_, at) => <p key={at}>{at + 1}. A line of something long to read, so this window scrolls and keeps its place while others are in front of it.</p>)}
      </Sheet>
      <ConfirmDialog
        open={asking} title="Delete This?" body="The windows under it wait until you have answered." confirmLabel="Delete" confirmTone="danger"
        onConfirm={() => setAsking(false)} onCancel={() => setAsking(false)}
      />
    </div>
  )
}

/** A menu of a window's own: Escape and a press outside close it first, and the window stays. */
function Menu() {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <div className="sx-popups-menu">
      <Key ref={button} size="small" width="words" tone="quiet" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>A Menu</Key>
      <MenuPanel open={open} onClose={() => setOpen(false)} anchorRef={button} ariaLabel="A Menu" align="start">
        <MenuItem onSelect={() => { setOpen(false); toast('A notice, over the window') }}>Show a Notice</MenuItem>
        <MenuItem onSelect={() => setOpen(false)}>Nothing</MenuItem>
      </MenuPanel>
    </div>
  )
}
