// Syntax Canvas's AI button, on Syntax Dev: the marks of three AIs with a plus in front. It opens
// Syntax Canvas over Syntax to connect an AI that can make a course (N56, slice 5).
import { Plus } from 'lucide-react'
import chatgptMark from './brand/chatgpt.svg'
import claudeMark from './brand/claude.svg'
import geminiMark from './brand/gemini.svg'
import { openCanvas } from './canvasState'
import './connectAi.css'

export function ConnectAiButton() {
  return (
    <button
      type="button"
      className="sx-connect-ai sx-pressable"
      aria-label="Make a course with your AI"
      title="Make a course with your AI"
      data-testid="connect-ai"
      onClick={() => openCanvas({ kind: 'connect-ai' })}
    >
      <span className="sx-connect-ai-stack" aria-hidden="true">
        <img src={chatgptMark} alt="" width={18} height={18} draggable={false} />
        <img src={geminiMark} alt="" width={18} height={18} draggable={false} />
        <img src={claudeMark} alt="" width={18} height={18} draggable={false} />
        <span className="sx-connect-ai-plus">
          <Plus size={11} strokeWidth={2.6} />
        </span>
      </span>
    </button>
  )
}
