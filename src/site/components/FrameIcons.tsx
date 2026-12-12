interface TabIconProps {
  filled?: boolean
}

export function HomeTabIcon({ filled = false }: TabIconProps) {
  if (filled) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M11.3 2.7a1.1 1.1 0 0 1 1.4 0l8.2 7c.5.43.8 1.05.8 1.71V19.5A2.5 2.5 0 0 1 19.2 22H15a1 1 0 0 1-1-1v-5.2a2 2 0 0 0-4 0V21a1 1 0 0 1-1 1H4.8a2.5 2.5 0 0 1-2.5-2.5v-8.09c0-.66.3-1.28.8-1.71l8.2-7Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 10.6 12 3.4l8.5 7.2V19a2 2 0 0 1-2 2h-4v-5.5a2.5 2.5 0 0 0-5 0V21h-4a2 2 0 0 1-2-2v-8.4Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LibraryTabIcon({ filled = false }: TabIconProps) {
  if (filled) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="4.8" height="16" rx="1.6" fill="currentColor" />
        <rect x="9.6" y="4" width="4.8" height="16" rx="1.6" fill="currentColor" />
        <path
          d="M16.2 5.4a1.5 1.5 0 0 1 1.2-1.47l1.8-.32a1.5 1.5 0 0 1 1.74 1.22l2.1 13.38a1.5 1.5 0 0 1-1.24 1.71l-1.8.32a1.5 1.5 0 0 1-1.73-1.22L16.2 5.4Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.5" width="4.5" height="15" rx="1.3" stroke="currentColor" strokeWidth="1.8" />
      <rect x="10" y="4.5" width="4.5" height="15" rx="1.3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M16.8 5.2 20.6 18.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ProfileTabIcon({ filled = false }: TabIconProps) {
  if (filled) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4.2" fill="currentColor" />
        <path
          d="M4.5 19.6c0-3.3 3.4-5.4 7.5-5.4s7.5 2.1 7.5 5.4c0 .8-.6 1.4-1.4 1.4H5.9c-.8 0-1.4-.6-1.4-1.4Z"
          fill="currentColor"
        />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.8" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19.5c.6-3.1 3.3-5 7-5s6.4 1.9 7 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
