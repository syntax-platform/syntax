import { useEffect, type CSSProperties, type KeyboardEvent } from 'react'
import { animate, m, useMotionValue, useTransform } from 'framer-motion'
import { TeacherAvatar } from '../student/TeacherAvatar'
import type { DemoTeacher } from '../student/demoData'
import { usePrefersReducedMotion } from '../ui/useMedia'
import { OfficialSeal } from './OfficialSeal'
import { HUE_BASE_HEX, type SyntaxHue } from './palette'
import { PixelSceneCanvas } from './PixelSceneCanvas'
import { SCENE_SKILLS, type SceneId } from './scenes'
import { useTilt } from './useTilt'
import './holoCard.css'

export interface HoloCardProps {
  scene: SceneId
  title: string
  subject: string
  hue: SyntaxHue
  dark: boolean
  /** Up to three facts from the lesson's maker, on the back. */
  facts: readonly string[]
  /** "Earned Thursday 12 Dec", on the back. */
  earnedDate?: string | null
  classLabel?: string | null
  teacher?: { name: string; avatar?: DemoTeacher['avatar'] } | null
  official?: { kind: 'syntax' | 'school'; schoolName?: string; schoolMark?: string } | null
  /** Every answer was right first time. */
  foil?: boolean
  /** The card being held: it leans, turns over and moves at full speed. The others beside it stay still. */
  hero?: boolean
  flipped?: boolean
  onClick?: () => void
}

