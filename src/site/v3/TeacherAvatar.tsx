import type { CSSProperties } from 'react'
import { COURSE_HUE_LINE_COLORS } from '../components/courseColors'
import type { DemoSchool, DemoTeacher } from './demoData'

/**
 * Simple drawn avatars for demo teachers, students and friends (zero real photos).
 */
export function TeacherAvatar({
  avatar,
  name,
  size = 32,
  className,
}: {
  avatar: DemoTeacher['avatar']
  name: string
  size?: number
  className?: string
}) {
  const palette: Record<
    DemoTeacher['avatar'],
    { bg: string; shirt: string; hair: string; skin: string; glasses?: boolean; scarf?: string }
  > = {
    'teacher-a': {
      bg: '#dbeafe',
      shirt: '#2563eb',
      hair: '#3b2c20',
      skin: '#f5cfa8',
      glasses: true,
    },
    'teacher-b': {
      bg: '#d1fae5',
      shirt: '#059669',
      hair: '#221c2a',
      skin: '#d99e73',
      scarf: '#f59e0b',
    },
    'teacher-c': {
      bg: '#ede9fe',
      shirt: '#7c3aed',
      hair: '#5c341d',
      skin: '#eab994',
    },
    'student-a': {
      bg: '#fef3c7',
      shirt: '#ea580c',
      hair: '#1f2937',
      skin: '#f3c69f',
    },
    'friend-a': {
      bg: '#fce7f3',
      shirt: '#db2777',
      hair: '#312e81',
      skin: '#e5b186',
      glasses: true,
    },
  }
  const p = palette[avatar] ?? palette['teacher-a']

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      role="img"
      aria-label={name}
      className={className}
      style={{ flexShrink: 0, borderRadius: '50%', display: 'block' }}
    >
      <circle cx="20" cy="20" r="20" fill={p.bg} />
      {/* Shoulders / shirt */}
      <path d="M7 39C8.5 31 13.5 27.5 20 27.5C26.5 27.5 31.5 31 33 39Z" fill={p.shirt} />
      {p.scarf && <path d="M13 28.5C16 31.5 24 31.5 27 28.5L26 32.5C22 34.2 18 34.2 14 32.5Z" fill={p.scarf} />}
      {/* Hair back */}
      <circle cx="20" cy="17.5" r="10.2" fill={p.hair} />
      {/* Head */}
      <circle cx="20" cy="18.5" r="8.2" fill={p.skin} />
      {/* Hair top */}
      <path d="M11.6 17.4C12.2 11.4 15.8 9.2 20.5 9.4C25.2 9.6 28.1 12.2 28.4 17.4C26 14.2 23 13.5 19.6 13.6C16.2 13.7 13.6 14.8 11.6 17.4Z" fill={p.hair} />
      {/* Eyes */}
      <circle cx="17" cy="18.6" r="1.15" fill="#1e2230" />
      <circle cx="23" cy="18.6" r="1.15" fill="#1e2230" />
      {p.glasses && (
        <g stroke="#1e2230" strokeWidth="1.2">
          <circle cx="17" cy="18.6" r="2.7" fill="none" />
          <circle cx="23" cy="18.6" r="2.7" fill="none" />
          <line x1="19.7" y1="18.6" x2="20.3" y2="18.6" />
        </g>
      )}
      {/* Smile */}
      <path d="M17.2 22.3C18.3 23.6 21.7 23.6 22.8 22.3" stroke="#1e2230" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

/** A school's mark: its letters on a rounded square in the school's colour. */
export function SchoolCrest({
  school,
  size = 20,
  className,
}: {
  school: Pick<DemoSchool, 'mark' | 'colour'>
  size?: number
  className?: string
}) {
  const pair = COURSE_HUE_LINE_COLORS[school.colour]
  return (
    <span
      className={`sx-school-mark${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      style={{
        '--mark-size': `${size}px`,
        '--mark-light': pair.light,
        '--mark-dark': pair.dark,
      } as CSSProperties}
    >
      {school.mark}
    </span>
  )
}
