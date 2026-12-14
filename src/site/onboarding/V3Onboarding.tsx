import { useCallback, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Minus, Plus, Search, Sparkles, Users, X } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { installOfficialCourseById, installStarterCourses, STARTER_COURSE_IDS } from '../v3/installCourse'
import { officialCourses } from '../courses'
import { useColorMode } from '../core/theme/colorMode'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { realCourses } from '../courses/realCourses'
import { logInfo } from '../core/log'
import { playSound } from '../core/sound'
import { Sema } from '../sema/Sema'
import { Key } from '../ui/key'
import {
  DEMO_FRIEND_INVITES,
  DEMO_SCHOOLS,
  classesForSchoolAndGrade,
  getDemoSchool,
  getDemoTeacher,
  type DemoSchool,
} from '../v3/demoData'
import { ModePreview } from '../v3/ModePreview'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'
import { completeOnboarding, type StudentMode } from '../v3/studentStore'
import { CircleJoin } from './CircleJoin'
import './v3Onboarding.css'

export type OnboardingStepParam =
  | 'scene-1'
  | 'scene-2'
  | 'scene-3'
  | 'mode'
  | 'school-search'
  | 'circle-join'
  | 'grade'
  | 'classes'
  | 'starters'
  | 'all-set'

export type OnboardingEntry =
  | { kind: 'general'; initialStep?: OnboardingStepParam | null }
  | { kind: 'school'; schoolId: string }
  | { kind: 'friend'; inviteId: string }

type GeneralStep = 'scenes' | 'mode' | 'school-search' | 'circle-join' | 'grade' | 'classes' | 'starters' | 'all-set'

export function parseOnboardingStepParam(raw: string | null): OnboardingStepParam | null {
  switch (raw) {
    case 'scene-1':
    case 'scene-2':
    case 'scene-3':
    case 'mode':
    case 'school-search':
    case 'circle-join':
    case 'grade':
    case 'classes':
    case 'starters':
    case 'all-set':
      return raw
    default:
      return null
  }
}

export interface V3OnboardingProps {
  entry: OnboardingEntry
  showSema?: boolean
  onFinished: (targetPath: string) => void
}

const STEP_EASE = [0.22, 1, 0.36, 1] as const

/**
 * Full-screen unified onboarding (EXPERIENCE.md section 4, owner redesign):
 * ONE full-viewport stage frame across every step and entry path, with a
 * consistent top bar (Back button at top-left, smooth progress track in center,
 * quiet Skip on right when relevant), a centered generous interactive stage,
 * and an anchored bottom action bar.
 */
export function V3Onboarding({ entry, showSema = true, onFinished }: V3OnboardingProps) {
  const reduced = Boolean(useReducedMotion())

  if (entry.kind === 'friend') {
    return (
      <FriendOnboardingPath
        inviteId={entry.inviteId}
        showSema={showSema}
        reduced={reduced}
        onFinished={onFinished}
      />
    )
  }

  const presetSchool = entry.kind === 'school' ? getDemoSchool(entry.schoolId) ?? DEMO_SCHOOLS[0]! : null
  const initialStep = entry.kind === 'general' ? entry.initialStep ?? null : null

  return (
    <MainOnboardingFlow
      presetSchool={presetSchool}
      initialStep={initialStep}
      showSema={showSema}
      reduced={reduced}
      onFinished={onFinished}
    />
  )
}

/* ============================================================================
   Shared Full-Screen Onboarding Frame (identical geometry across all paths)
   ============================================================================ */
function OnboardingFrame({
  pathKind,
  stepName,
  progress,
  showBack,
  onBack,
  rightAction,
  footer,
  onTouchStart,
  onTouchEnd,
  children,
}: {
  pathKind: 'general' | 'school' | 'friend'
  stepName: string
  progress: number
  showBack: boolean
  onBack?: () => void
  rightAction?: ReactNode
  footer?: ReactNode
  onTouchStart?: (e: TouchEvent<HTMLDivElement>) => void
  onTouchEnd?: (e: TouchEvent<HTMLDivElement>) => void
  children: ReactNode
}) {
  return (
    <div
      className="sx-ob-root"
      data-testid="v3-onboarding"
      data-path={pathKind}
      data-step={stepName}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="sx-ob-ambient" aria-hidden="true" />
      <div className="sx-ob-frame">
        <header className="sx-ob-top">
          <div className="sx-ob-top-left">
            {showBack && onBack ? (
              <Key tone="quiet" size="small" width="words" data-testid="onboarding-back" onClick={onBack}>
                <ArrowLeft size={16} strokeWidth={2.3} aria-hidden="true" />
                Back
              </Key>
            ) : (
              <span className="sx-ob-brand">Syntax</span>
            )}
          </div>

          <div className="sx-ob-progress-wrap" aria-hidden="true">
            <div className="sx-ob-progress-track">
              <span
                className="sx-ob-progress-fill"
                style={{ transform: `scaleX(${Math.max(0.06, Math.min(1, progress))})` }}
              />
            </div>
          </div>

          <div className="sx-ob-top-right">
            {rightAction ?? <span className="sx-ob-top-spacer" aria-hidden="true" />}
          </div>
        </header>

        <main className="sx-ob-main">{children}</main>

        <footer className="sx-ob-bar">
          <div className="sx-ob-bar-inner">{footer}</div>
        </footer>
      </div>
    </div>
  )
}