/** A card for a finished lesson, with a real front and back. */
export function HoloCard({
  scene,
  title,
  subject,
  hue,
  dark,
  facts,
  earnedDate,
  classLabel,
  teacher,
  official,
  foil = false,
  hero = false,
  flipped = false,
  onClick,
}: HoloCardProps) {
  const reduced = usePrefersReducedMotion()
  const tilt = useTilt(hero ? 10 : 0)
  const turn = useMotionValue(flipped ? 180 : 0)
  // It lifts off the table as it turns, highest when it is edge on.
  const lift = useTransform(turn, at => 1 + Math.max(0, Math.sin((at * Math.PI) / 180)) * 0.05)
  const rotateY = useTransform(() => turn.get() + (turn.get() > 90 ? -1 : 1) * tilt.rotateY.get())
  const sheenX = useTransform(tilt.x, at => `${at * 28}%`)
  const sheenY = useTransform(tilt.y, at => `${at * 24}%`)
  const lamp = useTransform(tilt.near, at => at * 0.8)

  useEffect(() => {
    const to = flipped ? 180 : 0
    if (reduced) {
      turn.set(to)
      return
    }
    const turning = animate(turn, to, { type: 'spring', duration: 0.75, bounce: 0.22 })
    return () => turning.stop()
  }, [flipped, reduced, turn])

  const look = foil ? 'Foil' : 'Earned'
  const school = official?.kind === 'school' ? official.schoolName ?? 'Official School' : null
  const skills = SCENE_SKILLS[scene] ?? facts.slice(0, 2).map(fact => ({ name: fact, detail: '' }))
  const from = [classLabel, teacher?.name].filter(Boolean).join(' · ')
  const shine = foil && <m.div className="hc-sheen-layer" aria-hidden="true" style={{ x: sheenX, y: sheenY }} />
  const lamplight = <m.div className="hc-lamp-layer" aria-hidden="true" style={{ x: sheenX, y: sheenY, opacity: lamp }} />
  const edge = foil && hero && (
    <div className="hc-edge-shimmer" aria-hidden="true">
      <div className="hc-edge-beam" />
    </div>
  )

  return (
    <div
      className={`hc-shell is-unlocked ${foil ? 'is-look-foil' : 'is-look-earned'} ${hero ? 'is-hero' : 'is-compact'}`}
      data-look={foil ? 'foil' : 'earned'}
      data-flipped={flipped}
      style={{ '--course-l': HUE_BASE_HEX[hue].light, '--course-d': HUE_BASE_HEX[hue].dark } as CSSProperties}
      {...tilt.handlers}
      {...(onClick && {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (event: KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          onClick()
        },
      })}
      aria-label={onClick ? `${title}, ${look} card` : undefined}
    >
      <m.div className="hc-rotator" style={{ rotateX: tilt.rotateX, rotateY, scale: lift }}>
        <div className="hc-face hc-front" aria-hidden={flipped || undefined}>
          {edge}
          <div className="hc-face-clip">
            <div className="hc-card-body">
              {foil && <div className="hc-foil-etch" aria-hidden="true" />}
              <div className="hc-head">
                <span className="hc-title">{title}</span>
                {official ? (
                  <span className="hc-head-seal">
                    <OfficialSeal kind={official.kind} schoolName={official.schoolName} schoolMark={official.schoolMark} size={24} />
                  </span>
                ) : (
                  teacher?.avatar && (
                    <span className="hc-head-maker">
                      <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} />
                    </span>
                  )
                )}
              </div>
              <div className="hc-bezel">
                <div className="hc-window">
                  <PixelSceneCanvas scene={scene} hue={hue} dark={dark} foil={foil} still={!hero || flipped} priority={hero} light={tilt.light} />
                </div>
              </div>
              <div className="hc-meta-line">
                <span className="hc-meta-class">{classLabel ?? subject}</span>
                <span className="hc-meta-subject">{classLabel && classLabel !== subject ? subject : ''}</span>
              </div>
              <div className="hc-concepts">
                {skills.map((skill, at) => (
                  <div key={skill.name} className={at === 1 ? 'hc-concept is-sep' : 'hc-concept'}>
                    <span className="hc-concept-dot" aria-hidden="true" />
                    <div className="hc-concept-copy">
                      <div className="hc-concept-name">{skill.name}</div>
                      {skill.detail && <div className="hc-concept-desc">{skill.detail}</div>}
                    </div>
                  </div>
                ))}
              </div>
              <div className="hc-foot">
                <span className="hc-foot-tier">
                  {foil && <span className="hc-diamond" aria-hidden="true" />}
                  {look}
                </span>
                {official && <span className="hc-foot-official">{school ?? 'Official Syntax'}</span>}
              </div>
              {shine}
              {lamplight}
            </div>
          </div>
        </div>

        <div className="hc-face hc-back" data-testid="holo-card-back" aria-hidden={!flipped || undefined}>
          {edge}
          <div className="hc-face-clip">
            <div className="hc-back-body">
              <div className="hc-back-grid" aria-hidden="true" />
              <div className="hc-back-frame" aria-hidden="true" />
              {foil && <div className="hc-foil-etch" aria-hidden="true" />}
              <div className="hc-back-top">
                <span className="hc-back-brand-row">
                  <Emblem />
                  <span className="hc-back-brand">{school ?? 'Syntax'}</span>
                </span>
                <span className="hc-back-look-pill">{look}</span>
              </div>
              <div className="hc-back-title-block">
                <h3 className="hc-back-title">{title}</h3>
                <div className="hc-back-subject-rule">
                  <span className="hc-back-rule-line" aria-hidden="true" />
                  <span className="hc-back-subject-text">{subject}</span>
                  <span className="hc-back-rule-line" aria-hidden="true" />
                </div>
              </div>
              {facts.length > 0 && (
                <ol className="hc-back-facts" aria-label="Lesson facts">
                  {facts.slice(0, 3).map((fact, at) => (
                    <li key={fact} className="hc-back-fact">
                      <span className="hc-back-fact-num" aria-hidden="true">{at + 1}</span>
                      <span className="hc-back-fact-text">{fact}</span>
                    </li>
                  ))}
                </ol>
              )}
              <div className="hc-back-record">
                <div className="hc-back-record-meta">
                  {earnedDate && <span className="hc-back-date">{earnedDate}</span>}
                  {from && (
                    <span className="hc-back-attribution">
                      {teacher?.avatar && <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={22} className="hc-back-avatar" />}
                      <span className="hc-back-class-teacher">{from}</span>
                    </span>
                  )}
                </div>
                {official && (
                  <div className="hc-back-seal">
                    <OfficialSeal kind={official.kind} schoolName={official.schoolName} schoolMark={official.schoolMark} size={60} />
                  </div>
                )}
              </div>
              {shine}
              {lamplight}
            </div>
          </div>
        </div>
      </m.div>
    </div>
  )
}

function Emblem() {
  return (
    <svg className="hc-back-mark" width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <circle cx="10" cy="5.5" r="2.6" />
      <path d="M10 10.5C11.7 10.5 12.8 11.7 12.6 13.4C12.3 15.2 10.8 16.9 8.4 17.8C9.8 16.2 10.4 14.8 9.9 13.6C8.6 13.3 7.8 12.3 8 11.3C8.2 10.7 9 10.5 10 10.5Z" />
    </svg>
  )
}
