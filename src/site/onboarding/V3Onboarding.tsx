import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Search, Users, X } from 'lucide-react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import { logInfo } from '../core/log'
import { playSound } from '../core/sound'
import { useColorMode } from '../core/theme/colorMode'
import { realCourses } from '../courses/realCourses'
import { Sema } from '../sema/Sema'
import { Key } from '../ui/key'
import {
  DEMO_FRIEND_INVITES,
  DEMO_SCHOOLS,
  classesForSchoolAndGrade,
  findDemoClassByCode,
  getDemoClass,
  getDemoSchool,
  getDemoTeacher,
  type DemoClass,
  type DemoSchool,
} from '../v3/demoData'
import {
  getOnboardingStarterCourses,
  getUnitCircleStarterCourse,
  installOfficialCourseById,
  installOnboardingStarters,
} from '../v3/installCourse'
import { ModePreview } from '../v3/ModePreview'
import { OfficialSeal } from '../v3/pixelCards/OfficialSeal'
import { PixelSceneCanvas } from '../v3/pixelCards/PixelSceneCanvas'
import { sceneIdForCourse } from '../v3/pixelCards/courseSceneMap'
import type { SyntaxHue } from '../v3/pixelCards/palette'
import { completeOnboarding, type StudentMode } from '../v3/studentStore'
import { SchoolCrest, TeacherAvatar } from '../v3/TeacherAvatar'
import { ClassBannerPattern } from '../v3/V3Icons'
import {
  clearFriendAfterLessonPending,
  markFriendAfterLessonPending,
  parseOnboardingStepParam,
  type OnboardingEntry,
  type OnboardingStepParam,
} from './arrivalLink'
import { CircleJoin } from './CircleJoin'
import { OnboardingUnitCircle, type WelcomeBeat } from './OnboardingUnitCircle'
import './v3Onboarding.css'

export { parseOnboardingStepParam, type OnboardingEntry, type OnboardingStepParam }

export interface V3OnboardingProps {
  entry: OnboardingEntry
  showSema?: boolean
  onFinished: (targetPath: string) => void
}

type FlowStep =
  | 'welcome'
  | 'find-school'
  | 'invitation'
  | 'friend-share'
  | 'circle-join'
  | 'grade'
  | 'classes'
  | 'starters'
  | 'ending'
  | 'expired'

const STEP_EASE = [0.22, 1, 0.36, 1] as const

function useCompactViewport(): boolean {
  const [compact, setCompact] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 820px)').matches,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 820px)')
    const onChange = () => setCompact(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return compact
}

function firstSentence(text: string): string {
  const trimmed = text.trim()
  const idx = trimmed.indexOf('.')
  if (idx > 0 && idx < 110) return trimmed.slice(0, idx + 1)
  return trimmed.length > 96 ? `${trimmed.slice(0, 93).trim()}...` : trimmed
}

function isOfficialSchool(school: DemoSchool): boolean {
  return school.id === 'study-academy'
}

/**
 * Full-screen unified v3 onboarding (AGREED.md section 1, R1, R3, R4, R5, R13, R15).
 * One persistent stage frame across every arrival path:
 * - Plain visit (#/welcome)
 * - Teacher's class link (#/join/study-academy/ea-math-10)
 * - School-wide link (#/join/study-academy)
 * - Friend's link (#/invite/friend-a)
 * - Expired link recovery (#/invite/expired, #/join/expired, unknown ids)
 */