function StepHeading({
  showSema,
  semaMood,
  reduced,
  kicker,
  title,
  subtitle,
  centered = false,
}: {
  showSema: boolean
  semaMood: 'happy' | 'curious' | 'excited'
  reduced: boolean
  kicker?: string
  title: string
  subtitle?: string
  centered?: boolean
}) {
  return (
    <div className={`sx-ob-head${centered ? ' is-centered' : ''}`}>
      {showSema && (
        <div className="sx-ob-head-sema" aria-hidden="true">
          <Sema
            variant="full"
            size={centered ? 132 : 92}
            state={semaMood === 'excited' ? 'celebrate' : 'idle'}
            expression={semaMood}
            shape="classic"
            skin="blueberry"
            showTail={true}
            interactive={false}
            followCursor={false}
            animationPaused={reduced}
            decorative={true}
          />
        </div>
      )}
      <div className="sx-ob-head-copy">
        {kicker && <p className="sx-ob-kicker">{kicker}</p>}
        <h1 className="sx-ob-title">{title}</h1>
        {subtitle && <p className="sx-ob-sub">{subtitle}</p>}
      </div>
    </div>
  )
}

/* ============================================================================
   Friend Path (#/invite/friend-a) inside the exact same full-screen frame
   ============================================================================ */
function FriendOnboardingPath({
  inviteId,
  showSema,
  reduced,
  onFinished,
}: {
  inviteId: string
  showSema: boolean
  reduced: boolean
  onFinished: (targetPath: string) => void
}) {
  const { resolved } = useColorMode()
  const invite = DEMO_FRIEND_INVITES[inviteId] ?? DEMO_FRIEND_INVITES['friend-a']!
  const friend = getDemoTeacher(invite.friendId)
  const doc = realCourses().get(invite.courseId)
  const firstLessonId = doc?.lessons[0]?.id ?? null

  const startSharedCourse = () => {
    installOfficialCourseById(invite.courseId)
    completeOnboarding({ mode: 'solo' })
    logInfo('welcome', 'onboarding.friend_started', 'Started friend-shared lessons.', {
      inviteId: invite.id,
      courseId: invite.courseId,
    })
    onFinished(
      firstLessonId
        ? `/course/${encodeURIComponent(invite.courseId)}/lesson/${encodeURIComponent(firstLessonId)}`
        : `/course/${encodeURIComponent(invite.courseId)}`,
    )
  }

  const goHome = () => {
    installOfficialCourseById(invite.courseId)
    completeOnboarding({ mode: 'solo' })
    onFinished('/')
  }

  return (
    <OnboardingFrame
      pathKind="friend"
      stepName="friend"
      progress={0.85}
      showBack={false}
      rightAction={
        <Key tone="quiet" size="small" width="words" data-testid="onboarding-skip" onClick={goHome}>
          Go to Home
        </Key>
      }
      footer={
        <Key width="set" data-testid="onboarding-friend-start" onClick={startSharedCourse}>
          Start First Lesson
          <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
        </Key>
      }
    >
      <m.section
        className="sx-ob-stage is-centered"
        initial={reduced ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.28, ease: STEP_EASE }}
      >
        <div className="sx-ob-friend-card">
          <div className="sx-ob-friend-who">
            <TeacherAvatar avatar={friend.avatar} name={friend.name} size={64} />
            <div className="sx-ob-friend-who-text">
              <p className="sx-ob-kicker">Invited by {friend.name}</p>
              <h1 className="sx-ob-title">{friend.name} Shared a Lesson Set</h1>
              <p className="sx-ob-sub">&ldquo;{invite.note}&rdquo;</p>
            </div>
            {showSema && (
              <div className="sx-ob-friend-sema" aria-hidden="true">
                <Sema
                  variant="full"
                  size={70}
                  state="idle"
                  expression="happy"
                  shape="classic"
                  skin="blueberry"
                  showTail={true}
                  interactive={false}
                  followCursor={false}
                  animationPaused={reduced}
                  decorative={true}
                />
              </div>
            )}
          </div>

          <div className="sx-ob-friend-course">
            <div className="sx-ob-friend-art" aria-hidden="true">
              <PixelSceneCanvas
                scene={sceneIdForCourse(invite.courseId)}
                hue="emerald"
                dark={resolved === 'dark'}
                staticOnly={true}
                className="sx-ob-starter-canvas"
              />
            </div>
            <div className="sx-ob-friend-course-copy">
              <span className="sx-ob-friend-course-badge">{doc?.subject ?? 'Computing'}</span>
              <h2 className="sx-ob-friend-course-name">{doc?.name ?? 'Circuits That Decide'}</h2>
              <p className="sx-ob-friend-course-meta">
                {doc ? `${doc.lessons.length} Interactive Lessons · Ready to Start` : 'Ready to Start'}
              </p>
            </div>
          </div>
        </div>
      </m.section>
    </OnboardingFrame>
  )
}

