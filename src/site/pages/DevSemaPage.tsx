import { useEffect, useState } from 'react'
import { Sema, type SemaSkin } from '../sema/Sema'
import { CORE_MOODS, MIN_SEMA_SIZE, SEMA_TIERS, resolveArtPixelSize } from '../sema/pixel/tiers'
import './devSema.css'

type MotionView = 'both' | 'still' | 'animated'

const SKINS: { id: SemaSkin; label: string }[] = [
  { id: 'blueberry', label: 'Blueberry' },
  { id: 'cream', label: 'Cream' },
  { id: 'ink', label: 'Ink' },
]

const FACE_PREVIEW_SIZES = [24, 32, 42, 64, 96] as const

export function DevSemaPage() {
  const [motionView, setMotionView] = useState<MotionView>('both')
  const [skin, setSkin] = useState<SemaSkin>('blueberry')
  const [dpr, setDpr] = useState<number>(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  )

  useEffect(() => {
    const updateDpr = () => setDpr(window.devicePixelRatio || 1)
    window.addEventListener('resize', updateDpr)
    return () => window.removeEventListener('resize', updateDpr)
  }, [])

  const showStill = motionView === 'both' || motionView === 'still'
  const showAnimated = motionView === 'both' || motionView === 'animated'

  return (
    <section className="sx-dev-sema-page" data-testid="page-dev-sema">
      <header className="sx-island sx-dev-sema-header">
        <div className="sx-dev-sema-title-row">
          <div>
            <h1>Sema at every size</h1>
            <p className="sx-dev-sema-sub">
              Dev preview of all hand-tuned pixel tiers, core moods, still and animated views, and the face avatar mode.
              Minimum size is {MIN_SEMA_SIZE} CSS px. Current display ratio: {dpr}x.
            </p>
          </div>
          <div className="sx-dev-sema-controls">
            <div className="sx-dev-sema-control-group" role="group" aria-label="Motion mode">
              {(['both', 'still', 'animated'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  className={`sx-dev-sema-pill${motionView === mode ? ' is-active' : ''}`}
                  onClick={() => setMotionView(mode)}
                >
                  {mode === 'both' ? 'Still + Animated' : mode === 'still' ? 'Still' : 'Animated'}
                </button>
              ))}
            </div>
            <div className="sx-dev-sema-control-group" role="group" aria-label="Sema skin">
              {SKINS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  className={`sx-dev-sema-pill${skin === item.id ? ' is-active' : ''}`}
                  onClick={() => setSkin(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section className="sx-island sx-dev-sema-section" aria-label="Tier overview">
        <div className="sx-dev-sema-section-head">
          <h2>Size tiers side by side</h2>
          <span className="sx-dev-sema-meta">
            Sizes under {MIN_SEMA_SIZE} px clamp to {MIN_SEMA_SIZE} px.
          </span>
        </div>
        <div className="sx-dev-sema-tier-strip" data-testid="dev-sema-tier-strip">
          {SEMA_TIERS.map(tier => {
            const artPx = resolveArtPixelSize(tier.nominalSize, 'full')
            return (
              <div
                key={tier.id}
                className="sx-dev-sema-tier-card"
                data-testid={`dev-sema-tier-${tier.id}`}
              >
                <div className="sx-dev-sema-tier-label">{tier.nominalSize} px</div>
                <div className="sx-dev-sema-pair">
                  {showStill && (
                    <div className="sx-dev-sema-slot">
                      <Sema
                        size={tier.nominalSize}
                        skin={skin}
                        expression="neutral"
                        animationPaused={true}
                        followCursor={false}
                        decorative={true}
                      />
                      <span className="sx-dev-sema-slot-tag">Still</span>
                    </div>
                  )}
                  {showAnimated && (
                    <div className="sx-dev-sema-slot">
                      <Sema
                        size={tier.nominalSize}
                        skin={skin}
                        expression="neutral"
                        interactive={true}
                        followCursor={false}
                        ariaLabel={`Animated Sema at ${tier.nominalSize} px`}
                      />
                      <span className="sx-dev-sema-slot-tag">Live</span>
                    </div>
                  )}
                </div>
                <div className="sx-dev-sema-tier-specs">
                  <span>{artPx}px grid</span>
                  <span>{tier.faceStyle} face</span>
                  <span>{tier.animation} motion</span>
                </div>
              </div>
            )
          })}
          <div className="sx-dev-sema-tier-card sx-dev-sema-clamp-card" data-testid="dev-sema-clamp-demo">
            <div className="sx-dev-sema-tier-label">16 px clamp</div>
            <div className="sx-dev-sema-pair">
              <div className="sx-dev-sema-slot">
                <Sema
                  size={16}
                  skin={skin}
                  expression="neutral"
                  animationPaused={true}
                  followCursor={false}
                  decorative={true}
                />
                <span className="sx-dev-sema-slot-tag">Clamped to {MIN_SEMA_SIZE} px</span>
              </div>
            </div>
            <div className="sx-dev-sema-tier-specs">
              <span>Min {MIN_SEMA_SIZE} px</span>
            </div>
          </div>
        </div>
      </section>

      <section className="sx-island sx-dev-sema-section" aria-label="Mood matrix">
        <div className="sx-dev-sema-section-head">
          <h2>Every tier by mood</h2>
          <span className="sx-dev-sema-meta">
            Check angry/grumpy brows, sad brows, unimpressed lids, suspicious squint, and sleepy eyes at every tier.
          </span>
        </div>
        <div className="sx-dev-sema-matrix-wrap">
          <table className="sx-dev-sema-matrix" data-testid="dev-sema-mood-matrix">
            <thead>
              <tr>
                <th scope="col">Mood</th>
                {SEMA_TIERS.map(tier => (
                  <th key={tier.id} scope="col">
                    {tier.nominalSize} px
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CORE_MOODS.map(mood => (
                <tr key={mood} data-testid={`dev-sema-mood-${mood}`}>
                  <th scope="row" className="sx-dev-sema-mood-name">
                    {mood}
                  </th>
                  {SEMA_TIERS.map(tier => (
                    <td key={tier.id} className="sx-dev-sema-cell">
                      <div className="sx-dev-sema-cell-inner">
                        {showStill && (
                          <div className="sx-dev-sema-cell-item" title={`${mood} still (${tier.nominalSize} px)`}>
                            <Sema
                              size={tier.nominalSize}
                              skin={skin}
                              expression={mood}
                              animationPaused={true}
                              followCursor={false}
                              decorative={true}
                            />
                          </div>
                        )}
                        {showAnimated && (
                          <div className="sx-dev-sema-cell-item" title={`${mood} animated (${tier.nominalSize} px)`}>
                            <Sema
                              size={tier.nominalSize}
                              skin={skin}
                              expression={mood}
                              interactive={true}
                              followCursor={false}
                              ariaLabel={`${mood} Sema at ${tier.nominalSize} px`}
                            />
                          </div>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sx-island sx-dev-sema-section" aria-label="Face avatar variant">
        <div className="sx-dev-sema-section-head">
          <h2>Face avatar mode (draggable)</h2>
          <span className="sx-dev-sema-meta">
            Drag inside any circle to stretch Sema's face against the grey border.
          </span>
        </div>
        <div className="sx-dev-sema-face-strip" data-testid="dev-sema-face-strip">
          {FACE_PREVIEW_SIZES.map(sz => (
            <div key={sz} className="sx-dev-sema-face-card">
              <Sema
                variant="face"
                size={sz}
                skin={skin}
                expression="neutral"
                interactive={true}
                followCursor={false}
                ariaLabel={`Draggable Sema face at ${sz} px`}
              />
              <span className="sx-dev-sema-slot-tag">{sz} px</span>
            </div>
          ))}
          {(['happy', 'angry', 'sad', 'suspicious', 'sleepy'] as const).map(mood => (
            <div key={mood} className="sx-dev-sema-face-card">
              <Sema
                variant="face"
                size={42}
                skin={skin}
                expression={mood}
                interactive={true}
                followCursor={false}
                ariaLabel={`Draggable ${mood} Sema face`}
              />
              <span className="sx-dev-sema-slot-tag">42 px {mood}</span>
            </div>
          ))}
        </div>
      </section>
    </section>
  )
}
