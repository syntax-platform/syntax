import { useCallback, useMemo, useRef, useState, type TouchEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Search, Sparkles, Users } from 'lucide-react'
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

/**
 * Full-screen onboarding (EXPERIENCE.md section 4, commit 21bd1886).
 * Nothing of the app sits behind it; Sema stands beside each step.
 * Supports three paths:
 * - General path: 3 interactive scenes -> How Do You Want to Learn? -> Join Your School -> Circle Join -> Your Grade -> Your Classes -> All Set
 * - School path (#/join/study-academy): straight to Circle Join -> Your Grade -> Your Classes -> All Set
 * - Friend path (#/invite/friend-a): who invited you -> shared course, ready to start
 */
export function V3Onboarding({ entry, showSema = true, onFinished }: V3OnboardingProps) {
  const reduced = Boolean(useReducedMotion())

  if (entry.kind === 'friend') {
    return <FriendOnboardingPath inviteId={entry.inviteId} showSema={showSema} onFinished={onFinished} />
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
   Friend Path (#/invite/friend-a)
   ============================================================================ */
function FriendOnboardingPath({
  inviteId,
  showSema,
  onFinished,
}: {
  inviteId: string
  showSema: boolean
  onFinished: (targetPath: string) => void
}) {
  const reduced = Boolean(useReducedMotion())
  const invite = DEMO_FRIEND_INVITES[inviteId] ?? DEMO_FRIEND_INVITES['friend-a']!
  const friend = getDemoTeacher(invite.friendId)
  const doc = realCourses().get(invite.courseId)
  const firstLessonId = doc?.lessons[0]?.id ?? null

  const startSharedCourse = () => {
    installOfficialCourseById(invite.courseId)
    completeOnboarding({ mode: 'solo' })
    logInfo('welcome', 'onboarding.friend_started', 'Started friend-shared course.', {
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
    <div className="sx-ob-root" data-testid="v3-onboarding" data-path="friend">
      <div className="sx-ob-shell">
        <header className="sx-ob-top">
          <span className="sx-ob-brand">Syntax</span>
          <Key tone="quiet" size="small" width="words" data-testid="onboarding-skip" onClick={goHome}>
            Go to Home
          </Key>
        </header>

        <main className="sx-ob-main is-friend">
          <div className="sx-ob-friend-card">
            <div className="sx-ob-friend-who">
              <TeacherAvatar avatar={friend.avatar} name={friend.name} size={64} />
              <div className="sx-ob-friend-who-text">
                <p className="sx-ob-kicker">Invited by {friend.name}</p>
                <h1 className="sx-ob-title">{friend.name} Shared a Course</h1>
                <p className="sx-ob-sub">&ldquo;{invite.note}&rdquo;</p>
              </div>
              {showSema && (
                <div className="sx-ob-friend-sema" aria-hidden="true">
                  <Sema
                    variant="full"
                    size={72}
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
              <span className="sx-ob-friend-course-badge">{doc?.subject ?? 'Computing'}</span>
              <h2 className="sx-ob-friend-course-name">{doc?.name ?? 'Circuits That Decide'}</h2>
              <p className="sx-ob-friend-course-meta">
                {doc ? `${doc.lessons.length} Interactive Lessons · Ready to Start` : 'Ready to Start'}
              </p>
            </div>

            <div className="sx-ob-footer">
              <Key width="full" data-testid="onboarding-friend-start" onClick={startSharedCourse}>
                Start First Lesson
                <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
              </Key>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

/* ============================================================================
   General Path & School Path (#/join/study-academy)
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
    (step === 'grade' && !presetSchool) ||
    step === 'classes' ||
    step === 'starters' ||
    step === 'all-set'

  const toggleClass = (id: string) => {
    setSelectedClasses(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  return (
    <div
      className="sx-ob-root"
      data-testid="v3-onboarding"
      data-path={presetSchool ? 'school' : 'general'}
      data-step={step}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="sx-ob-shell">
        <header className="sx-ob-top">
          <div className="sx-ob-top-left">
            {canShowBack ? (
              <Key tone="quiet" size="small" width="words" data-testid="onboarding-back" onClick={goBack}>
                <ArrowLeft size={16} strokeWidth={2.2} aria-hidden="true" />
                Back
              </Key>
            ) : (
              <span className="sx-ob-brand">Syntax</span>
            )}
          </div>
          {step === 'scenes' && (
            <Key
              tone="quiet"
              size="small"
              width="words"
              data-testid="onboarding-skip"
              onClick={() => setStep('mode')}
            >
              Skip
            </Key>
          )}
        </header>

        <main className="sx-ob-main">
          <AnimatePresence mode="wait" initial={false}>
            {step === 'scenes' && (
              <m.section
                key={`scene-${sceneIdx}`}
                className="sx-ob-stage"
                data-testid={`onboarding-scene-${sceneIdx}`}
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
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
                          size={86}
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
                          : 'Finish a course and collect its pixel art card.'}
                    </p>
                    <div className="sx-ob-dots" aria-label={`Scene ${sceneIdx + 1} of 3`}>
                      {[0, 1, 2].map(i => (
                        <span key={i} className={`sx-ob-dot${i === sceneIdx ? ' is-active' : ''}`} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="sx-ob-footer">
                  <Key width="set" data-testid="onboarding-next" onClick={handleNextScene}>
                    Next
                    <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
                  </Key>
                </div>
              </m.section>
            )}

            {step === 'mode' && (
              <m.section
                key="mode"
                className="sx-ob-stage"
                data-testid="onboarding-mode"
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-ob-head-with-sema">
                  {showSema && (
                    <Sema
                      variant="full"
                      size={64}
                      state="idle"
                      expression={selectedMode ? 'happy' : 'curious'}
                      shape="classic"
                      skin="blueberry"
                      showTail={true}
                      interactive={false}
                      followCursor={false}
                      animationPaused={reduced}
                      decorative={true}
                    />
                  )}
                  <div>
                    <h1 className="sx-ob-title">How Do You Want to Learn?</h1>
                    <p className="sx-ob-sub">Pick the setup that fits your day.</p>
                  </div>
                </div>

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
                    <span className="sx-ob-mode-name">With My School</span>
                    <span className="sx-ob-mode-desc">Your school&apos;s tab and class pockets with your teachers.</span>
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
                    <span className="sx-ob-mode-name">On My Own</span>
                    <span className="sx-ob-mode-desc">The Library&apos;s shelves, at your own pace.</span>
                  </button>
                </div>

                <p className="sx-ob-quiet-note">You can change this any time in Settings.</p>

                <div className="sx-ob-footer">
                  <Key
                    width="set"
                    waiting={!selectedMode}
                    data-testid="onboarding-mode-continue"
                    onClick={() => {
                      if (!selectedMode) return
                      if (selectedMode === 'solo') setStep('starters')
                      else setStep('school-search')
                    }}
                  >
                    Continue
                    <ArrowRight size={18} strokeWidth={2.2} aria-hidden="true" />
                  </Key>
                </div>
              </m.section>
            )}

            {step === 'school-search' && (
              <m.section
                key="school-search"
                className="sx-ob-stage"
                data-testid="onboarding-school-search"
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-ob-head-with-sema">
                  {showSema && (
                    <Sema
                      variant="full"
                      size={68}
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
                  )}
                  <div>
                    <h1 className="sx-ob-title">Join Your School</h1>
                    <p className="sx-ob-sub">Search by school name or town.</p>
                  </div>
                </div>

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
                            setStep('circle-join')
                          }}
                        >
                          <span className="sx-ob-school-mark">
                            <SchoolCrest school={school} size={30} />
                          </span>
                          <span className="sx-ob-school-name">{school.name}</span>
                          <span className="sx-ob-school-town">{school.town}</span>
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
                        setStep('starters')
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
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.2 }}
              >
                <CircleJoin
                  school={selectedSchool}
                  showSema={showSema}
                  onDone={() => setStep('grade')}
                />
              </m.section>
            )}

            {step === 'grade' && selectedSchool && (
              <m.section
                key="grade"
                className="sx-ob-stage"
                data-testid="onboarding-grade"
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-ob-head-with-sema">
                  {showSema && (
                    <Sema
                      variant="full"
                      size={64}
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
                  )}
                  <div>
                    <p className="sx-ob-kicker">{selectedSchool.name}</p>
                    <h1 className="sx-ob-title">Your Grade</h1>
                  </div>
                </div>

                <div className="sx-ob-grade-row">
                  {selectedSchool.grades.map(grade => (
                    <button
                      key={grade}
                      type="button"
                      className="sx-key-choice sx-ob-grade-btn"
                      aria-pressed={selectedGrade === grade}
                      data-testid={`onboarding-grade-${grade.toLowerCase().replace(/\s+/g, '-')}`}
                      onClick={() => {
                        setSelectedGrade(grade)
                        const defaultOfficial = classesForSchoolAndGrade(selectedSchool.id, grade)
                          .filter(c => c.standing === 'official')
                          .map(c => c.id)
                        setSelectedClasses(defaultOfficial)
                        setStep('classes')
                      }}
                    >
                      {grade}
                    </button>
                  ))}
                </div>
              </m.section>
            )}

            {step === 'classes' && selectedSchool && (
              <m.section
                key="classes"
                className="sx-ob-stage"
                data-testid="onboarding-classes"
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-ob-head-with-sema">
                  {showSema && (
                    <Sema
                      variant="full"
                      size={64}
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
                  )}
                  <div>
                    <p className="sx-ob-kicker">
                      {selectedSchool.name}
                      {selectedGrade ? ` · ${selectedGrade}` : ''}
                    </p>
                    <h1 className="sx-ob-title">Your Classes</h1>
                  </div>
                </div>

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
                        <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={36} />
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

                <div className="sx-ob-footer">
                  <Key width="set" data-testid="onboarding-classes-done" onClick={() => setStep('starters')}>
                    Done
                  </Key>
                </div>
              </m.section>
            )}

            {step === 'starters' && (
              <m.section
                key="starters"
                className="sx-ob-stage"
                data-testid="onboarding-starters"
                initial={reduced ? false : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="sx-ob-head-with-sema">
                  {showSema && (
                    <Sema
                      variant="full"
                      size={64}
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
                  )}
                  <div>
                    <h1 className="sx-ob-title">Start With a Few Courses?</h1>
                    <p className="sx-ob-sub">Three short courses to begin with. You can remove them any time in Settings.</p>
                  </div>
                </div>

                <StarterList />

                <div className="sx-ob-footer is-pair">
                  <Key
                    width="set"
                    tone="quiet"
                    data-testid="onboarding-starters-skip"
                    onClick={() => {
                      logInfo('welcome', 'onboarding.starters_skipped', 'Skipped the starter courses.')
                      setStep('all-set')
                    }}
                  >
                    Not Now
                  </Key>
                  <Key
                    width="set"
                    data-testid="onboarding-starters-add"
                    onClick={() => {
                      installStarterCourses()
                      setStep('all-set')
                    }}
                  >
                    Add Them
                  </Key>
                </div>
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
                transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
              >
                {showSema && (
                  <Sema
                    variant="full"
                    size={96}
                    state="celebrate"
                    expression="excited"
                    shape="classic"
                    skin="blueberry"
                    showTail={true}
                    interactive={false}
                    followCursor={false}
                    animationPaused={reduced}
                    decorative={true}
                  />
                )}
                <h1 className="sx-ob-title">All Set</h1>
                <p className="sx-ob-sub">
                  {selectedMode === 'school' && selectedSchool
                    ? `${selectedSchool.name} is on your tab bar and ready for today.`
                    : 'Your Library is ready whenever you want to add a course.'}
                </p>

                <m.div
                  className="sx-ob-tabbar-demo"
                  initial={reduced ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.38, delay: reduced ? 0 : 0.14 }}
                >
                  <div className="sx-ob-tabbar-pill">
                    <span className="sx-ob-titem is-active">Home</span>
                    {selectedMode === 'school' && selectedSchool ? (
                      <span className="sx-ob-titem">
                        <SchoolCrest school={selectedSchool} size={14} />
                        {selectedSchool.name}
                      </span>
                    ) : (
                      <span className="sx-ob-titem">Library</span>
                    )}
                  </div>
                  {selectedMode === 'school' && <span className="sx-ob-others-bubble">Others</span>}
                </m.div>

                <div className="sx-ob-footer">
                  <Key width="set" data-testid="onboarding-finish" onClick={() => finishGeneral()}>
                    Start Learning
                  </Key>
                </div>
              </m.section>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

/** The starter courses, each with its picture and name, so the choice is about something real. */
function StarterList() {
  const { resolved } = useColorMode()
  const courses = STARTER_COURSE_IDS.map(id => officialCourses().find(c => c.id === id)).filter(c => c !== undefined)
  return (
    <ul className="sx-ob-starters" aria-label="Starter Courses">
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
            <span className="sx-ob-starter-subject">{course.subject}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/* ============================================================================
   Scene 1: Interactive Draggable Graph ("Move it and see")
   ============================================================================ */
function SceneDragGraph({ onInteract }: { onInteract: () => void }) {
  const [slope, setSlope] = useState(1.2)
  const svgRef = useRef<SVGSVGElement>(null)
  const draggingRef = useRef(false)

  const updateFromClientY = (clientY: number) => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const relY = (clientY - rect.top) / rect.height
    const mathY = (0.5 - relY) * 4.5
    const next = Math.max(-2, Math.min(2.2, Math.round(mathY * 5) / 5))
    setSlope(next)
    onInteract()
  }

  // Convert math coordinates (-3..3, -2.5..2.5) into 320x220 SVG space
  const x1 = 24
  const x2 = 296
  const y1 = 110 + slope * 48
  const y2 = 110 - slope * 48
  const handleX = 230
  const handleY = 110 - slope * 26

  return (
    <div className="sx-ob-demo-card" data-no-swipe="true">
      <div className="sx-ob-demo-top">
        <span className="sx-ob-demo-chip">Slope = {slope.toFixed(1)}</span>
        <span className="sx-ob-demo-hint">Drag the Dot</span>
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
        {/* Grid */}
        {[44, 77, 110, 143, 176].map(y => (
          <line key={y} x1="20" y1={y} x2="300" y2={y} className="sx-ob-grid-line" />
        ))}
        {[70, 115, 160, 205, 250].map(x => (
          <line key={x} x1={x} y1="20" x2={x} y2="200" className="sx-ob-grid-line" />
        ))}
        {/* Axes */}
        <line x1="20" y1="110" x2="300" y2="110" className="sx-ob-axis" />
        <line x1="160" y1="20" x2="160" y2="200" className="sx-ob-axis" />
        {/* Line */}
        <line x1={x1} y1={y1} x2={x2} y2={y2} className="sx-ob-slope-line" />
        {/* Origin dot */}
        <circle cx="160" cy="110" r="5" className="sx-ob-origin-dot" />
        {/* Draggable handle */}
        <circle cx={handleX} cy={handleY} r="15" className="sx-ob-handle-halo" />
        <circle cx={handleX} cy={handleY} r="9" className="sx-ob-handle-dot" />
      </svg>
    </div>
  )
}

/* ============================================================================
   Scene 2: Live Question Checking Thinking ("Work it out yourself")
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
      </div>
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
   Scene 3: Finished Course Turning Into a Collector Card ("Earn your cards")
   ============================================================================ */
function SceneEarnCard({ reduced, onFlip }: { reduced: boolean; onFlip: () => void }) {
  const [earned, setEarned] = useState(true)

  return (
    <div className="sx-ob-demo-card is-card-scene">
      <button
        type="button"
        className="sx-ob-card-flip-btn"
        aria-label="Flip between finished course and collector card"
        onClick={() => {
          setEarned(e => !e)
          onFlip()
        }}
      >
        <m.div
          className="sx-ob-holo-sample"
          animate={reduced ? undefined : { rotateY: earned ? 0 : 180 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="sx-ob-holo-art">
            <svg viewBox="0 0 120 84" className="sx-ob-pixel-art" aria-hidden="true">
              <rect width="120" height="84" fill="#172554" />
              <rect x="0" y="54" width="120" height="30" fill="#1e3a8a" />
              <rect x="18" y="20" width="8" height="8" fill="#60a5fa" />
              <rect x="94" y="14" width="6" height="6" fill="#fde047" />
              <rect x="44" y="24" width="32" height="32" rx="4" fill="#34d399" />
              <rect x="52" y="32" width="16" height="16" fill="#065f46" />
              <rect x="24" y="38" width="20" height="4" fill="#93c5fd" />
              <rect x="76" y="38" width="20" height="4" fill="#93c5fd" />
              <rect x="58" y="10" width="4" height="14" fill="#93c5fd" />
              <rect x="58" y="56" width="4" height="16" fill="#93c5fd" />
            </svg>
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
    </div>
  )
}
