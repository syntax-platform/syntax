import { useState } from 'react'
import { Key } from '../ui/key'
import { WelcomeStage } from './WelcomeStage'

/** The welcome again, from Settings, for someone already signed in: what a newcomer sees, with a way back. */
export function WelcomeReplay({
  onBack,
  channelLabel,
  showSema,
}: {
  onBack: () => void
  channelLabel: string | null
  showSema: boolean
}) {
  const [moveKey] = useState(0)
  return (
    <WelcomeStage
      bubble="Hi, I'm Sema."
      move="wake"
      moveKey={moveKey}
      lookAt={null}
      pageKey="replay"
      channelLabel={channelLabel}
      showSema={showSema}
      testId="welcome-replay"
    >
      <div className="sx-wel-replay">
        <h2 className="sx-wel-moment-title">This Is What a Newcomer Sees</h2>
        <p className="sx-wel-moment-line">The form to make an account goes here.</p>
        <Key width="full" data-testid="welcome-replay-back" onClick={onBack}>
          Back to Settings
        </Key>
      </div>
    </WelcomeStage>
  )
}
