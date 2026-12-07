import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Search, X } from 'lucide-react'

export interface SearchFieldProps {
  inputRef: RefObject<HTMLInputElement>
  value: string
  onChange: (next: string) => void
  mode: 'global' | 'library' | 'add'
  showShortcutHint: boolean
  onNavigate: (path: string) => void
  globalOpenSignal?: number
  onLibraryKeyAction?: (action: 'enter' | 'down') => void
}

interface QuickDestination {
  label: string
  meta: string
  path: string
  keywords: string
}

const QUICK_DESTINATIONS: QuickDestination[] = [
  { label: 'Home', meta: 'Main', path: '/', keywords: 'home start continue' },
  { label: 'Library', meta: 'Main', path: '/library', keywords: 'library courses collection' },
  { label: 'Profile', meta: 'Account and progress', path: '/profile', keywords: 'profile progress backup account' },
  { label: 'Settings', meta: 'Color mode and sound', path: '/settings', keywords: 'settings color mode dark light sound sema' },
  { label: 'Extensions', meta: 'Courses and tools', path: '/settings/extensions', keywords: 'extensions tools manage' },
  { label: 'Add', meta: 'Find a course or tool', path: '/add', keywords: 'add course tool file link' },
]

function detectMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent ??
    ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

export function SearchField({
  inputRef,
  value,
  onChange,
  mode,
  showShortcutHint,
  onNavigate,
  globalOpenSignal = 0,
  onLibraryKeyAction,
}: SearchFieldProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [forcedGlobalOpen, setForcedGlobalOpen] = useState(false)
  const lastSignalRef = useRef(globalOpenSignal)
  const isMac = useMemo(detectMacPlatform, [])

  const placeholder =
    mode === 'library'
      ? 'Search your Library'
      : mode === 'add'
        ? 'Search courses and tools'
        : 'Search'

  useEffect(() => {
    if (globalOpenSignal > lastSignalRef.current) {
      lastSignalRef.current = globalOpenSignal
      setForcedGlobalOpen(true)
      setOpen(true)
      const input = inputRef.current
      if (input && input.offsetParent !== null) {
        input.focus()
      }
    }
  }, [globalOpenSignal, inputRef])

  useEffect(() => {
    if (mode !== 'library') {
      setForcedGlobalOpen(false)
    }
  }, [mode])

  const showPopover = open && (mode === 'global' || forcedGlobalOpen)

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase()
    if (!q) return QUICK_DESTINATIONS
    return QUICK_DESTINATIONS.filter(
      item =>
        item.label.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q) ||
        item.keywords.includes(q),
    )
  }, [value])

  useEffect(() => {
    if (!showPopover) return
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setForcedGlobalOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [showPopover])

  function handleSelect(path: string) {
    setOpen(false)
    setForcedGlobalOpen(false)
    onChange('')
    onNavigate(path)
  }

  return (
    <div ref={containerRef} className="sx-search-wrap" data-search-mode={mode}>
      <Search size={16} strokeWidth={1.9} className="sx-site-search-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-expanded={mode === 'global' ? showPopover : undefined}
        className="sx-search-input"
        onFocus={() => {
          if (mode === 'global') setOpen(true)
        }}
        onChange={event => {
          onChange(event.target.value)
          if (mode === 'global') setOpen(true)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            if (forcedGlobalOpen) {
              setForcedGlobalOpen(false)
              setOpen(false)
            } else if (value) {
              onChange('')
            } else {
              setOpen(false)
              inputRef.current?.blur()
            }
          } else if (event.key === 'Enter') {
            if (showPopover && matches.length > 0) {
              event.preventDefault()
              handleSelect(matches[0]!.path)
            } else if (mode === 'library') {
              event.preventDefault()
              onLibraryKeyAction?.('enter')
            }
          } else if (event.key === 'ArrowDown' && mode === 'library' && !showPopover) {
            event.preventDefault()
            onLibraryKeyAction?.('down')
          }
        }}
      />
      {value ? (
        <button
          type="button"
          className="sx-site-search-clear sx-pressable"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            inputRef.current?.focus()
          }}
        >
          <X size={14} strokeWidth={2.2} aria-hidden="true" />
        </button>
      ) : (
        showShortcutHint && (
          <kbd className="sx-search-kbd" aria-hidden="true">
            {isMac ? '⌘ K' : 'Ctrl K'}
          </kbd>
        )
      )}

      {showPopover && (
        <div
          className="sx-search-popover"
          role="region"
          aria-label="Search results"
          data-testid="search-results-stub"
        >
          {matches.length > 0 ? (
            <ul className="sx-search-list" role="list">
              {matches.map(item => (
                <li key={item.path}>
                  <button
                    type="button"
                    className="sx-search-row sx-pressable"
                    onClick={() => handleSelect(item.path)}
                  >
                    <span className="sx-search-row-title">{item.label}</span>
                    <span className="sx-search-row-meta">{item.meta}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sx-search-empty">
              No screen matches &ldquo;{value.trim().slice(0, 24)}&rdquo;.
            </p>
          )}
          <p className="sx-search-stub-note">
            Search across courses, lessons and settings is being built in a later slice.
          </p>
        </div>
      )}
    </div>
  )
}
