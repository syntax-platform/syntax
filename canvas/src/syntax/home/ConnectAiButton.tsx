/* Copied from syntax-platform/syntax src/site/canvas/ConnectAiButton.tsx (with brand/): the marks of
   three AIs with a plus in front. Here it opens Canvas's Connect AI window. */
import { Plus } from 'lucide-react'
import chatgptMark from './brand/chatgpt.svg'
import claudeMark from './brand/claude.svg'
import geminiMark from './brand/gemini.svg'
import './connectAi.css'

export function ConnectAiButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      className="sx-connect-ai"
      aria-label="Make a Course With Your AI"
      title="Make a Course With Your AI"
      data-testid="connect-ai"
      onClick={onClick}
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