/* ============================================================================
   General Path and School Path (#/join/study-academy)
   ============================================================================ */
function MainOnboardingFlow({
  presetSchool,
  initialStep,
  showSema,
  reduced,
  onFinished,
}: {
  presetSchool: DemoSchool | null
  initialStep: OnboardingStepParam | null
  showSema: boolean
  reduced: boolean
  onFinished: (targetPath: string) => void
}) {
  const defaultDemoSchool = DEMO_SCHOOLS[0]!
  const needsSchoolContext =
    initialStep === 'circle-join' ||
    initialStep === 'grade' ||
    initialStep === 'classes' ||
    initialStep === 'starters' ||
    initialStep === 'all-set'

  const [step, setStep] = useState<GeneralStep>(() => {
    if (presetSchool) return 'circle-join'
    if (!initialStep || initialStep === 'scene-1' || initialStep === 'scene-2' || initialStep === 'scene-3') {
      return 'scenes'
    }
    return initialStep
  })
  const [sceneIdx, setSceneIdx] = useState(() => {
    if (initialStep === 'scene-2') return 1
    if (initialStep === 'scene-3') return 2
    return 0
  })
  const [direction, setDirection] = useState<1 | -1>(1)
  const [selectedMode, setSelectedMode] = useState<StudentMode | null>(() => {
    if (presetSchool || needsSchoolContext || initialStep === 'school-search') return 'school'
    return null
  })
  const [schoolQuery, setSchoolQuery] = useState('')
  const [selectedSchool, setSelectedSchool] = useState<DemoSchool | null>(() => {
    if (presetSchool) return presetSchool
    if (needsSchoolContext) return defaultDemoSchool
    return null
  })
  const [selectedGrade, setSelectedGrade] = useState<string | null>(() => {
    if (initialStep === 'classes' || initialStep === 'starters' || initialStep === 'all-set') {
      return 'Grade 10'
    }
    return null
  })
  const [selectedClasses, setSelectedClasses] = useState<string[]>(() => {
    if (initialStep === 'classes' || initialStep === 'starters' || initialStep === 'all-set') {
      return classesForSchoolAndGrade(defaultDemoSchool.id, 'Grade 10')
        .filter(c => c.standing === 'official')
        .map(c => c.id)
    }
    return []
  })
  const [semaMood, setSemaMood] = useState<'happy' | 'curious' | 'excited'>('happy')
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  const goForwardTo = useCallback((next: GeneralStep) => {
    setDirection(1)
    setStep(next)
  }, [])

  const matchingSchools = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase()
    if (!q) return DEMO_SCHOOLS
    return DEMO_SCHOOLS.filter(
      s => s.name.toLowerCase().includes(q) || s.town.toLowerCase().includes(q),
    )
  }, [schoolQuery])

  const availableClasses = useMemo(() => {
    if (!selectedSchool) return []
    return classesForSchoolAndGrade(selectedSchool.id, selectedGrade ?? undefined)
  }, [selectedSchool, selectedGrade])

  const finishGeneral = useCallback(
    (overrideMode?: StudentMode) => {
      const mode: StudentMode = overrideMode ?? selectedMode ?? 'solo'
      completeOnboarding({
        mode,
        schoolId: mode === 'school' ? selectedSchool?.id ?? null : null,
        grade: mode === 'school' ? selectedGrade ?? 'Grade 10' : null,
        classIds: mode === 'school' ? selectedClasses : [],
      })
      logInfo('welcome', 'onboarding.completed', 'Completed v3 onboarding.', {
        mode,
        schoolId: selectedSchool?.id ?? null,
        classCount: selectedClasses.length,
      })
      onFinished('/')
    },
    [selectedMode, selectedSchool, selectedGrade, selectedClasses, onFinished],
  )

  const goBack = useCallback(() => {
    setDirection(-1)
    if (step === 'scenes') {
      if (sceneIdx > 0) setSceneIdx(i => i - 1)
      return
    }
    if (step === 'mode') {
      setStep('scenes')
      setSceneIdx(2)
      return
    }
    if (step === 'school-search') {
      setStep('mode')
      return
    }
    if (step === 'circle-join') {
      if (presetSchool) return
      setStep('school-search')
      return
    }
    if (step === 'grade') {
      if (presetSchool) return
      setStep('school-search')
      return
    }
    if (step === 'classes') {
      setStep('grade')
      return
    }
    if (step === 'starters') {
      if (selectedMode === 'school') setStep('classes')
      else setStep('mode')
      return
    }
    if (step === 'all-set') setStep('starters')
  }, [step, sceneIdx, presetSchool, selectedMode])

  const handleNextScene = useCallback(() => {
    setDirection(1)
    if (sceneIdx < 2) {
      setSceneIdx(i => i + 1)
      setSemaMood('happy')
    } else {
      setStep('mode')
      setSemaMood('curious')
    }
  }, [sceneIdx])

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    if (!t) return
    if (e.target instanceof Element && e.target.closest('input, [data-no-swipe="true"]')) return
    touchStartRef.current = { x: t.clientX, y: t.clientY }
  }

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current
    touchStartRef.current = null
    const t = e.changedTouches[0]
    if (!start || !t) return
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    if (dx < 0 && step === 'scenes') handleNextScene()
    else if (dx > 0) goBack()
  }

  const canShowBack =
    (step === 'scenes' && sceneIdx > 0) ||
    step === 'mode' ||
    step === 'school-search' ||
    (step === 'circle-join' && !presetSchool) ||
    (step === 'grade' && !presetSchool) ||
    step === 'classes' ||
    step === 'starters' ||
    step === 'all-set'

  const toggleClass = (id: string) => {
    setSelectedClasses(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const progress = useMemo(() => {
    if (presetSchool) {
      const order: GeneralStep[] = ['circle-join', 'grade', 'classes', 'starters', 'all-set']
      const idx = Math.max(0, order.indexOf(step))
      return (idx + 1) / order.length
    }
    if (step === 'scenes') return (sceneIdx + 1) / 9
    if (step === 'mode') return 4 / 9
    if (step === 'school-search') return 5 / 9
    if (step === 'circle-join') return 5.5 / 9
    if (step === 'grade') return 6 / 9
    if (step === 'classes') return 7 / 9
    if (step === 'starters') return 8 / 9
    return 1
  }, [presetSchool, step, sceneIdx])

  const slideMotion = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, x: direction * 34 },
    animate: { opacity: 1, x: 0 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, x: direction * -34 },
    transition: { duration: reduced ? 0.08 : 0.26, ease: STEP_EASE },
  }

  const footer = useMemo(() => {
    if (step === 'scenes') {
      return (
        <div className="sx-ob-bar-row">
          <div className="sx-ob-dots" role="tablist" aria-label={`Scene ${sceneIdx + 1} of 3`}>
            {[0, 1, 2].map(i => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === sceneIdx}
                aria-label={`Scene ${i + 1}`}
                className={`sx-ob-dot${i === sceneIdx ? ' is-active' : ''}`}
                onClick={() => {
                  setDirection(i >= sceneIdx ? 1 : -1)
                  setSceneIdx(i)
                }}
              />
            ))}
          </div>
          <Key width="set" data-testid="onboarding-next" onClick={handleNextScene}>
            {sceneIdx === 2 ? 'Get Started' : 'Next'}
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'mode') {
      return (
        <div className="sx-ob-bar-row">
          <p className="sx-ob-quiet-note">You can change this any time in Settings.</p>
          <Key
            width="set"
            waiting={!selectedMode}
            data-testid="onboarding-mode-continue"
            onClick={() => {
              if (!selectedMode) return
              if (selectedMode === 'solo') goForwardTo('starters')
              else goForwardTo('school-search')
            }}
          >
            Continue
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'school-search') {
      return (
        <div className="sx-ob-bar-row">
          <p className="sx-ob-quiet-note">Pick your school above to connect.</p>
          <Key
            tone="quiet"
            size="small"
            width="words"
            onClick={() => {
              setSelectedMode('solo')
              goForwardTo('starters')
            }}
          >
            Learn On My Own Instead
          </Key>
        </div>
      )
    }

    if (step === 'circle-join') {
      return <p className="sx-ob-quiet-note">Connecting your school...</p>
    }

    if (step === 'grade') {
      return <p className="sx-ob-quiet-note">Pick your grade above to see your classes.</p>
    }

    if (step === 'classes') {
      return (
        <div className="sx-ob-bar-row">
          <p className="sx-ob-quiet-note">
            {selectedClasses.length === 0
              ? 'Select the classes you are in'
              : selectedClasses.length === 1
                ? '1 class selected'
                : `${selectedClasses.length} classes selected`}
          </p>
          <Key width="set" data-testid="onboarding-classes-done" onClick={() => goForwardTo('starters')}>
            Done
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'starters') {
      return (
        <div className="sx-ob-bar-pair">
          <Key
            width="set"
            tone="quiet"
            data-testid="onboarding-starters-skip"
            onClick={() => {
              logInfo('welcome', 'onboarding.starters_skipped', 'Skipped the starter lessons.')
              goForwardTo('all-set')
            }}
          >
            Not Now
          </Key>
          <Key
            width="set"
            data-testid="onboarding-starters-add"
            onClick={() => {
              installStarterCourses()
              goForwardTo('all-set')
            }}
          >
            Add Starter Lessons
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    return (
      <Key width="set" data-testid="onboarding-finish" onClick={() => finishGeneral()}>
        Start Learning
        <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
      </Key>
    )
  }, [step, sceneIdx, selectedMode, selectedClasses.length, handleNextScene, goForwardTo, finishGeneral])

  return (
    <OnboardingFrame
      pathKind={presetSchool ? 'school' : 'general'}
      stepName={step}
      progress={progress}
      showBack={canShowBack}
      onBack={goBack}
      rightAction={
        step === 'scenes' ? (
          <Key
            tone="quiet"
            size="small"
            width="words"
            data-testid="onboarding-skip"
            onClick={() => goForwardTo('mode')}
          >
            Skip
          </Key>
        ) : undefined
      }
      footer={footer}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait" initial={false}>
        {step === 'scenes' && (
          <m.section
            key={`scene-${sceneIdx}`}
            className="sx-ob-stage"
            data-testid={`onboarding-scene-${sceneIdx}`}
            {...slideMotion}
          >
            <div className="sx-ob-scene-layout">
              <div className="sx-ob-scene-canvas">
                {sceneIdx === 0 && <SceneDragGraph onInteract={() => setSemaMood('excited')} />}
                {sceneIdx === 1 && <SceneCheckThinking onCorrect={() => setSemaMood('excited')} />}
                {sceneIdx === 2 && <SceneEarnCard reduced={reduced} onFlip={() => setSemaMood('excited')} />}
              </div>
              <div className="sx-ob-scene-copy">
                {showSema && (
                  <div className="sx-ob-sema-side" aria-hidden="true">
                    <Sema
                      variant="full"
                      size={124}
                      state={semaMood === 'excited' ? 'celebrate' : 'idle'}
                      expression={semaMood}
                      shape="classic"
                      skin="blueberry"
                      showTail={true}
                      interactive={false}
                      followCursor={false}
                      animationPaused={reduced}
                      decorative={true}
                    />
                  </div>
                )}
                <p className="sx-ob-kicker">Welcome to Syntax</p>
                <h1 className="sx-ob-title">
                  {sceneIdx === 0
                    ? 'Move It and See'
                    : sceneIdx === 1
                      ? 'Work It Out Yourself'
                      : 'Earn Your Cards'}
                </h1>
                <p className="sx-ob-sub">
                  {sceneIdx === 0
                    ? 'Drag the point and watch the line answer back right away.'
                    : sceneIdx === 1
                      ? 'Try an answer, see why it works, and keep moving.'
                      : 'Finish a set of lessons and collect its pixel art card.'}
                </p>
              </div>
            </div>
          </m.section>
        )}

        {step === 'mode' && (
          <m.section
            key="mode"
            className="sx-ob-stage"
            data-testid="onboarding-mode"
            {...slideMotion}
          >
            <StepHeading
              showSema={showSema}
              semaMood={selectedMode ? 'happy' : 'curious'}
              reduced={reduced}
              kicker="Your Setup"
              title="How Do You Want to Learn?"
              subtitle="Pick the setup that fits your day."
            />

            <div className="sx-ob-mode-grid" role="radiogroup" aria-label="Learning Mode">
              <button
                type="button"
                role="radio"
                aria-checked={selectedMode === 'school'}
                className="sx-key-choice sx-ob-mode-tile"
                data-layout="tile"
                data-testid="onboarding-mode-school"
                onClick={() => setSelectedMode('school')}
              >
                <ModePreview mode="school" />
                <div className="sx-ob-mode-copy">
                  <span className="sx-ob-mode-name">With My School</span>
                  <span className="sx-ob-mode-desc">Your school&apos;s tab, classes, and teachers in one place.</span>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={selectedMode === 'solo'}
                className="sx-key-choice sx-ob-mode-tile"
                data-layout="tile"
                data-testid="onboarding-mode-solo"
                onClick={() => setSelectedMode('solo')}
              >
                <ModePreview mode="solo" />
                <div className="sx-ob-mode-copy">
                  <span className="sx-ob-mode-name">On My Own</span>
                  <span className="sx-ob-mode-desc">Your Library shelves, learning at your own pace.</span>
                </div>
              </button>
            </div>
          </m.section>
        )}

        {step === 'school-search' && (
          <m.section
            key="school-search"
            className="sx-ob-stage"
            data-testid="onboarding-school-search"
            {...slideMotion}
          >
            <StepHeading
              showSema={showSema}
              semaMood="happy"
              reduced={reduced}
              kicker="With My School"
              title="Join Your School"
              subtitle="Search by school name or town."
            />

            <label className="sx-ob-search-box">
              <Search size={20} strokeWidth={2.2} className="sx-ob-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="sx-ob-search-input"
                placeholder="Find Your School"
                aria-label="Find Your School"
                data-testid="onboarding-school-input"
                value={schoolQuery}
                onChange={e => setSchoolQuery(e.target.value)}
              />
              {schoolQuery && (
                <button
                  type="button"
                  className="sx-ob-search-clear"
                  aria-label="Clear Search"
                  onClick={() => setSchoolQuery('')}
                >
                  <X size={16} strokeWidth={2.3} aria-hidden="true" />
                </button>
              )}
            </label>

            {matchingSchools.length > 0 ? (
              <div className="sx-ob-school-grid">
                {matchingSchools.map(school => {
                  const pair = COURSE_HUE_LINE_COLORS[school.colour]
                  return (
                    <button
                      key={school.id}
                      type="button"
                      className="sx-key-choice sx-ob-school-btn"
                      data-layout="tile"
                      data-testid={`onboarding-school-${school.id}`}
                      style={{
                        ['--school-light' as string]: pair.light,
                        ['--school-dark' as string]: pair.dark,
                      }}
                      onClick={() => {
                        setSelectedSchool(school)
                        setSelectedMode('school')
                        goForwardTo('circle-join')
                      }}
                    >
                      <span className="sx-ob-school-mark">
                        <SchoolCrest school={school} size={42} />
                      </span>
                      <span className="sx-ob-school-name">{school.name}</span>
                      <span className="sx-ob-school-town">{school.town} · {school.grades[0]} to {school.grades[school.grades.length - 1]}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="sx-ob-not-found" data-testid="onboarding-school-not-found">
                <p className="sx-ob-sub">Can&apos;t find it? Ask your teacher for your class link.</p>
                <Key
                  tone="quiet"
                  size="small"
                  width="words"
                  data-testid="onboarding-learn-own"
                  onClick={() => {
                    setSelectedMode('solo')
                    goForwardTo('starters')
                  }}
                >
                  Learn On My Own Instead
                </Key>
              </div>
            )}
          </m.section>
        )}

        {step === 'circle-join' && selectedSchool && (
          <m.section
            key="circle-join"
            className="sx-ob-stage is-centered"
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.24, ease: STEP_EASE }}
          >
            <CircleJoin
              school={selectedSchool}
              showSema={showSema}
              onDone={() => goForwardTo('grade')}
            />
          </m.section>
        )}

        {step === 'grade' && selectedSchool && (
          <m.section
            key="grade"
            className="sx-ob-stage"
            data-testid="onboarding-grade"
            {...slideMotion}
          >
            <StepHeading
              showSema={showSema}
              semaMood="happy"
              reduced={reduced}
              kicker={selectedSchool.name}
              title="Your Grade"
              subtitle="Pick your grade so we show the right classes."
            />

            <div className="sx-ob-grade-row">
              {selectedSchool.grades.map(grade => {
                const num = grade.replace(/^Grade\s+/i, '')
                const hasNum = num !== grade && /^\d+$/.test(num)
                return (
                  <button
                    key={grade}
                    type="button"
                    className="sx-key-choice sx-ob-grade-btn"
                    data-layout="tile"
                    aria-pressed={selectedGrade === grade}
                    aria-label={grade}
                    data-testid={`onboarding-grade-${grade.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => {
                      setSelectedGrade(grade)
                      const defaultOfficial = classesForSchoolAndGrade(selectedSchool.id, grade)
                        .filter(c => c.standing === 'official')
                        .map(c => c.id)
                      setSelectedClasses(defaultOfficial)
                      goForwardTo('classes')
                    }}
                  >
                    {hasNum ? (
                      <>
                        <span className="sx-ob-grade-kicker">Grade</span>
                        <span className="sx-ob-grade-num">{num}</span>
                      </>
                    ) : (
                      grade
                    )}
                  </button>
                )
              })}
            </div>
          </m.section>
        )}

        {step === 'classes' && selectedSchool && (
          <m.section
            key="classes"
            className="sx-ob-stage"
            data-testid="onboarding-classes"
            {...slideMotion}
          >
            <StepHeading
              showSema={showSema}
              semaMood="happy"
              reduced={reduced}
              kicker={`${selectedSchool.name}${selectedGrade ? ` · ${selectedGrade}` : ''}`}
              title="Your Classes"
              subtitle="Official classes come first. Tick the ones on your schedule."
            />

            <div className="sx-ob-class-list">
              {availableClasses.map(cls => {
                const teacher = getDemoTeacher(cls.teacherId)
                const checked = selectedClasses.includes(cls.id)
                const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                return (
                  <button
                    key={cls.id}
                    type="button"
                    className="sx-key-choice sx-ob-class-btn"
                    aria-pressed={checked}
                    data-testid={`onboarding-class-${cls.id}`}
                    style={{
                      ['--cls-light' as string]: pair.light,
                      ['--cls-dark' as string]: pair.dark,
                    }}
                    onClick={() => toggleClass(cls.id)}
                  >
                    <span className="sx-ob-class-swatch" aria-hidden="true" />
                    <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={48} />
                    <span className="sx-ob-class-text">
                      <span className="sx-ob-class-name-row">
                        <span className="sx-ob-class-name">{cls.name}</span>
                        {cls.standing === 'official' ? (
                          <span
                            className="sx-ob-standing is-official"
                            title={`Official. Made by ${teacher.name}.`}
                            aria-label="Official"
                          >
                            <Check size={12} strokeWidth={3} aria-hidden="true" />
                          </span>
                        ) : (
                          <span
                            className="sx-ob-standing is-community"
                            title={`Unofficial. Made by ${cls.creatorName ?? 'Student A'}.`}
                            aria-label="Community"
                          >
                            <Users size={12} strokeWidth={2.4} aria-hidden="true" />
                          </span>
                        )}
                      </span>
                      <span className="sx-ob-class-teacher">{teacher.name}</span>
                    </span>
                    <span className={`sx-ob-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
                      {checked && <Check size={15} strokeWidth={3} />}
                    </span>
                  </button>
                )
              })}
            </div>
          </m.section>
        )}

        {step === 'starters' && (
          <m.section
            key="starters"
            className="sx-ob-stage"
            data-testid="onboarding-starters"
            {...slideMotion}
          >
            <StepHeading
              showSema={showSema}
              semaMood="happy"
              reduced={reduced}
              kicker="Starter Lessons"
              title="Start With a Few Lessons?"
              subtitle="Three short sets of lessons to begin with. You can manage them any time in Settings."
            />

            <StarterList />
          </m.section>
        )}

        {step === 'all-set' && (
          <m.section
            key="all-set"
            className="sx-ob-stage is-centered"
            data-testid="onboarding-all-set"
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0.08 : 0.28, ease: STEP_EASE }}
          >
            <StepHeading
              showSema={showSema}
              semaMood="excited"
              reduced={reduced}
              centered={true}
              kicker="Ready to Go"
              title="All Set"
              subtitle={
                selectedMode === 'school' && selectedSchool
                  ? `${selectedSchool.name} is on your tab bar and ready for today.`
                  : 'Your Library is ready whenever you want to add lessons.'
              }
            />

            <m.div
              className="sx-ob-tabbar-demo"
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.36, delay: reduced ? 0 : 0.12 }}
            >
              <div className="sx-ob-tabbar-pill">
                <span className="sx-ob-titem is-active">Home</span>
                {selectedMode === 'school' && selectedSchool ? (
                  <span className="sx-ob-titem">
                    <SchoolCrest school={selectedSchool} size={15} />
                    {selectedSchool.name}
                  </span>
                ) : (
                  <span className="sx-ob-titem">Library</span>
                )}
              </div>
              {selectedMode === 'school' && <span className="sx-ob-others-bubble">Others</span>}
            </m.div>
          </m.section>
        )}
      </AnimatePresence>
    </OnboardingFrame>
  )
}

/** The starter lessons, each with its real pixel scene, subject, and lesson count. */
function StarterList() {
  const { resolved } = useColorMode()
  const courses = STARTER_COURSE_IDS.map(id => officialCourses().find(c => c.id === id)).filter(c => c !== undefined)
  return (
    <ul className="sx-ob-starters" aria-label="Starter Lessons">
      {courses.map(course => (
        <li key={course.id} className="sx-ob-starter" data-testid={`onboarding-starter-${course.id}`}>
          <span className="sx-ob-starter-thumb" aria-hidden="true">
            <PixelSceneCanvas
              scene={sceneIdForCourse(course.id)}
              hue={course.cover.hue as SyntaxHue}
              dark={resolved === 'dark'}
              staticOnly={true}
              className="sx-ob-starter-canvas"
            />
          </span>
          <span className="sx-ob-starter-copy">
            <span className="sx-ob-starter-name">{course.name}</span>
            <span className="sx-ob-starter-subject">
              {course.subject} · {course.lessons.length} Lessons
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/* ============================================================================
   Scene 1: Interactive Draggable Graph ("Move It and See")
   ============================================================================ */
function SceneDragGraph({ onInteract }: { onInteract: () => void }) {
  const [slope, setSlope] = useState(1.2)
  const svgRef = useRef<SVGSVGElement>(null)
  const draggingRef = useRef(false)

  const setClampedSlope = (val: number) => {
    const next = Math.max(-2, Math.min(2.2, Math.round(val * 5) / 5))
    setSlope(next)
    onInteract()
  }

  const updateFromClientY = (clientY: number) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const relY = (clientY - rect.top) / rect.height
    const mathY = (0.5 - relY) * 4.5
    setClampedSlope(mathY)
  }

  const x1 = 24
  const x2 = 296
  const y1 = 110 + slope * 48
  const y2 = 110 - slope * 48
  const handleX = 230
  const handleY = 110 - slope * 26

  return (
    <div className="sx-ob-demo-card" data-no-swipe="true">
      <div className="sx-ob-demo-top">
        <span className="sx-ob-demo-chip">y = {slope.toFixed(1)}x</span>
        <div className="sx-ob-graph-nudge">
          <button
            type="button"
            className="sx-key-tool sx-ob-nudge-btn"
            aria-label="Decrease Slope"
            onClick={() => setClampedSlope(slope - 0.4)}
          >
            <span><Minus size={14} strokeWidth={2.5} aria-hidden="true" /></span>
          </button>
          <button
            type="button"
            className="sx-key-tool sx-ob-nudge-btn"
            aria-label="Increase Slope"
            onClick={() => setClampedSlope(slope + 0.4)}
          >
            <span><Plus size={14} strokeWidth={2.5} aria-hidden="true" /></span>
          </button>
        </div>
      </div>
      <svg
        ref={svgRef}
        className="sx-ob-graph-svg"
        viewBox="0 0 320 220"
        onPointerDown={e => {
          draggingRef.current = true
          ;(e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId)
          updateFromClientY(e.clientY)
        }}
        onPointerMove={e => {
          if (!draggingRef.current) return
          updateFromClientY(e.clientY)
        }}
        onPointerUp={() => {
          draggingRef.current = false
        }}
      >
        {[44, 77, 110, 143, 176].map(y => (
          <line key={y} x1="20" y1={y} x2="300" y2={y} className="sx-ob-grid-line" />
        ))}
        {[70, 115, 160, 205, 250].map(x => (
          <line key={x} x1={x} y1="20" x2={x} y2="200" className="sx-ob-grid-line" />
        ))}
        <line x1="20" y1="110" x2="300" y2="110" className="sx-ob-axis" />
        <line x1="160" y1="20" x2="160" y2="200" className="sx-ob-axis" />
        <line x1={x1} y1={y1} x2={x2} y2={y2} className="sx-ob-slope-line" />
        <circle cx="160" cy="110" r="5" className="sx-ob-origin-dot" />
        <circle cx={handleX} cy={handleY} r="16" className="sx-ob-handle-halo" />
        <circle cx={handleX} cy={handleY} r="9" className="sx-ob-handle-dot" />
      </svg>
      <span className="sx-ob-demo-hint">Drag the dot up or down to tilt the line.</span>
    </div>
  )
}

/* ============================================================================
   Scene 2: Live Question Checking Thinking ("Work It Out Yourself")
   ============================================================================ */
function SceneCheckThinking({ onCorrect }: { onCorrect: () => void }) {
  const [picked, setPicked] = useState<number | null>(null)
  const choices = [
    { value: 6, label: '6' },
    { value: 8, label: '8' },
    { value: 12, label: '12' },
  ] as const

  const pick = (val: number) => {
    setPicked(val)
    if (val === 8) {
      playSound('correct')
      onCorrect()
    }
  }

  return (
    <div className="sx-ob-demo-card">
      <div className="sx-ob-demo-top">
        <span className="sx-ob-demo-chip">Try One</span>
        <span className="sx-ob-demo-hint">2 x 2 x 2</span>
      </div>
      <svg className="sx-ob-fork-svg" viewBox="0 0 300 72" aria-hidden="true">
        <line x1="26" y1="36" x2="102" y2="18" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        <line x1="26" y1="36" x2="102" y2="54" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        <line x1="102" y1="18" x2="184" y2="10" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        <line x1="102" y1="18" x2="184" y2="26" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        <line x1="102" y1="54" x2="184" y2="46" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        <line x1="102" y1="54" x2="184" y2="62" className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
        {[10, 26, 46, 62].map(y => (
          <g key={y}>
            <line x1="184" y1={y} x2="274" y2={y - 4} className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
            <line x1="184" y1={y} x2="274" y2={y + 4} className={`sx-ob-fork-edge${picked === 8 ? ' is-lit' : ''}`} />
            <circle cx="274" cy={y - 4} r="3.5" className={`sx-ob-fork-node${picked === 8 ? ' is-lit' : ''}`} />
            <circle cx="274" cy={y + 4} r="3.5" className={`sx-ob-fork-node${picked === 8 ? ' is-lit' : ''}`} />
          </g>
        ))}
        <circle cx="26" cy="36" r="5" className="sx-ob-origin-dot" />
      </svg>
      <p className="sx-ob-q-prompt">
        Two gates each let you pick <strong>2</strong> paths, then one final fork has <strong>2</strong> more. How many routes in all?
      </p>
      <div className="sx-ob-q-choices">
        {choices.map(c => {
          const isRight = picked === c.value && c.value === 8
          const isWrong = picked === c.value && c.value !== 8
          return (
            <button
              key={c.value}
              type="button"
              className="sx-key-choice sx-ob-q-btn"
              data-state={isRight ? 'right' : isWrong ? 'wrong' : undefined}
              onClick={() => pick(c.value)}
            >
              {c.label}
            </button>
          )
        })}
      </div>
      <p className="sx-ob-q-feedback" role="status">
        {picked === 8
          ? 'Right: 2 x 2 x 2 = 8 routes.'
          : picked !== null
            ? 'Not quite: each choice doubles the routes before it.'
            : 'Pick a number to check your thinking.'}
      </p>
    </div>
  )
}

/* ============================================================================
   Scene 3: Real Pixel Collector Card ("Earn Your Cards")
   ============================================================================ */
function SceneEarnCard({ reduced, onFlip }: { reduced: boolean; onFlip: () => void }) {
  const { resolved } = useColorMode()
  const [flipped, setFlipped] = useState(false)

  return (
    <div className="sx-ob-demo-card is-card-scene">
      <button
        type="button"
        className="sx-ob-card-flip-btn"
        aria-label="Flip collector card"
        onClick={() => {
          setFlipped(prev => !prev)
          onFlip()
        }}
      >
        <m.div
          className="sx-ob-holo-sample"
          animate={reduced ? undefined : { rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.55, ease: STEP_EASE }}
        >
          <div className="sx-ob-holo-art">
            <PixelSceneCanvas
              scene={sceneIdForCourse('sample-boolean-circuits')}
              hue="emerald"
              dark={resolved === 'dark'}
              staticOnly={reduced}
              className="sx-ob-pixel-art"
            />
            <span className="sx-ob-holo-shine" aria-hidden="true" />
          </div>
          <div className="sx-ob-holo-meta">
            <span className="sx-ob-holo-tag">
              <Sparkles size={12} strokeWidth={2.4} aria-hidden="true" />
              Earned Card
            </span>
            <span className="sx-ob-holo-name">Circuits That Decide</span>
          </div>
        </m.div>
      </button>
      <span className="sx-ob-demo-hint">Tap the card to turn it over.</span>
    </div>
  )
}