export function V3Onboarding({ entry, showSema = true, onFinished }: V3OnboardingProps) {
  const reduced = Boolean(useReducedMotion())
  const compactViewport = useCompactViewport()
  const { resolved } = useColorMode()
  const dark = resolved === 'dark'

  const defaultDemoSchool = DEMO_SCHOOLS[0]!

  // Resolve arrival entry upfront so invalid/expired links immediately show the recovery screen
  const initialResolution = useMemo(() => {
    if (entry.kind === 'class-link') {
      const school = getDemoSchool(entry.schoolId)
      const cls = getDemoClass(entry.classId)
      if (!school || !cls || cls.schoolId !== school.id || cls.past) {
        return {
          pathKind: 'expired' as const,
          step: 'expired' as FlowStep,
          expiredKind: school ? ('class' as const) : ('school' as const),
          school,
          cls: null as DemoClass | null,
          invite: null,
          mode: 'school' as StudentMode,
          beat: 0 as WelcomeBeat,
          afterFriend: false,
        }
      }
      return {
        pathKind: 'class-link' as const,
        step: 'invitation' as FlowStep,
        expiredKind: null,
        school,
        cls,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }

    if (entry.kind === 'school') {
      const school = getDemoSchool(entry.schoolId)
      if (!school) {
        return {
          pathKind: 'expired' as const,
          step: 'expired' as FlowStep,
          expiredKind: 'school' as const,
          school: null,
          cls: null,
          invite: null,
          mode: 'school' as StudentMode,
          beat: 0 as WelcomeBeat,
          afterFriend: false,
        }
      }
      return {
        pathKind: 'school' as const,
        step: 'invitation' as FlowStep,
        expiredKind: null,
        school,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }

    if (entry.kind === 'friend') {
      const invite = DEMO_FRIEND_INVITES[entry.inviteId] ?? null
      if (!invite) {
        return {
          pathKind: 'expired' as const,
          step: 'expired' as FlowStep,
          expiredKind: 'friend' as const,
          school: null,
          cls: null,
          invite: null,
          mode: 'solo' as StudentMode,
          beat: 0 as WelcomeBeat,
          afterFriend: false,
        }
      }
      return {
        pathKind: 'friend' as const,
        step: 'friend-share' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite,
        mode: 'solo' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }

    // Plain visit (#/welcome) with optional ?step=... for dev state preview
    const param = entry.initialStep ?? null
    if (param === 'friend-after') {
      return {
        pathKind: 'friend' as const,
        step: 'find-school' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite: null,
        mode: 'solo' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: true,
      }
    }
    if (param === 'scene-2') {
      return {
        pathKind: 'general' as const,
        step: 'welcome' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 1 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'scene-3') {
      return {
        pathKind: 'general' as const,
        step: 'welcome' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 2 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'mode' || param === 'find-school' || param === 'school-search') {
      return {
        pathKind: 'general' as const,
        step: 'find-school' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'circle-join') {
      return {
        pathKind: 'general' as const,
        step: 'circle-join' as FlowStep,
        expiredKind: null,
        school: defaultDemoSchool,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'grade') {
      return {
        pathKind: 'general' as const,
        step: 'grade' as FlowStep,
        expiredKind: null,
        school: defaultDemoSchool,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'classes') {
      return {
        pathKind: 'general' as const,
        step: 'classes' as FlowStep,
        expiredKind: null,
        school: defaultDemoSchool,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'starters') {
      return {
        pathKind: 'general' as const,
        step: 'starters' as FlowStep,
        expiredKind: null,
        school: null,
        cls: null,
        invite: null,
        mode: 'solo' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }
    if (param === 'all-set') {
      return {
        pathKind: 'general' as const,
        step: 'ending' as FlowStep,
        expiredKind: null,
        school: defaultDemoSchool,
        cls: null,
        invite: null,
        mode: 'school' as StudentMode,
        beat: 0 as WelcomeBeat,
        afterFriend: false,
      }
    }

    return {
      pathKind: 'general' as const,
      step: 'welcome' as FlowStep,
      expiredKind: null,
      school: null,
      cls: null,
      invite: null,
      mode: 'school' as StudentMode,
      beat: 0 as WelcomeBeat,
      afterFriend: false,
    }
  }, [entry, defaultDemoSchool])

  const isDevStepPreview = entry.kind === 'general' && Boolean(entry.initialStep && entry.initialStep !== 'friend-after')

  const [step, setStep] = useState<FlowStep>(initialResolution.step)
  const [beat, setBeat] = useState<WelcomeBeat>(initialResolution.beat)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [selectedMode, setSelectedMode] = useState<StudentMode>(initialResolution.mode)
  const [selectedSchool, setSelectedSchool] = useState<DemoSchool | null>(initialResolution.school)
  const [directClass, setDirectClass] = useState<DemoClass | null>(initialResolution.cls)
  const [selectedGrade, setSelectedGrade] = useState<string | null>(() => {
    if (initialResolution.cls) return initialResolution.cls.grade
    if (initialResolution.step === 'classes' || initialResolution.step === 'ending') return 'Grade 10'
    return null
  })
  // AGREED.md section 1: Nothing is preselected in Your Classes (except what a direct class link carried).
  const [selectedClasses, setSelectedClasses] = useState<string[]>(() =>
    initialResolution.cls ? [initialResolution.cls.id] : [],
  )
  // AGREED.md R13: Three starter lessons on On My Own only, none preselected.
  const [selectedStarters, setSelectedStarters] = useState<string[]>([])
  const [schoolQuery, setSchoolQuery] = useState('')
  const [semaMood, setSemaMood] = useState<'happy' | 'curious' | 'excited'>('happy')
  const [beatStatus, setBeatStatus] = useState({ beat0Hit: false, beat1Solved: false })
  const [afterFriendMode, setAfterFriendMode] = useState(initialResolution.afterFriend)

  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const finishedOnceRef = useRef(false)

  const goForwardTo = useCallback((next: FlowStep) => {
    setDirection(1)
    setStep(next)
  }, [])

  const matchingCodeClass = useMemo(() => {
    const q = schoolQuery.trim()
    if (q.length < 4) return null
    return findDemoClassByCode(q)
  }, [schoolQuery])

  const matchingSchools = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase()
    if (!q) return DEMO_SCHOOLS
    return DEMO_SCHOOLS.filter(s => {
      if (s.name.toLowerCase().includes(q)) return true
      if (matchingCodeClass && matchingCodeClass.schoolId === s.id) return true
      return false
    })
  }, [schoolQuery, matchingCodeClass])

  const availableClasses = useMemo(() => {
    if (!selectedSchool) return []
    return classesForSchoolAndGrade(selectedSchool.id, selectedGrade ?? undefined)
  }, [selectedSchool, selectedGrade])

  const officialClasses = useMemo(
    () => availableClasses.filter(c => c.standing === 'official'),
    [availableClasses],
  )
  const communityClasses = useMemo(
    () => availableClasses.filter(c => c.standing !== 'official'),
    [availableClasses],
  )

  const starterCourses = useMemo(() => getOnboardingStarterCourses(), [])

  const finishFlow = useCallback(
    (override?: { mode?: StudentMode; targetPath?: string }) => {
      if (finishedOnceRef.current) return
      finishedOnceRef.current = true
      const mode: StudentMode = override?.mode ?? selectedMode
      const classIds =
        mode === 'school'
          ? directClass
            ? Array.from(new Set([directClass.id, ...selectedClasses]))
            : selectedClasses
          : []
      const grade =
        mode === 'school'
          ? selectedGrade ?? directClass?.grade ?? selectedSchool?.grades[0] ?? 'Grade 10'
          : null

      completeOnboarding({
        mode,
        schoolId: mode === 'school' ? selectedSchool?.id ?? null : null,
        grade,
        classIds,
      })

      clearFriendAfterLessonPending()

      // Land where the link pointed (AGREED.md section 1 & R4)
      const targetPath =
        override?.targetPath ??
        (mode === 'school' && directClass && selectedSchool
          ? `/school/${encodeURIComponent(selectedSchool.id)}/class/${encodeURIComponent(directClass.id)}?highlight=latest`
          : '/')

      logInfo('welcome', 'onboarding.completed', 'Completed v3 onboarding.', {
        mode,
        schoolId: selectedSchool?.id ?? null,
        directClassId: directClass?.id ?? null,
        classCount: classIds.length,
        targetPath,
      })
      onFinished(targetPath)
    },
    [selectedMode, directClass, selectedClasses, selectedGrade, selectedSchool, onFinished],
  )

  const handleNextBeat = useCallback(() => {
    setDirection(1)
    if (beat < 2) {
      setBeat(b => (b + 1) as WelcomeBeat)
      setSemaMood('happy')
    } else {
      setStep('find-school')
      setSemaMood('curious')
    }
  }, [beat])

  const goBack = useCallback(() => {
    setDirection(-1)
    if (step === 'welcome') {
      if (beat > 0) setBeat(b => (b - 1) as WelcomeBeat)
      return
    }
    if (step === 'find-school') {
      if (initialResolution.pathKind === 'general') {
        setStep('welcome')
        setBeat(2)
      } else if (initialResolution.invite) {
        setStep('friend-share')
      } else if (initialResolution.school) {
        setStep('invitation')
      }
      return
    }
    if (step === 'circle-join') {
      if (initialResolution.pathKind === 'class-link' || initialResolution.pathKind === 'school') {
        setStep('invitation')
      } else {
        setStep('find-school')
      }
      return
    }
    if (step === 'grade') {
      if (initialResolution.pathKind === 'school') {
        setStep('invitation')
      } else {
        setStep('find-school')
      }
      return
    }
    if (step === 'classes') {
      if (selectedSchool && selectedSchool.grades.length > 1) {
        setStep('grade')
      } else {
        setStep('find-school')
      }
      return
    }
    if (step === 'starters') {
      setStep('find-school')
      return
    }
    if (step === 'ending') {
      if (selectedMode === 'solo') setStep('starters')
      else if (directClass) setStep('invitation')
      else setStep('classes')
    }
  }, [step, beat, initialResolution, selectedSchool, selectedMode, directClass])

  const canShowBack = useMemo(() => {
    if (step === 'welcome') return beat > 0
    if (step === 'invitation' || step === 'friend-share' || step === 'expired' || step === 'ending') return false
    if (step === 'find-school') {
      if (afterFriendMode) return false
      return true
    }
    if (step === 'circle-join') return false
    return true
  }, [step, beat, afterFriendMode])

  const progress = useMemo(() => {
    if (step === 'expired') return 0.2
    if (step === 'ending') return 1
    if (initialResolution.pathKind === 'class-link') {
      if (step === 'invitation') return 0.35
      if (step === 'circle-join') return 0.7
      return 1
    }
    if (initialResolution.pathKind === 'school') {
      if (step === 'invitation') return 0.2
      if (step === 'circle-join') return 0.4
      if (step === 'grade') return 0.6
      if (step === 'classes') return 0.82
      return 1
    }
    if (initialResolution.pathKind === 'friend') {
      if (step === 'friend-share') return 0.5
      if (step === 'find-school') return 0.85
      return 0.75
    }
    if (step === 'welcome') return (beat + 1) / 8
    if (step === 'find-school') return 4 / 8
    if (step === 'circle-join') return 5 / 8
    if (step === 'grade') return 6 / 8
    if (step === 'classes' || step === 'starters') return 7 / 8
    return 1
  }, [step, beat, initialResolution.pathKind])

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
    if (dx > 0 && canShowBack) goBack()
  }

  const toggleClass = (id: string) => {
    setSelectedClasses(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const toggleStarter = (id: string) => {
    setSelectedStarters(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
  }

  const startSchoolJoin = useCallback(
    (school: DemoSchool, cls: DemoClass | null = null) => {
      setSelectedSchool(school)
      setSelectedMode('school')
      setDirectClass(cls)
      setSelectedClasses(cls ? [cls.id] : [])
      setSelectedGrade(cls ? cls.grade : school.grades.length === 1 ? school.grades[0]! : null)
      setAfterFriendMode(false)
      goForwardTo('circle-join')
    },
    [goForwardTo],
  )

  const handleCircleJoinDone = useCallback(() => {
    if (directClass) {
      // R4: Class link skips Grade and Your Other Classes and goes straight to the ending
      goForwardTo('ending')
      return
    }
    if (selectedSchool && selectedSchool.grades.length <= 1) {
      setSelectedGrade(selectedSchool.grades[0] ?? 'Grade 10')
      goForwardTo('classes')
      return
    }
    goForwardTo('grade')
  }, [directClass, selectedSchool, goForwardTo])

  // Friend share helpers
  const friendInvite = initialResolution.invite
  const friendTeacher = friendInvite ? getDemoTeacher(friendInvite.friendId) : null
  const friendCourse = useMemo(() => {
    if (!friendInvite) return null
    const uc = getUnitCircleStarterCourse()
    if (friendInvite.courseId === uc.id) return uc
    const doc = realCourses().get(friendInvite.courseId)
    if (!doc) return uc
    return {
      id: doc.id,
      name: doc.name,
      subject: doc.subject ?? 'Math',
      lessons: doc.lessons,
      hue: (doc.colour as SyntaxHue | undefined) ?? 'blue',
    }
  }, [friendInvite])

  const startFriendLesson = useCallback(() => {
    if (!friendInvite || !friendCourse) return
    installOfficialCourseById(friendInvite.courseId)
    markFriendAfterLessonPending(friendInvite.courseId)
    completeOnboarding({ mode: 'solo' })
    const firstLessonId = friendCourse.lessons[0]?.id ?? null
    logInfo('welcome', 'onboarding.friend_started', 'Started friend-shared lesson.', {
      inviteId: friendInvite.id,
      courseId: friendInvite.courseId,
    })
    onFinished(
      firstLessonId
        ? `/course/${encodeURIComponent(friendInvite.courseId)}/lesson/${encodeURIComponent(firstLessonId)}`
        : `/course/${encodeURIComponent(friendInvite.courseId)}`,
    )
  }, [friendInvite, friendCourse, onFinished])

  const slideMotion = {
    initial: reduced ? { opacity: 0 } : { opacity: 0, x: direction * 34 },
    animate: { opacity: 1, x: 0 },
    exit: reduced ? { opacity: 0 } : { opacity: 0, x: direction * -34 },
    transition: { duration: reduced ? 0.08 : 0.26, ease: STEP_EASE },
  }

  // Right-side quiet top-bar action per screen
  const rightAction = useMemo(() => {
    if (step === 'welcome') {
      return (
        <button
          type="button"
          className="sx-ob-quiet-link"
          data-testid="onboarding-skip"
          onClick={() => goForwardTo('find-school')}
        >
          Skip
        </button>
      )
    }
    if (step === 'invitation') {
      return (
        <button
          type="button"
          className="sx-ob-quiet-link"
          data-testid="onboarding-not-your-school"
          onClick={() => {
            setDirectClass(null)
            goForwardTo('find-school')
          }}
        >
          Not Your School?
        </button>
      )
    }
    if (step === 'friend-share' && friendInvite) {
      return (
        <button
          type="button"
          className="sx-ob-quiet-link"
          data-testid="onboarding-skip"
          onClick={() => {
            installOfficialCourseById(friendInvite.courseId)
            finishFlow({ mode: 'solo', targetPath: '/' })
          }}
        >
          Go to Home
        </button>
      )
    }
    return undefined
  }, [step, friendInvite, goForwardTo, finishFlow])

  // Bottom bar footer per screen (always thumb-reachable on phones, never greyed)
  const footer = useMemo(() => {
    if (step === 'welcome') {
      const highlightNext = (beat === 0 && beatStatus.beat0Hit) || (beat === 1 && beatStatus.beat1Solved)
      return (
        <div className="sx-ob-bar-row">
          <div className="sx-ob-dots" role="tablist" aria-label={`Step ${beat + 1} of 3`}>
            {([0, 1, 2] as const).map(i => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === beat}
                aria-label={`Beat ${i + 1}`}
                className={`sx-ob-dot${i === beat ? ' is-active' : ''}`}
                onClick={() => {
                  setDirection(i >= beat ? 1 : -1)
                  setBeat(i)
                }}
              />
            ))}
          </div>
          <Key
            width="set"
            className={highlightNext ? 'sx-ob-next-ready' : undefined}
            data-testid="onboarding-next"
            onClick={handleNextBeat}
          >
            {beat === 2 ? 'Get Started' : 'Next'}
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'invitation' && selectedSchool) {
      return (
        <Key
          width="set"
          data-testid={directClass ? 'onboarding-join-class' : 'onboarding-join-school'}
          onClick={() => startSchoolJoin(selectedSchool, directClass)}
        >
          {directClass ? `Join ${directClass.name}` : `Join ${selectedSchool.name}`}
          <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
        </Key>
      )
    }

    if (step === 'friend-share' && friendInvite) {
      return (
        <div className="sx-ob-bar-pair">
          <Key
            width="set"
            tone="quiet"
            data-testid="onboarding-friend-school"
            onClick={() => {
              installOfficialCourseById(friendInvite.courseId)
              goForwardTo('find-school')
            }}
          >
            Join My School First
          </Key>
          <Key width="set" data-testid="onboarding-friend-start" onClick={startFriendLesson}>
            Start Lesson
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'classes') {
      const count = selectedClasses.length
      return (
        <div className="sx-ob-bar-row">
          <span className="sx-ob-quiet-count">
            {count > 0 ? `${count} Selected` : ''}
          </span>
          <Key
            width="set"
            tone={count > 0 ? undefined : 'quiet'}
            data-testid="onboarding-classes-done"
            onClick={() => goForwardTo('ending')}
          >
            {count > 0 ? 'Done' : 'Skip for Now'}
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    if (step === 'starters') {
      const count = selectedStarters.length
      return (
        <Key
          width="set"
          tone={count > 0 ? undefined : 'quiet'}
          data-testid="onboarding-starters-continue"
          onClick={() => {
            if (count > 0) installOnboardingStarters(selectedStarters)
            goForwardTo('ending')
          }}
        >
          {count > 0 ? 'Add These' : 'Skip'}
          <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
        </Key>
      )
    }

    if (step === 'expired') {
      if (initialResolution.expiredKind === 'class' && initialResolution.school) {
        const expSchool = initialResolution.school
        return (
          <div className="sx-ob-bar-pair">
            <Key
              width="set"
              tone="quiet"
              data-testid="onboarding-expired-other"
              onClick={() => goForwardTo('find-school')}
            >
              Find Another School
            </Key>
            <Key
              width="set"
              data-testid="onboarding-expired-find-class"
              onClick={() => startSchoolJoin(expSchool, null)}
            >
              Find Your Class
              <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
            </Key>
          </div>
        )
      }
      return (
        <div className="sx-ob-bar-pair">
          <Key
            width="set"
            tone="quiet"
            data-testid="onboarding-expired-browse"
            onClick={() => finishFlow({ mode: 'solo', targetPath: '/library' })}
          >
            Browse All Lessons
          </Key>
          <Key
            width="set"
            data-testid="onboarding-expired-join-school"
            onClick={() => goForwardTo('find-school')}
          >
            Join Your School
            <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
          </Key>
        </div>
      )
    }

    // find-school, circle-join, grade, ending render their own inline or auto-advancing actions
    return null
  }, [
    step,
    beat,
    beatStatus,
    handleNextBeat,
    selectedSchool,
    directClass,
    startSchoolJoin,
    friendInvite,
    goForwardTo,
    startFriendLesson,
    selectedClasses.length,
    selectedStarters,
    initialResolution.expiredKind,
    initialResolution.school,
    finishFlow,
  ])

  const welcomeHeading =
    beat === 0 ? 'Drag to 30°' : beat === 1 ? 'Find the Other One' : 'Earn the Card'

  return (
    <div
      className="sx-ob-root"
      data-testid="v3-onboarding"
      data-path={initialResolution.pathKind}
      data-step={step}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Real tab bar slides into place on the ending screen (AGREED.md section 1) */}
      {step === 'ending' && (
        <EndingTabBarPreview
          mode={selectedMode}
          school={selectedSchool}
          reduced={reduced}
        />
      )}

      <div className="sx-ob-frame">
        {step !== 'ending' && (
          <header className="sx-ob-top">
            <div className="sx-ob-top-left">
              {canShowBack ? (
                <Key tone="quiet" size="small" width="words" data-testid="onboarding-back" onClick={goBack}>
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
        )}

        <main className="sx-ob-main">
          <AnimatePresence mode="wait" initial={false}>
            {/* ================= 1. WELCOME: ONE UNIT CIRCLE, THREE BEATS (R5) ================= */}
            {step === 'welcome' && (
              <m.section
                key="welcome-stage"
                className="sx-ob-stage"
                data-testid={`onboarding-scene-${beat}`}
                {...slideMotion}
              >
                <OnboardingUnitCircle
                  beat={beat}
                  reduced={reduced}
                  onBeatStatusChange={setBeatStatus}
                  onSemaReact={setSemaMood}
                  headerSlot={
                    <div className="sx-ob-welcome-copy">
                      {showSema && (
                        <div className="sx-ob-sema-side" aria-hidden="true">
                          <Sema
                            variant="full"
                            size={compactViewport ? 74 : beat === 2 ? 128 : 114}
                            state={semaMood === 'excited' || beat === 2 ? 'celebrate' : 'idle'}
                            expression={beat === 2 ? 'excited' : semaMood}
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
                      <AnimatePresence mode="wait" initial={false}>
                        <m.h1
                          key={`beat-title-${beat}`}
                          className="sx-ob-title"
                          initial={reduced ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                          transition={{ duration: reduced ? 0.06 : 0.2, ease: STEP_EASE }}
                        >
                          {welcomeHeading}
                        </m.h1>
                      </AnimatePresence>
                    </div>
                  }
                />
              </m.section>
            )}

            {/* ================= 2. FIND YOUR SCHOOL (R1, replaces How Do You Want to Learn?) ================= */}
            {step === 'find-school' && (
              <m.section
                key="find-school"
                className="sx-ob-stage sx-ob-col-narrow"
                data-testid="onboarding-find-school"
                {...slideMotion}
              >
                <StepHeading
                  showSema={showSema}
                  semaMood="happy"
                  reduced={reduced}
                  title={afterFriendMode ? 'Does Your School Use Syntax?' : 'Find Your School'}
                />

                {/* Big Recommended School Search Tile */}
                <div className="sx-ob-school-tile" data-testid="onboarding-school-search">
                  <div className="sx-ob-school-tile-head">
                    <span className="sx-ob-rec-pill">Recommended</span>
                    <span className="sx-ob-school-tile-label">With My School</span>
                  </div>

                  <label className="sx-ob-search-box">
                    <Search size={20} strokeWidth={2.2} className="sx-ob-search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      className="sx-ob-search-input"
                      placeholder="School name or class code"
                      aria-label="School name or class code"
                      data-testid="onboarding-school-input"
                      autoFocus={false}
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

                  {/* N's small school diorama fades away once the student starts typing */}
                  {!schoolQuery.trim() && (
                    <div className="sx-ob-diorama-wrap">
                      <ModePreview mode="school" />
                    </div>
                  )}

                  {/* Direct class-code match when typing a code like MTH-10A */}
                  {matchingCodeClass && (() => {
                    const codeSchool = getDemoSchool(matchingCodeClass.schoolId)
                    if (!codeSchool) return null
                    const codeTeacher = getDemoTeacher(matchingCodeClass.teacherId)
                    return (
                      <button
                        type="button"
                        className="sx-key-choice sx-ob-school-row is-code-hit"
                        data-testid={`onboarding-code-match-${matchingCodeClass.id}`}
                        onClick={() => startSchoolJoin(codeSchool, matchingCodeClass)}
                      >
                        <SchoolCrest school={codeSchool} size={46} />
                        <span className="sx-ob-school-row-copy">
                          <span className="sx-ob-school-row-top">
                            <span className="sx-ob-school-row-name">{matchingCodeClass.name}</span>
                            <span className="sx-ob-code-pill">{matchingCodeClass.code}</span>
                          </span>
                          <span className="sx-ob-school-row-meta">
                            {codeTeacher.name} · {codeSchool.name}
                          </span>
                        </span>
                        <ArrowRight size={18} strokeWidth={2.2} className="sx-ob-row-arrow" aria-hidden="true" />
                      </button>
                    )
                  })()}

                  {/* School results list */}
                  {matchingSchools.length > 0 ? (
                    <div className="sx-ob-school-results">
                      {matchingSchools.map(school => {
                        const official = isOfficialSchool(school)
                        const classCount = classesForSchoolAndGrade(school.id).length
                        const firstGrade = school.grades[0]?.replace(/^Grade\s+/i, '') ?? '9'
                        const lastGrade = school.grades[school.grades.length - 1]?.replace(/^Grade\s+/i, '') ?? '12'
                        return (
                          <button
                            key={school.id}
                            type="button"
                            className="sx-key-choice sx-ob-school-row"
                            data-testid={`onboarding-school-${school.id}`}
                            onClick={() => startSchoolJoin(school, null)}
                          >
                            <SchoolCrest school={school} size={46} />
                            <span className="sx-ob-school-row-copy">
                              <span className="sx-ob-school-row-top">
                                <span className="sx-ob-school-row-name">{school.name}</span>
                                {official ? (
                                  <span className="sx-ob-official-pill">
                                    <Check size={12} strokeWidth={3} aria-hidden="true" />
                                    Official
                                  </span>
                                ) : (
                                  <span className="sx-ob-tag-pill">Tutoring</span>
                                )}
                              </span>
                              <span className="sx-ob-school-row-meta">
                                Grades {firstGrade} to {lastGrade} · {classCount} Classes
                              </span>
                            </span>
                            <ArrowRight size={18} strokeWidth={2.2} className="sx-ob-row-arrow" aria-hidden="true" />
                          </button>
                        )
                      })}
                    </div>
                  ) : !matchingCodeClass ? (
                    <p className="sx-ob-not-found-line" data-testid="onboarding-school-not-found" role="status">
                      No school by that name yet. Your teacher&apos;s link adds you in one step.
                    </p>
                  ) : null}
                </div>

                {/* Smaller On My Own key (or Not Now after a friend's lesson) */}
                {afterFriendMode ? (
                  <button
                    type="button"
                    className="sx-key-choice sx-ob-solo-key is-not-now"
                    data-testid="onboarding-not-now"
                    onClick={() => finishFlow({ mode: 'solo', targetPath: '/' })}
                  >
                    <span className="sx-ob-solo-key-label">Not Now</span>
                    <ArrowRight size={18} strokeWidth={2.2} className="sx-ob-row-arrow" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="sx-key-choice sx-ob-solo-key"
                    data-testid="onboarding-on-my-own"
                    onClick={() => {
                      setSelectedMode('solo')
                      setSelectedSchool(null)
                      setDirectClass(null)
                      goForwardTo('starters')
                    }}
                  >
                    <ModePreview mode="solo" compact={true} />
                    <span className="sx-ob-solo-key-label">On My Own</span>
                    <ArrowRight size={18} strokeWidth={2.2} className="sx-ob-row-arrow" aria-hidden="true" />
                  </button>
                )}
              </m.section>
            )}

            {/* ================= 3. CLASS LINK OR SCHOOL-WIDE LINK INVITATION ================= */}
            {step === 'invitation' && selectedSchool && (
              <m.section
                key="invitation"
                className={`sx-ob-stage is-centered ${directClass ? 'sx-ob-col-narrow' : 'sx-ob-col-medium'}`}
                data-testid="onboarding-invitation"
                {...slideMotion}
              >
                <div className="sx-ob-invite-emblem">
                  {showSema && (
                    <div className="sx-ob-invite-sema" aria-hidden="true">
                      <Sema
                        variant="full"
                        size={compactViewport ? 78 : 98}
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
                  <div className="sx-ob-crest-halo">
                    <SchoolCrest school={selectedSchool} size={compactViewport ? 88 : 112} />
                  </div>
                </div>

                <span className="sx-ob-official-badge" data-testid="onboarding-official-school-badge">
                  <span className="sx-ob-official-check" aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  Official School on Syntax
                </span>

                <h1 className="sx-ob-title">
                  {directClass ? selectedSchool.name : `Join ${selectedSchool.name}`}
                </h1>

                {directClass ? (() => {
                  const teacher = getDemoTeacher(directClass.teacherId)
                  const pair = COURSE_HUE_LINE_COLORS[directClass.colour]
                  const latestPost = directClass.stream[0]
                  return (
                    <>
                      <div
                        className="sx-ob-invite-class-tile"
                        data-testid="onboarding-invite-class-tile"
                        style={{
                          ['--cls-light' as string]: pair.light,
                          ['--cls-dark' as string]: pair.dark,
                        }}
                      >
                        <div className="sx-ob-invite-class-banner">
                          <ClassBannerPattern colour={directClass.colour} className="sx-ob-banner-pattern" />
                          <div className="sx-ob-invite-class-banner-top">
                            <span className="sx-ob-banner-code">{directClass.code}</span>
                            <span className="sx-ob-banner-grade">{directClass.grade}</span>
                          </div>
                          <h2 className="sx-ob-invite-class-name">{directClass.name}</h2>
                        </div>
                        <div className="sx-ob-invite-class-body">
                          <div className="sx-ob-invite-teacher-face">
                            <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={56} />
                          </div>
                          <div className="sx-ob-invite-teacher-info">
                            <span className="sx-ob-invite-teacher-name">{teacher.name}</span>
                            <span className="sx-ob-official-check" aria-label="Official Teacher">
                              <Check size={11} strokeWidth={3} aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      </div>

                      {latestPost && (
                        <blockquote className="sx-ob-invite-quote" data-testid="onboarding-invite-quote">
                          &ldquo;{firstSentence(latestPost.text)}&rdquo;
                        </blockquote>
                      )}
                    </>
                  )
                })() : (() => {
                  const previewClasses = classesForSchoolAndGrade(selectedSchool.id).slice(0, 4)
                  if (previewClasses.length === 0) return null
                  return (
                    <div
                      className="sx-ob-school-preview-row"
                      data-testid="onboarding-school-preview-classes"
                      aria-label={`${selectedSchool.name} Classes`}
                    >
                      {previewClasses.map(cls => {
                        const teacher = getDemoTeacher(cls.teacherId)
                        const pair = COURSE_HUE_LINE_COLORS[cls.colour]
                        const isOff = cls.standing === 'official'
                        return (
                          <div
                            key={cls.id}
                            className="sx-ob-school-preview-tile"
                            style={{
                              ['--cls-light' as string]: pair.light,
                              ['--cls-dark' as string]: pair.dark,
                            }}
                          >
                            <div className="sx-ob-sp-banner">
                              <ClassBannerPattern colour={cls.colour} className="sx-ob-banner-pattern" />
                              <span className="sx-ob-sp-code">{cls.code}</span>
                            </div>
                            <div className="sx-ob-sp-body">
                              <span className="sx-ob-sp-name">{cls.name}</span>
                              <span className="sx-ob-sp-teacher">
                                <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={28} />
                                <span className="sx-ob-sp-teacher-name">
                                  {isOff ? teacher.name : cls.creatorName ?? 'Student A'}
                                </span>
                                {isOff && (
                                  <span className="sx-ob-official-check is-mini" aria-hidden="true">
                                    <Check size={9} strokeWidth={3.2} />
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })()}
              </m.section>
            )}

            {/* ================= 4. FRIEND LINK SHARE ================= */}
            {step === 'friend-share' && friendInvite && friendTeacher && friendCourse && (
              <m.section
                key="friend-share"
                className="sx-ob-stage is-centered sx-ob-col-narrow"
                data-testid="onboarding-friend"
                {...slideMotion}
              >
                <div className="sx-ob-friend-header">
                  <TeacherAvatar avatar={friendTeacher.avatar} name={friendTeacher.name} size={64} />
                  {showSema && (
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
                  )}
                </div>

                <h1 className="sx-ob-title">{friendTeacher.name} Sent You This</h1>

                {friendInvite.note && (
                  <p className="sx-ob-invite-quote">&ldquo;{friendInvite.note}&rdquo;</p>
                )}

                {/* Raised 3D lesson tile (never a collector card!) with trust pill in words only */}
                <button
                  type="button"
                  className="sx-key-choice sx-ob-friend-tile"
                  data-testid="onboarding-friend-lesson-tile"
                  onClick={startFriendLesson}
                >
                  <span className="sx-ob-friend-art" aria-hidden="true">
                    <PixelSceneCanvas
                      scene={sceneIdForCourse(friendInvite.courseId)}
                      hue={('cover' in friendCourse ? friendCourse.cover.hue : friendCourse.hue) as SyntaxHue}
                      dark={dark}
                      staticOnly={true}
                      className="sx-ob-starter-canvas"
                    />
                  </span>
                  <span className="sx-ob-friend-tile-copy">
                    {friendInvite.trust === 'ai' ? (
                      <span className="sx-ob-trust-pill is-ai" data-testid="onboarding-friend-trust">
                        Made With AI · {friendTeacher.name}
                      </span>
                    ) : (
                      <span className="sx-ob-trust-pill is-official" data-testid="onboarding-friend-trust">
                        <Check size={12} strokeWidth={3} aria-hidden="true" />
                        Official Syntax Lesson
                      </span>
                    )}
                    <span className="sx-ob-friend-lesson-name">{friendCourse.name}</span>
                    <span className="sx-ob-friend-lesson-meta">
                      {friendCourse.subject ?? 'Math'} · {friendCourse.lessons.length} Lessons
                    </span>
                  </span>
                </button>
              </m.section>
            )}

            {/* ================= 5. CIRCLE JOIN ================= */}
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
                  joinedClass={directClass}
                  showSema={showSema}
                  onDone={handleCircleJoinDone}
                />
              </m.section>
            )}

            {/* ================= 6. YOUR GRADE ================= */}
            {step === 'grade' && selectedSchool && (
              <m.section
                key="grade"
                className="sx-ob-stage sx-ob-col-medium"
                data-testid="onboarding-grade"
                {...slideMotion}
              >
                <StepHeading
                  showSema={showSema}
                  semaMood="happy"
                  reduced={reduced}
                  kicker={
                    <span className="sx-ob-kicker-school">
                      <SchoolCrest school={selectedSchool} size={18} />
                      <span>{selectedSchool.name}</span>
                    </span>
                  }
                  title="Your Grade"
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
                          // AGREED.md section 1: Nothing is preselected in Your Classes.
                          setSelectedClasses([])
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

            {/* ================= 7. YOUR CLASSES (N's bright cards, nothing preselected) ================= */}
            {step === 'classes' && selectedSchool && (
              <m.section
                key="classes"
                className="sx-ob-stage sx-ob-col-medium"
                data-testid="onboarding-classes"
                {...slideMotion}
              >
                <StepHeading
                  showSema={showSema}
                  semaMood="happy"
                  reduced={reduced}
                  kicker={`${selectedSchool.name}${selectedGrade ? ` · ${selectedGrade}` : ''}`}
                  title="Your Classes"
                />

                <div className="sx-ob-class-grid">
                  {officialClasses.map(cls => (
                    <BrightClassCard
                      key={cls.id}
                      cls={cls}
                      checked={selectedClasses.includes(cls.id)}
                      onToggle={() => toggleClass(cls.id)}
                    />
                  ))}
                </div>

                {communityClasses.length > 0 && (
                  <div className="sx-ob-community-section">
                    <h2 className="sx-ob-section-label">Clubs and Study Groups</h2>
                    <div className="sx-ob-class-grid">
                      {communityClasses.map(cls => (
                        <BrightClassCard
                          key={cls.id}
                          cls={cls}
                          checked={selectedClasses.includes(cls.id)}
                          onToggle={() => toggleClass(cls.id)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </m.section>
            )}

            {/* ================= 8. PICK A FEW LESSONS (On My Own ONLY, R13) ================= */}
            {step === 'starters' && (
              <m.section
                key="starters"
                className="sx-ob-stage sx-ob-col-medium"
                data-testid="onboarding-starters"
                {...slideMotion}
              >
                <StepHeading
                  showSema={showSema}
                  semaMood="happy"
                  reduced={reduced}
                  title="Pick a Few Lessons"
                />

                <div className="sx-ob-starters-grid" role="group" aria-label="Starter Lessons">
                  {starterCourses.map(course => {
                    const checked = selectedStarters.includes(course.id)
                    const pair = COURSE_HUE_LINE_COLORS[course.cover.hue]
                    return (
                      <button
                        key={course.id}
                        type="button"
                        aria-pressed={checked}
                        className={`sx-ob-starter-key${checked ? ' is-chosen' : ''}`}
                        data-testid={`onboarding-starter-${course.id}`}
                        style={{
                          ['--cls-light' as string]: pair.light,
                          ['--cls-dark' as string]: pair.dark,
                        }}
                        onClick={() => toggleStarter(course.id)}
                      >
                        <span className={`sx-ob-pick-ring${checked ? ' is-checked' : ''}`} aria-hidden="true">
                          {checked && <Check size={14} strokeWidth={3} />}
                        </span>
                        <span className="sx-ob-starter-art" aria-hidden="true">
                          <PixelSceneCanvas
                            scene={sceneIdForCourse(course.id)}
                            hue={course.cover.hue as SyntaxHue}
                            dark={dark}
                            staticOnly={true}
                            className="sx-ob-starter-canvas"
                          />
                        </span>
                        <span className="sx-ob-starter-copy">
                          <span className="sx-ob-starter-name">{course.name}</span>
                          <span className="sx-ob-starter-subject">{course.subject ?? 'Math'}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </m.section>
            )}

            {/* ================= 9. EXPIRED LINK RECOVERY SCREEN ================= */}
            {step === 'expired' && (
              <m.section
                key="expired"
                className="sx-ob-stage is-centered sx-ob-col-narrow"
                data-testid="onboarding-expired"
                {...slideMotion}
              >
                {showSema && (
                  <Sema
                    variant="full"
                    size={104}
                    state="idle"
                    expression="curious"
                    shape="classic"
                    skin="blueberry"
                    showTail={true}
                    interactive={false}
                    followCursor={false}
                    animationPaused={reduced}
                    decorative={true}
                  />
                )}
                <h1 className="sx-ob-title">
                  {initialResolution.expiredKind === 'friend'
                    ? 'This Invite Link Expired'
                    : initialResolution.expiredKind === 'class'
                      ? 'This Class Link Has Ended'
                      : 'This School Link Expired'}
                </h1>

                {initialResolution.expiredKind === 'class' && initialResolution.school && (
                  <div className="sx-ob-expired-school-chip">
                    <SchoolCrest school={initialResolution.school} size={36} />
                    <span>{initialResolution.school.name}</span>
                  </div>
                )}
              </m.section>
            )}

            {/* ================= 10. THE OFFICIAL ENDING (every path) ================= */}
            {step === 'ending' && (
              <EndingStage
                key="ending"
                mode={selectedMode}
                school={selectedSchool}
                grade={selectedGrade}
                directClass={directClass}
                selectedClassCount={selectedClasses.length}
                compactViewport={compactViewport}
                showSema={showSema}
                reduced={reduced}
                autoAdvance={!isDevStepPreview}
                onEnter={() => finishFlow()}
              />
            )}
          </AnimatePresence>
        </main>

        {footer !== null && footer !== undefined && (
          <footer className="sx-ob-bar">
            <div className="sx-ob-bar-inner">{footer}</div>
          </footer>
        )}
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
  centered = false,
}: {
  showSema: boolean
  semaMood: 'happy' | 'curious' | 'excited'
  reduced: boolean
  kicker?: ReactNode
  title: string
  centered?: boolean
}) {
  return (
    <div className={`sx-ob-head${centered ? ' is-centered' : ''}`}>
      {showSema && (
        <div className="sx-ob-head-sema" aria-hidden="true">
          <Sema
            variant="full"
            size={centered ? 120 : 88}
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
        {kicker && <div className="sx-ob-kicker">{kicker}</div>}
        <h1 className="sx-ob-title">{title}</h1>
      </div>
    </div>
  )
}

/**
 * Bright mini-classroom 3D card for Your Classes (AGREED.md section 1, N's cards):
 * 56px teacher avatar, class name, monospace code pill, coloured ring + tick when chosen,
 * NEVER a dark fill so contrast stays AAA in light and dark themes.
 */
function BrightClassCard({
  cls,
  checked,
  onToggle,
}: {
  cls: DemoClass
  checked: boolean
  onToggle: () => void
}) {
  const teacher = getDemoTeacher(cls.teacherId)
  const pair = COURSE_HUE_LINE_COLORS[cls.colour]
  const isOfficial = cls.standing === 'official'

  return (
    <button
      type="button"
      className={`sx-ob-bright-class${checked ? ' is-chosen' : ''}`}
      aria-pressed={checked}
      data-testid={`onboarding-class-${cls.id}`}
      style={{
        ['--cls-light' as string]: pair.light,
        ['--cls-dark' as string]: pair.dark,
      }}
      onClick={onToggle}
    >
      <span className="sx-ob-bc-cap">
        <ClassBannerPattern colour={cls.colour} className="sx-ob-banner-pattern" />
        <span className="sx-ob-bc-code">{cls.code}</span>
        <span className={`sx-ob-bc-check${checked ? ' is-checked' : ''}`} aria-hidden="true">
          {checked && <Check size={14} strokeWidth={3.2} />}
        </span>
      </span>

      <span className="sx-ob-bc-body">
        <span className="sx-ob-bc-avatar">
          <TeacherAvatar avatar={teacher.avatar} name={teacher.name} size={56} />
        </span>
        <span className="sx-ob-bc-copy">
          <span className="sx-ob-bc-name">{cls.name}</span>
          <span className="sx-ob-bc-meta">
            {isOfficial ? (
              <>
                <span>{teacher.name}</span>
                <span className="sx-ob-official-check" aria-label="Official">
                  <Check size={11} strokeWidth={3} aria-hidden="true" />
                </span>
              </>
            ) : (
              <>
                <Users size={13} strokeWidth={2.3} aria-hidden="true" />
                <span>{cls.creatorName ?? 'Student A'}</span>
              </>
            )}
          </span>
        </span>
      </span>
    </button>
  )
}

/**
 * The real tab bar assembling in place during the official ending (AGREED.md section 1):
 * slides down from the top on desk, up from the bottom on phone (matching R2).
 */
function EndingTabBarPreview({
  mode,
  school,
  reduced,
}: {
  mode: StudentMode
  school: DemoSchool | null
  reduced: boolean
}) {
  const isSchool = mode === 'school' && school !== null

  return (
    <>
      {/* Desktop Top Bar Reveal: builds cleanly right AFTER the certificate seal stamps in */}
      <m.div
        className="sx-ob-ending-deskbar"
        aria-hidden="true"
        data-testid="onboarding-ending-tabbar"
        initial={reduced ? false : { y: '-100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0 : 0.42, delay: reduced ? 0 : 0.56, ease: STEP_EASE }}
      >
        <div className="sx-ob-ending-deskbar-inner">
          <span className="sx-ob-brand">Syntax</span>
          <div className="sx-ob-ending-tabs">
            <div className="sx-ob-ending-capsule">
              <span className={`sx-ob-ending-tab${!isSchool ? ' is-active' : ''}`}>Home</span>
              {isSchool && school ? (
                <span className="sx-ob-ending-tab is-active">
                  <SchoolCrest school={school} size={16} />
                  <span>{school.name}</span>
                </span>
              ) : (
                <span className="sx-ob-ending-tab">Library</span>
              )}
            </div>
            {isSchool && <span className="sx-ob-ending-installed">Installed</span>}
          </div>
          <span className="sx-ob-top-spacer" />
        </div>
      </m.div>

      {/* Phone Bottom Bar Reveal (R2: Home + full School Name, 8px gap, Installed separate pill) */}
      <m.div
        className="sx-ob-ending-phonebar"
        aria-hidden="true"
        initial={reduced ? false : { y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0 : 0.42, delay: reduced ? 0 : 0.56, ease: STEP_EASE }}
      >
        <div className="sx-ob-ending-capsule">
          <span className={`sx-ob-ending-tab${!isSchool ? ' is-active' : ''}`}>Home</span>
          {isSchool && school ? (
            <span className="sx-ob-ending-tab is-active">
              <SchoolCrest school={school} size={16} />
              <span>{school.name}</span>
            </span>
          ) : (
            <span className="sx-ob-ending-tab">Library</span>
          )}
        </div>
        {isSchool && <span className="sx-ob-ending-installed">Installed</span>}
      </m.div>
    </>
  )
}

/**
 * The official ending stage (AGREED.md section 1 & designer-o 2.6):
 * Framed certificate plaque with School Crest + "Official School on Syntax",
 * Sema celebrating beside a 160px OfficialSeal that stamps down with physical
 * weight (big-to-land scale, brief certificate shake, expanding ink rings, thump),
 * then the real tab bar builds into place.
 */
function EndingStage({
  mode,
  school,
  grade,
  directClass,
  selectedClassCount,
  compactViewport,
  showSema,
  reduced,
  autoAdvance,
  onEnter,
}: {
  mode: StudentMode
  school: DemoSchool | null
  grade: string | null
  directClass: DemoClass | null
  selectedClassCount: number
  compactViewport: boolean
  showSema: boolean
  reduced: boolean
  autoAdvance: boolean
  onEnter: () => void
}) {
  const [showGo, setShowGo] = useState(reduced || !autoAdvance)
  const onEnterRef = useRef(onEnter)
  onEnterRef.current = onEnter

  useEffect(() => {
    const thumpTimer = window.setTimeout(() => {
      playSound('press')
      playSound('correct')
    }, reduced ? 0 : 270)

    const goTimer = window.setTimeout(() => {
      setShowGo(true)
    }, reduced || !autoAdvance ? 0 : 940)

    const finishTimer = autoAdvance
      ? window.setTimeout(() => {
          onEnterRef.current()
        }, reduced ? 900 : 2800)
      : null

    return () => {
      window.clearTimeout(thumpTimer)
      window.clearTimeout(goTimer)
      if (finishTimer !== null) window.clearTimeout(finishTimer)
    }
  }, [reduced, autoAdvance])

  const isSchool = mode === 'school' && school !== null
  const officialStanding = isSchool ? 'Official School on Syntax' : 'Official Syntax Lessons'
  const sealLabel = isSchool ? `${school.name} · ${officialStanding}` : officialStanding
  const detailLine = directClass
    ? `${directClass.name} · ${directClass.code}`
    : isSchool
      ? [grade, selectedClassCount > 0 ? `${selectedClassCount} ${selectedClassCount === 1 ? 'Class' : 'Classes'}` : null]
          .filter(Boolean)
          .join(' · ')
      : 'Your Lessons Are Ready'

  return (
    <m.section
      className="sx-ob-stage is-centered sx-ob-ending-stage"
      data-testid="onboarding-all-set"
      initial={reduced ? false : { opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0.08 : 0.28, ease: STEP_EASE }}
    >
      <div className={`sx-ob-cert${reduced ? '' : ' has-impact'}`}>
        <div className="sx-ob-cert-inner">
          {/* Certificate Top Header: School Crest + Official School on Syntax */}
          <div className="sx-ob-cert-header">
            {isSchool && school ? (
              <SchoolCrest school={school} size={compactViewport ? 44 : 56} />
            ) : (
              <span className="sx-ob-cert-syntax-badge" aria-hidden="true">
                S
              </span>
            )}
            <div className="sx-ob-cert-org">
              <span className="sx-ob-cert-school-name">
                {isSchool && school ? school.name : 'Syntax'}
              </span>
              <span className="sx-ob-cert-standing">
                <span className="sx-ob-official-check is-mini" aria-hidden="true">
                  <Check size={9} strokeWidth={3.2} />
                </span>
                <span>{officialStanding}</span>
              </span>
            </div>
          </div>

          {/* Certificate Main Body: Sema + Headline on left, Heavy 160px Stamped Seal on right */}
          <div className="sx-ob-cert-main">
            <div className="sx-ob-cert-hero">
              {showSema && (
                <m.div
                  className="sx-ob-ending-sema"
                  aria-hidden="true"
                  initial={reduced ? false : { y: 12, scale: 0.92 }}
                  animate={{ y: 0, scale: 1 }}
                  transition={{ duration: reduced ? 0 : 0.4, ease: STEP_EASE }}
                >
                  <Sema
                    variant="full"
                    size={compactViewport ? 94 : 132}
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
                </m.div>
              )}

              <div className="sx-ob-cert-copy">
                <h1 className="sx-ob-title sx-ob-cert-title">
                  {directClass ? 'Friday Practice Ready' : "You're In"}
                </h1>
                {detailLine && <p className="sx-ob-cert-detail">{detailLine}</p>}
              </div>
            </div>

            <div
              className={`sx-ob-ending-seal-wrap${reduced ? ' is-static' : ' is-stamping'}`}
              data-testid="onboarding-official-seal"
            >
              {!reduced && (
                <>
                  <span className="sx-ob-seal-ink-ring" aria-hidden="true" />
                  <span className="sx-ob-seal-ink-ring is-outer" aria-hidden="true" />
                </>
              )}
              <div className="sx-ob-seal-stamp-body">
                <OfficialSeal
                  kind={isSchool ? 'school' : 'syntax'}
                  schoolName={school?.name}
                  schoolMark={school?.mark}
                  ringText={sealLabel}
                  size={compactViewport ? 128 : 160}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={`sx-ob-ending-go${showGo ? ' is-shown' : ''}`}>
        <Key width="set" data-testid="onboarding-finish" onClick={onEnter}>
          Go
          <ArrowRight size={18} strokeWidth={2.3} aria-hidden="true" />
        </Key>
      </div>
    </m.section>
  )
}
